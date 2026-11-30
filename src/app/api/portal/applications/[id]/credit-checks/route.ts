import { NextResponse } from "next/server";
import { buildAttestationRecord } from "@/lib/credit/attestation";
import { mergeScoreSummary, parseCreditReportBytes } from "@/lib/credit/parse-report";
import { creditCheckExpiresAtIso, isCreditCheckValid } from "@/lib/credit/validity";
import { attachCreditReportDocument } from "@/lib/credit-check/attach-document";
import {
  feeSnapshot,
  getCreditCheckProvider,
  mapCreditCheck,
  type CreditCheck,
  type CreditCheckFeeStatus,
  type CreditCheckPath,
  type CreditCheckProviderResult,
} from "@/lib/credit-check";
import { mapApplication, mapUser } from "@/lib/data/mappers";
import { getServerAppSession } from "@/lib/data/session-server";
import { notifyLifecycleEvent, notifyVaultStaff } from "@/lib/notify";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

type RequestBody =
  | { action: "request"; path: CreditCheckPath; notes?: string }
  | {
      action: "authorize_and_start";
      creditCheckId: string;
      notes?: string;
      attestationAccepted?: boolean;
    }
  | { action: "complete_provider_run"; creditCheckId: string }
  | { action: "reuse_valid_check"; sourceCreditCheckId?: string }
  | { action: "set_fee_status"; creditCheckId: string; feeStatus: CreditCheckFeeStatus }
  | { action: "cancel"; creditCheckId: string };

const OPS_ROLES = new Set(["vault", "processor", "lender"]);
const DOC_BUCKET = "application-documents";

export async function GET(_request: Request, { params }: Params) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const session = await getServerAppSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const db = await createClient();
  const { data: app } = await db
    .from("loan_applications")
    .select("id, borrower_id")
    .eq("id", id)
    .maybeSingle();
  if (!app) return NextResponse.json({ error: "Application not found" }, { status: 404 });

  const { data, error } = await db
    .from("credit_checks")
    .select("*")
    .eq("application_id", id)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const reusable = await findReusableCheck(
    db,
    String((app as { borrower_id: string }).borrower_id),
    id,
  );

  return NextResponse.json({
    credit_checks: (data ?? []).map((r) => mapCreditCheck(r as Record<string, unknown>)),
    reusable_check: reusable,
    fees: feeSnapshot(),
    provider: getCreditCheckProvider().name,
  });
}

export async function POST(request: Request, { params }: Params) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const session = await getServerAppSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = (await request.json()) as RequestBody;
  const db = await createClient();
  const now = new Date().toISOString();
  const role = session.user.role;

  const { data: appRow, error: loadError } = await db
    .from("loan_applications")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (loadError || !appRow) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }
  const app = mapApplication(appRow as Record<string, unknown>);

  const { data: borrowerRow } = await db
    .from("users")
    .select("*")
    .eq("id", app.borrower_id)
    .maybeSingle();
  const borrower = borrowerRow ? mapUser(borrowerRow as Record<string, unknown>) : null;

  try {
    switch (body.action) {
      case "request": {
        if (!OPS_ROLES.has(role)) {
          return NextResponse.json(
            { error: "Only vault, processor, or lender can request a credit check." },
            { status: 403 },
          );
        }
        if (body.path !== "provider_run" && body.path !== "borrower_initiated") {
          return NextResponse.json({ error: "Invalid credit check path." }, { status: 400 });
        }
        const fees = feeSnapshot();
        const provider = getCreditCheckProvider();
        const initialStatus =
          body.path === "borrower_initiated" ? "awaiting_authorization" : "requested";

        const { data: created, error } = await db
          .from("credit_checks")
          .insert({
            application_id: id,
            status: initialStatus,
            initiation_path: body.path,
            provider: provider.name,
            provider_fee_cents: fees.providerFeeCents,
            vault_fee_cents: fees.vaultFeeCents,
            total_fee_cents: fees.totalFeeCents,
            fee_status: "due",
            requested_by: session.user.id,
            notes: body.notes?.trim() || null,
          })
          .select("*")
          .single();
        if (error || !created) throw new Error(error?.message || "Failed to create credit check");

        const mapped = mapCreditCheck(created as Record<string, unknown>);

        await notifyLifecycleEvent({
          borrowerId: app.borrower_id,
          applicationId: id,
          referenceCode: app.reference_code,
          kind: "credit_check_requested",
          title: `Credit check requested — ${app.reference_code}`,
          body:
            body.path === "borrower_initiated"
              ? "Vault requested a credit check. Open your file to authorize and start the pull. A fee applies (provider + Vault)."
              : "Vault requested a provider-run credit check on your file. Score and report attach when complete. A fee applies (provider + Vault).",
          alsoNotifyVault: true,
          vaultTitle: `Credit check requested — ${app.reference_code}`,
          vaultBody: `${session.user.full_name} requested a ${body.path.replace("_", " ")} credit check.`,
        });

        return NextResponse.json({
          credit_check: mapped,
          reusable_check: await findReusableCheck(db, app.borrower_id, id),
        });
      }

      case "reuse_valid_check": {
        if (!OPS_ROLES.has(role) && !(role === "borrower" && session.user.id === app.borrower_id)) {
          return NextResponse.json({ error: "Unauthorized for this action." }, { status: 403 });
        }

        const source =
          body.sourceCreditCheckId != null
            ? await loadCheckById(db, body.sourceCreditCheckId)
            : await findReusableCheck(db, app.borrower_id, id);

        if (!source || !isCreditCheckValid(source)) {
          return NextResponse.json(
            {
              error:
                "No valid (non-expired) credit check is available to reuse. Request a new check.",
            },
            { status: 400 },
          );
        }

        const { data: sourceApp } = await db
          .from("loan_applications")
          .select("borrower_id")
          .eq("id", source.application_id)
          .maybeSingle();
        if (!sourceApp || String((sourceApp as { borrower_id: string }).borrower_id) !== app.borrower_id) {
          return NextResponse.json(
            { error: "Credit check reuse is limited to the same borrower." },
            { status: 403 },
          );
        }

        let documentId: string | null = null;
        if (source.document_id) {
          documentId = await copyCreditReportDoc(db, {
            sourceDocumentId: source.document_id,
            targetApplicationId: id,
            uploadedBy: session.user.id,
          });
        }

        const { data: created, error } = await db
          .from("credit_checks")
          .insert({
            application_id: id,
            status: "completed",
            initiation_path: source.initiation_path,
            provider: source.provider,
            provider_reference: source.provider_reference,
            provider_fee_cents: 0,
            vault_fee_cents: 0,
            total_fee_cents: 0,
            fee_status: "waived",
            score_summary: source.score_summary,
            document_id: documentId,
            requested_by: session.user.id,
            authorized_by: source.authorized_by,
            authorized_at: source.authorized_at,
            completed_at: source.completed_at,
            expires_at: source.expires_at,
            attestation_accepted_at: source.attestation_accepted_at,
            attestation_user_id: source.attestation_user_id,
            attestation_version: source.attestation_version,
            attestation_text_hash: source.attestation_text_hash,
            source_credit_check_id: source.id,
            notes: `Reused valid credit check ${source.id.slice(0, 8)} (within 10-day window).`,
          })
          .select("*")
          .single();
        if (error || !created) throw new Error(error?.message || "Failed to reuse credit check");

        return NextResponse.json({
          credit_check: mapCreditCheck(created as Record<string, unknown>),
        });
      }

      case "complete_provider_run": {
        if (!OPS_ROLES.has(role)) {
          return NextResponse.json({ error: "Only ops roles can run the provider pull." }, { status: 403 });
        }
        const check = await loadCheck(db, id, body.creditCheckId);
        if (check.initiation_path !== "provider_run") {
          return NextResponse.json({ error: "Not a provider-run check." }, { status: 400 });
        }
        if (check.status === "completed") {
          return NextResponse.json({ credit_check: check });
        }

        await db
          .from("credit_checks")
          .update({ status: "in_progress", updated_at: now })
          .eq("id", check.id);

        const provider = getCreditCheckProvider();
        const result = await provider.runProviderCheck({
          applicationId: id,
          referenceCode: app.reference_code,
          borrowerName: borrower?.full_name ?? "Borrower",
          borrowerEmail: borrower?.email ?? null,
          path: "provider_run",
          notes: check.notes,
        });

        const finished = await finalizeProviderResult(db, {
          applicationId: id,
          checkId: check.id,
          result,
          uploadedBy: session.user.id,
          now,
        });

        await notifyLifecycleEvent({
          borrowerId: app.borrower_id,
          applicationId: id,
          referenceCode: app.reference_code,
          kind: "credit_check_completed",
          title: `Credit check completed — ${app.reference_code}`,
          body: "A credit report was attached to your file. Open Documents to review. Fee status remains on the file until paid or waived. Valid for 10 days.",
          alsoNotifyVault: true,
        });

        return NextResponse.json({ credit_check: finished });
      }

      case "authorize_and_start": {
        if (role !== "borrower" && !OPS_ROLES.has(role)) {
          return NextResponse.json({ error: "Unauthorized for this action." }, { status: 403 });
        }
        if (role === "borrower" && session.user.id !== app.borrower_id) {
          return NextResponse.json({ error: "Only the file borrower can authorize." }, { status: 403 });
        }
        if (!body.attestationAccepted) {
          return NextResponse.json(
            { error: "Credit report attestation is required before submit." },
            { status: 400 },
          );
        }
        const check = await loadCheck(db, id, body.creditCheckId);
        if (check.initiation_path !== "borrower_initiated") {
          return NextResponse.json({ error: "Not a borrower-initiated check." }, { status: 400 });
        }
        if (check.status === "completed") {
          return NextResponse.json({ credit_check: check });
        }

        const attest = buildAttestationRecord(session.user.id, now);

        await db
          .from("credit_checks")
          .update({
            status: "in_progress",
            authorized_by: session.user.id,
            authorized_at: now,
            notes: body.notes?.trim() || check.notes,
            ...attest,
            updated_at: now,
          })
          .eq("id", check.id);

        const provider = getCreditCheckProvider();
        const result = await provider.retrieveBorrowerCheck({
          applicationId: id,
          referenceCode: app.reference_code,
          borrowerName: borrower?.full_name ?? "Borrower",
          borrowerEmail: borrower?.email ?? null,
          path: "borrower_initiated",
          notes: body.notes ?? check.notes,
        });

        const finished = await finalizeProviderResult(db, {
          applicationId: id,
          checkId: check.id,
          result,
          uploadedBy: session.user.id,
          now,
        });

        await notifyLifecycleEvent({
          borrowerId: app.borrower_id,
          applicationId: id,
          referenceCode: app.reference_code,
          kind: "credit_check_completed",
          title: `Credit check completed — ${app.reference_code}`,
          body: "Your authorized credit check finished. The report is on Documents. Valid for 10 days. Fee status remains until paid or waived.",
          alsoNotifyVault: true,
        });

        return NextResponse.json({ credit_check: finished });
      }

      case "set_fee_status": {
        if (!OPS_ROLES.has(role)) {
          return NextResponse.json({ error: "Only ops can update fee status." }, { status: 403 });
        }
        if (!["due", "paid", "waived"].includes(body.feeStatus)) {
          return NextResponse.json({ error: "Invalid fee status." }, { status: 400 });
        }
        const check = await loadCheck(db, id, body.creditCheckId);
        const { data: updated, error } = await db
          .from("credit_checks")
          .update({ fee_status: body.feeStatus, updated_at: now })
          .eq("id", check.id)
          .select("*")
          .single();
        if (error || !updated) throw new Error(error?.message || "Fee update failed");
        await notifyVaultStaff({
          applicationId: id,
          kind: "credit_check_fee",
          title: `Credit check fee ${body.feeStatus} — ${app.reference_code}`,
          body: `Fee marked ${body.feeStatus} on credit check ${check.id.slice(0, 8)}.`,
          href: `/portal/vault/applications/${id}`,
        });
        return NextResponse.json({ credit_check: mapCreditCheck(updated as Record<string, unknown>) });
      }

      case "cancel": {
        if (!OPS_ROLES.has(role)) {
          return NextResponse.json({ error: "Only ops can cancel." }, { status: 403 });
        }
        const check = await loadCheck(db, id, body.creditCheckId);
        if (check.status === "completed") {
          return NextResponse.json({ error: "Completed checks cannot be cancelled." }, { status: 400 });
        }
        const { data: updated, error } = await db
          .from("credit_checks")
          .update({ status: "cancelled", updated_at: now })
          .eq("id", check.id)
          .select("*")
          .single();
        if (error || !updated) throw new Error(error?.message || "Cancel failed");
        return NextResponse.json({ credit_check: mapCreditCheck(updated as Record<string, unknown>) });
      }

      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : "Credit check action failed";
    console.error("[credit-checks]", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function finalizeProviderResult(
  db: Awaited<ReturnType<typeof createClient>>,
  opts: {
    applicationId: string;
    checkId: string;
    result: CreditCheckProviderResult;
    uploadedBy: string;
    now: string;
  },
): Promise<CreditCheck> {
  let documentId: string | null = null;
  let parsedSummary = opts.result.score_summary;
  const firstDoc = opts.result.documents[0];
  if (firstDoc) {
    const attached = await attachCreditReportDocument(db, {
      applicationId: opts.applicationId,
      uploadedBy: opts.uploadedBy,
      fileName: firstDoc.file_name,
      mimeType: firstDoc.mime_type,
      contentBase64: firstDoc.content_base64,
    });
    documentId = attached.documentId;
    const bytes = Buffer.from(firstDoc.content_base64, "base64");
    const parsed = parseCreditReportBytes(bytes, firstDoc.mime_type);
    parsedSummary = mergeScoreSummary(opts.result.score_summary, parsed, opts.now);
  }

  const { data: updated, error } = await db
    .from("credit_checks")
    .update({
      status: "completed",
      provider_reference: opts.result.provider_reference,
      score_summary: parsedSummary,
      document_id: documentId,
      completed_at: opts.now,
      expires_at: creditCheckExpiresAtIso(opts.now),
      updated_at: opts.now,
    })
    .eq("id", opts.checkId)
    .select("*")
    .single();
  if (error || !updated) throw new Error(error?.message || "Failed to complete credit check");
  return mapCreditCheck(updated as Record<string, unknown>);
}

async function loadCheck(
  db: Awaited<ReturnType<typeof createClient>>,
  applicationId: string,
  creditCheckId: string,
) {
  const { data, error } = await db
    .from("credit_checks")
    .select("*")
    .eq("id", creditCheckId)
    .eq("application_id", applicationId)
    .maybeSingle();
  if (error || !data) throw new Error(error?.message || "Credit check not found");
  return mapCreditCheck(data as Record<string, unknown>);
}

async function loadCheckById(db: Awaited<ReturnType<typeof createClient>>, creditCheckId: string) {
  const { data, error } = await db
    .from("credit_checks")
    .select("*")
    .eq("id", creditCheckId)
    .maybeSingle();
  if (error || !data) return null;
  return mapCreditCheck(data as Record<string, unknown>);
}

async function findReusableCheck(
  db: Awaited<ReturnType<typeof createClient>>,
  borrowerId: string,
  excludeApplicationId: string,
): Promise<CreditCheck | null> {
  const { data: apps } = await db
    .from("loan_applications")
    .select("id")
    .eq("borrower_id", borrowerId);
  const appIds = (apps ?? [])
    .map((a) => String((a as { id: string }).id))
    .filter((aid) => aid !== excludeApplicationId);
  if (appIds.length === 0) return null;

  const { data } = await db
    .from("credit_checks")
    .select("*")
    .in("application_id", appIds)
    .eq("status", "completed")
    .order("completed_at", { ascending: false })
    .limit(20);

  for (const row of data ?? []) {
    const mapped = mapCreditCheck(row as Record<string, unknown>);
    if (isCreditCheckValid(mapped)) return mapped;
  }
  return null;
}

async function copyCreditReportDoc(
  db: Awaited<ReturnType<typeof createClient>>,
  opts: {
    sourceDocumentId: string;
    targetApplicationId: string;
    uploadedBy: string;
  },
): Promise<string | null> {
  const { data: src, error } = await db
    .from("documents")
    .select("*")
    .eq("id", opts.sourceDocumentId)
    .maybeSingle();
  if (error || !src) return null;

  const srcPath = String((src as { storage_path: string }).storage_path || "");
  const fileName = String((src as { file_name: string }).file_name || "credit-report.pdf");
  const mimeType = String((src as { mime_type: string | null }).mime_type || "application/pdf");
  const safeName = fileName.replace(/(\.[^.]+)?$/, "-reused$1");
  const destPath = `${opts.targetApplicationId}/${crypto.randomUUID()}-${safeName}`;

  if (srcPath && !srcPath.includes("/meta/")) {
    const { error: copyError } = await db.storage.from(DOC_BUCKET).copy(srcPath, destPath);
    if (copyError) {
      // Fall back: download + re-upload when copy is denied across folders.
      const { data: blob, error: dlError } = await db.storage.from(DOC_BUCKET).download(srcPath);
      if (dlError || !blob) return null;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const { error: upError } = await db.storage.from(DOC_BUCKET).upload(destPath, bytes, {
        contentType: mimeType,
        upsert: false,
      });
      if (upError) return null;
    }
  } else {
    return null;
  }

  const { data: doc, error: insertError } = await db
    .from("documents")
    .insert({
      application_id: opts.targetApplicationId,
      doc_type: "credit_report",
      file_name: safeName,
      storage_path: destPath,
      mime_type: mimeType,
      file_size_bytes: (src as { file_size_bytes: number | null }).file_size_bytes ?? null,
      status: "received",
      uploaded_by: opts.uploadedBy,
    })
    .select("id")
    .single();
  if (insertError || !doc) return null;
  return String((doc as { id: string }).id);
}
