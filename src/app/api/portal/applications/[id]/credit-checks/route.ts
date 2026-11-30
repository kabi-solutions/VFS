import { NextResponse } from "next/server";
import { attachCreditReportDocument } from "@/lib/credit-check/attach-document";
import {
  feeSnapshot,
  getCreditCheckProvider,
  mapCreditCheck,
  type CreditCheckFeeStatus,
  type CreditCheckPath,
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
  | { action: "authorize_and_start"; creditCheckId: string; notes?: string }
  | { action: "complete_provider_run"; creditCheckId: string }
  | { action: "set_fee_status"; creditCheckId: string; feeStatus: CreditCheckFeeStatus }
  | { action: "cancel"; creditCheckId: string };

const OPS_ROLES = new Set(["vault", "processor", "lender"]);

export async function GET(_request: Request, { params }: Params) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const session = await getServerAppSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const db = await createClient();
  const { data: app } = await db.from("loan_applications").select("id").eq("id", id).maybeSingle();
  if (!app) return NextResponse.json({ error: "Application not found" }, { status: 404 });

  const { data, error } = await db
    .from("credit_checks")
    .select("*")
    .eq("application_id", id)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    credit_checks: (data ?? []).map((r) => mapCreditCheck(r as Record<string, unknown>)),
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
          return NextResponse.json({ error: "Only vault, processor, or lender can request a credit check." }, { status: 403 });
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

        // Provider-run can complete immediately in sandbox / when ops triggers complete.
        return NextResponse.json({ credit_check: mapped });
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

        let documentId: string | null = null;
        const firstDoc = result.documents[0];
        if (firstDoc) {
          const attached = await attachCreditReportDocument(db, {
            applicationId: id,
            uploadedBy: session.user.id,
            fileName: firstDoc.file_name,
            mimeType: firstDoc.mime_type,
            contentBase64: firstDoc.content_base64,
          });
          documentId = attached.documentId;
        }

        const { data: updated, error } = await db
          .from("credit_checks")
          .update({
            status: "completed",
            provider_reference: result.provider_reference,
            score_summary: result.score_summary,
            document_id: documentId,
            completed_at: now,
            updated_at: now,
          })
          .eq("id", check.id)
          .select("*")
          .single();
        if (error || !updated) throw new Error(error?.message || "Failed to complete credit check");

        await notifyLifecycleEvent({
          borrowerId: app.borrower_id,
          applicationId: id,
          referenceCode: app.reference_code,
          kind: "credit_check_completed",
          title: `Credit check completed — ${app.reference_code}`,
          body: "A credit report was attached to your file. Open Documents to review. Fee status remains on the file until paid or waived.",
          alsoNotifyVault: true,
        });

        return NextResponse.json({ credit_check: mapCreditCheck(updated as Record<string, unknown>) });
      }

      case "authorize_and_start": {
        if (role !== "borrower" && !OPS_ROLES.has(role)) {
          return NextResponse.json({ error: "Unauthorized for this action." }, { status: 403 });
        }
        if (role === "borrower" && session.user.id !== app.borrower_id) {
          return NextResponse.json({ error: "Only the file borrower can authorize." }, { status: 403 });
        }
        const check = await loadCheck(db, id, body.creditCheckId);
        if (check.initiation_path !== "borrower_initiated") {
          return NextResponse.json({ error: "Not a borrower-initiated check." }, { status: 400 });
        }
        if (check.status === "completed") {
          return NextResponse.json({ credit_check: check });
        }

        await db
          .from("credit_checks")
          .update({
            status: "in_progress",
            authorized_by: session.user.id,
            authorized_at: now,
            notes: body.notes?.trim() || check.notes,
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

        let documentId: string | null = null;
        const firstDoc = result.documents[0];
        if (firstDoc) {
          const attached = await attachCreditReportDocument(db, {
            applicationId: id,
            uploadedBy: session.user.id,
            fileName: firstDoc.file_name,
            mimeType: firstDoc.mime_type,
            contentBase64: firstDoc.content_base64,
          });
          documentId = attached.documentId;
        }

        const { data: updated, error } = await db
          .from("credit_checks")
          .update({
            status: "completed",
            provider_reference: result.provider_reference,
            score_summary: result.score_summary,
            document_id: documentId,
            completed_at: now,
            updated_at: now,
          })
          .eq("id", check.id)
          .select("*")
          .single();
        if (error || !updated) throw new Error(error?.message || "Failed to complete credit check");

        await notifyLifecycleEvent({
          borrowerId: app.borrower_id,
          applicationId: id,
          referenceCode: app.reference_code,
          kind: "credit_check_completed",
          title: `Credit check completed — ${app.reference_code}`,
          body: "Your authorized credit check finished. The report is on Documents. Fee status remains until paid or waived.",
          alsoNotifyVault: true,
        });

        return NextResponse.json({ credit_check: mapCreditCheck(updated as Record<string, unknown>) });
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
