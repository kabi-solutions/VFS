import { NextResponse } from "next/server";
import { buildLoiPdf, loiPdfInputFromApplication } from "@/lib/apply/loi-pdf";
import { mapApplication, mapCondition, mapDocument, mapDrawSchedule } from "@/lib/data/mappers";
import { getServerAppSession } from "@/lib/data/session-server";
import { applicationStatusLabels } from "@/lib/labels/status-labels";
import {
  notifyAssignee,
  notifyInfoRequested,
  notifyLifecycleEvent,
} from "@/lib/notify";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasServiceRole, isSupabaseConfigured } from "@/lib/supabase/env";
import type {
  ApplicationStatus,
  ConditionStatus,
  DocumentStatus,
  DrawStatus,
} from "@/lib/types/database";

export const runtime = "nodejs";

const DOC_BUCKET = "application-documents";

type Params = { params: Promise<{ id: string }> };

type ActionBody =
  | { action: "transition"; toStatus: ApplicationStatus; note?: string }
  | { action: "assign_processor"; processorUserId: string }
  | { action: "assign_lender"; lenderUserId: string }
  | { action: "assign_escrow"; escrowUserId: string }
  | { action: "request_info"; note: string }
  | { action: "resolve_info" }
  | { action: "issue_conditions"; descriptions: string[] }
  | { action: "update_condition"; conditionId: string; status: ConditionStatus }
  | { action: "mark_document"; docId: string; status: DocumentStatus }
  | { action: "generate_loi" }
  | { action: "seed_draws"; lines?: { label: string; amount: number }[] }
  | { action: "update_draw"; drawId: string; status: DrawStatus; note?: string };

const DEFAULT_DRAWS = [
  { label: "Draw 1 — Mobilization / start", amount: 0.25 },
  { label: "Draw 2 — Mid-progress", amount: 0.35 },
  { label: "Draw 3 — Substantial completion", amount: 0.25 },
  { label: "Draw 4 — Final / retainage", amount: 0.15 },
];

export async function POST(request: Request, { params }: Params) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const session = await getServerAppSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = (await request.json()) as ActionBody;
  const db = await createClient();
  const now = new Date().toISOString();

  const { data: appRow, error: loadError } = await db
    .from("loan_applications")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (loadError || !appRow) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }

  const app = mapApplication(appRow as Record<string, unknown>);

  async function pushStatus(toStatus: ApplicationStatus, note?: string | null) {
    const { error: eventError } = await db.from("status_events").insert({
      application_id: id,
      actor_id: session!.user.id,
      from_status: app.status,
      to_status: toStatus,
      note: note?.trim() || null,
    });
    if (eventError) throw new Error(eventError.message || "Status event failed");
    const patch: Record<string, unknown> = {
      status: toStatus,
      updated_at: now,
    };
    if (toStatus === "denied") patch.denied_at = now;
    if (toStatus === "funded") patch.funded_at = now;
    if (toStatus !== "info_requested") patch.info_requested_from = null;
    const { data: updated, error } = await db
      .from("loan_applications")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error || !updated) throw new Error(error?.message || "Status update failed");
    return mapApplication(updated as Record<string, unknown>);
  }

  try {
    switch (body.action) {
      case "transition": {
        const updated = await pushStatus(body.toStatus, body.note);
        if (body.toStatus === "denied") {
          await notifyLifecycleEvent({
            borrowerId: app.borrower_id,
            applicationId: id,
            referenceCode: app.reference_code,
            kind: "denied",
            title: `Application ${app.reference_code} denied`,
            body: body.note?.trim() || "Vault closed this file after review. Contact us if you have questions.",
            alsoNotifyVault: true,
          });
        } else if (body.toStatus === "clear_to_close") {
          await notifyLifecycleEvent({
            borrowerId: app.borrower_id,
            applicationId: id,
            referenceCode: app.reference_code,
            kind: "clear_to_close",
            title: `Cleared to close — ${app.reference_code}`,
            body: "Your file cleared underwriting. Closing prep and escrow steps come next.",
          });
        } else if (body.toStatus === "funded") {
          await notifyLifecycleEvent({
            borrowerId: app.borrower_id,
            applicationId: id,
            referenceCode: app.reference_code,
            kind: "funded",
            title: `Funded — ${app.reference_code}`,
            body: "Funding is recorded on your file. Keep documents and draw history in Vector by Vault.",
            alsoNotifyVault: true,
          });
        }
        return NextResponse.json({ application: updated });
      }
      case "assign_processor": {
        if (session.user.role !== "vault" && session.user.role !== "processor") {
          return NextResponse.json({ error: "Only vault or processor can assign processors." }, { status: 403 });
        }
        const { data: processor } = await db
          .from("users")
          .select("*")
          .eq("id", body.processorUserId)
          .eq("role", "processor")
          .maybeSingle();
        if (!processor) return NextResponse.json({ error: "Processor not found" }, { status: 404 });
        const { data: updated, error } = await db
          .from("loan_applications")
          .update({
            assigned_processor_id: body.processorUserId,
            processor_org_id: (processor as { organization_id: string | null }).organization_id,
            updated_at: now,
          })
          .eq("id", id)
          .select("*")
          .single();
        if (error || !updated) throw new Error(error?.message || "Assign failed");
        const mapped = mapApplication(updated as Record<string, unknown>);
        try {
          await notifyAssignee({
            userId: body.processorUserId,
            email: (processor as { email?: string }).email ?? null,
            applicationId: id,
            referenceCode: app.reference_code,
            roleLabel: "processor",
          });
        } catch {
          /* best-effort */
        }
        return NextResponse.json({ application: mapped });
      }
      case "assign_lender": {
        if (
          session.user.role !== "vault" &&
          session.user.role !== "processor" &&
          session.user.role !== "lender"
        ) {
          return NextResponse.json({ error: "Only vault, processor, or lender can assign lenders." }, { status: 403 });
        }
        const { data: lender } = await db
          .from("users")
          .select("*")
          .eq("id", body.lenderUserId)
          .eq("role", "lender")
          .maybeSingle();
        if (!lender) return NextResponse.json({ error: "Lender user not found" }, { status: 404 });
        const { data: updated, error } = await db
          .from("loan_applications")
          .update({
            assigned_lender_id: body.lenderUserId,
            lender_org_id: (lender as { organization_id: string | null }).organization_id,
            updated_at: now,
          })
          .eq("id", id)
          .select("*")
          .single();
        if (error || !updated) throw new Error(error?.message || "Assign failed");
        const mapped = mapApplication(updated as Record<string, unknown>);
        try {
          await notifyAssignee({
            userId: body.lenderUserId,
            email: (lender as { email?: string }).email ?? null,
            applicationId: id,
            referenceCode: app.reference_code,
            roleLabel: "lender",
          });
        } catch {
          /* best-effort */
        }
        return NextResponse.json({ application: mapped });
      }
      case "assign_escrow": {
        if (
          session.user.role !== "vault" &&
          session.user.role !== "processor" &&
          session.user.role !== "lender"
        ) {
          return NextResponse.json({ error: "Only vault, processor, or lender can assign escrow." }, { status: 403 });
        }
        const { data: escrow } = await db
          .from("users")
          .select("*")
          .eq("id", body.escrowUserId)
          .eq("role", "escrow")
          .maybeSingle();
        if (!escrow) return NextResponse.json({ error: "Escrow user not found" }, { status: 404 });
        const { data: updated, error } = await db
          .from("loan_applications")
          .update({
            assigned_escrow_id: body.escrowUserId,
            escrow_org_id: (escrow as { organization_id: string | null }).organization_id,
            updated_at: now,
          })
          .eq("id", id)
          .select("*")
          .single();
        if (error || !updated) throw new Error(error?.message || "Assign failed");
        const mapped = mapApplication(updated as Record<string, unknown>);
        try {
          await notifyAssignee({
            userId: body.escrowUserId,
            email: (escrow as { email?: string }).email ?? null,
            applicationId: id,
            referenceCode: app.reference_code,
            roleLabel: "escrow",
          });
        } catch {
          /* best-effort */
        }
        return NextResponse.json({ application: mapped });
      }
      case "request_info": {
        await db
          .from("loan_applications")
          .update({ info_requested_from: app.status, updated_at: now })
          .eq("id", id);
        const updated = await pushStatus("info_requested", body.note);
        try {
          let borrowerEmail: string | null = null;
          if (hasServiceRole()) {
            const admin = createAdminClient();
            const { data: borrower } = await admin
              .from("users")
              .select("email")
              .eq("id", app.borrower_id)
              .maybeSingle();
            borrowerEmail = borrower?.email ? String(borrower.email) : null;
          }
          await notifyInfoRequested({
            borrowerId: app.borrower_id,
            borrowerEmail,
            applicationId: id,
            referenceCode: app.reference_code,
            note: body.note,
          });
        } catch {
          /* best-effort */
        }
        return NextResponse.json({ application: updated });
      }
      case "resolve_info": {
        const resume = app.info_requested_from ?? "package_submission";
        const updated = await pushStatus(resume, "Information request resolved; file resumed.");
        await notifyLifecycleEvent({
          borrowerId: app.borrower_id,
          applicationId: id,
          referenceCode: app.reference_code,
          kind: "info_resolved",
          title: `Info request resolved — ${app.reference_code}`,
          body: "Your file resumed after the information request. Continue package or underwriting steps in the portal.",
        });
        return NextResponse.json({ application: updated });
      }
      case "issue_conditions": {
        const descriptions = body.descriptions.map((d) => d.trim()).filter(Boolean);
        const rows = descriptions.map((description) => ({
          application_id: id,
          description,
          status: "open" as const,
          created_by: session.user.id,
        }));
        const { data: created, error } = await db.from("conditions").insert(rows).select("*");
        if (error) throw new Error(error.message);
        if (app.status !== "underwriting" && app.status !== "clear_to_close") {
          await pushStatus("underwriting", "Conditions issued; file remains in underwriting.");
        }
        await notifyLifecycleEvent({
          borrowerId: app.borrower_id,
          applicationId: id,
          referenceCode: app.reference_code,
          kind: "conditions_issued",
          title: `Conditions issued — ${app.reference_code}`,
          body: `${descriptions.length} prior-to-funding condition(s) were added. Open the file to review the checklist.`,
        });
        return NextResponse.json({
          conditions: (created ?? []).map((r) => mapCondition(r as Record<string, unknown>)),
        });
      }
      case "update_condition": {
        const patch: Record<string, unknown> = { status: body.status };
        if (body.status === "satisfied" || body.status === "waived") {
          patch.satisfied_at = now;
        } else {
          patch.satisfied_at = null;
        }
        const { data: updated, error } = await db
          .from("conditions")
          .update(patch)
          .eq("id", body.conditionId)
          .eq("application_id", id)
          .select("*")
          .single();
        if (error || !updated) throw new Error(error?.message || "Condition update failed");
        return NextResponse.json({
          condition: mapCondition(updated as Record<string, unknown>),
        });
      }
      case "mark_document": {
        const { data: doc, error } = await db
          .from("documents")
          .update({ status: body.status, updated_at: now })
          .eq("id", body.docId)
          .select("*")
          .single();
        if (error || !doc) throw new Error(error?.message || "Document update failed");
        return NextResponse.json({ document: mapDocument(doc as Record<string, unknown>) });
      }
      case "generate_loi": {
        const fileName = `LOI-${app.reference_code}.pdf`;
        const storage_path = `${id}/${crypto.randomUUID()}-${fileName}`;
        let borrowerName: string | null = null;
        try {
          const { data: borrower } = await db
            .from("users")
            .select("full_name")
            .eq("id", app.borrower_id)
            .maybeSingle();
          borrowerName = borrower?.full_name ? String(borrower.full_name) : null;
        } catch {
          borrowerName = null;
        }
        const pdfBytes = buildLoiPdf(
          loiPdfInputFromApplication({
            ...app,
            borrower_name: borrowerName,
            status_label: applicationStatusLabels.loi_issued.label,
          }),
        );
        const { error: uploadError } = await db.storage.from(DOC_BUCKET).upload(storage_path, pdfBytes, {
          contentType: "application/pdf",
          upsert: false,
        });
        if (uploadError) throw new Error(uploadError.message || "LOI upload failed");

        const updated = await pushStatus("loi_issued", "LOI generated and attached to file.");
        const { data: doc, error } = await db
          .from("documents")
          .insert({
            application_id: id,
            doc_type: "loi",
            file_name: fileName,
            storage_path,
            mime_type: "application/pdf",
            file_size_bytes: pdfBytes.byteLength,
            status: "received",
            uploaded_by: session.user.id,
          })
          .select("*")
          .single();
        if (error || !doc) throw new Error(error?.message || "LOI document failed");

        const payload = {
          reference_code: app.reference_code,
          property_address: app.property_address,
          property_city: app.property_city,
          property_state: app.property_state,
          property_postal: app.property_postal,
          loan_amount: app.loan_amount,
          loan_type: app.loan_type,
          purchase_price: app.purchase_price,
          estimated_arv: app.estimated_arv,
          borrower_name: borrowerName,
          generated_at: now,
          disclaimer: "Subject to diligence — not a commitment to lend.",
        };
        const { error: loiError } = await db.from("loi_documents").insert({
          application_id: id,
          generated_by: session.user.id,
          storage_path,
          payload,
        });
        if (loiError) throw new Error(loiError.message || "LOI registry insert failed");

        await notifyLifecycleEvent({
          borrowerId: app.borrower_id,
          applicationId: id,
          referenceCode: app.reference_code,
          kind: "loi_issued",
          title: `Letter of Intent — ${app.reference_code}`,
          body: "An LOI was issued on your file. Download it from Documents and continue the package checklist.",
        });

        return NextResponse.json({
          application: updated,
          document: mapDocument(doc as Record<string, unknown>),
        });
      }
      case "seed_draws": {
        const rehabTypes = new Set(["rehab_fix_flip", "ground_up", "new_construction"]);
        if (!rehabTypes.has(app.loan_type)) {
          return NextResponse.json(
            { error: "Draw schedules apply to rehab, ground-up, and new construction files." },
            { status: 400 },
          );
        }
        const { count } = await db
          .from("draw_schedules")
          .select("id", { count: "exact", head: true })
          .eq("application_id", id);
        if ((count ?? 0) > 0) {
          const { data: existing } = await db
            .from("draw_schedules")
            .select("*")
            .eq("application_id", id)
            .order("sort_order", { ascending: true });
          return NextResponse.json({
            draws: (existing ?? []).map((r) => mapDrawSchedule(r as Record<string, unknown>)),
          });
        }
        const budget = app.loan_amount || 0;
        const lines =
          body.lines && body.lines.length > 0
            ? body.lines
            : DEFAULT_DRAWS.map((d, i) => ({
                label: d.label,
                amount: Math.round(budget * d.amount),
                sort_order: i,
              }));
        const rows = lines.map((line, i) => ({
          application_id: id,
          label: line.label,
          amount: "amount" in line ? Number((line as { amount: number }).amount) : 0,
          sort_order: i,
          status: "scheduled" as const,
          created_by: session.user.id,
        }));
        const { data: created, error } = await db.from("draw_schedules").insert(rows).select("*");
        if (error) throw new Error(error.message);
        await notifyLifecycleEvent({
          borrowerId: app.borrower_id,
          applicationId: id,
          referenceCode: app.reference_code,
          kind: "draws_seeded",
          title: `Draw schedule ready — ${app.reference_code}`,
          body: "A construction draw schedule was added to your file. Request draws as milestones are verified.",
        });
        return NextResponse.json({
          draws: (created ?? []).map((r) => mapDrawSchedule(r as Record<string, unknown>)),
        });
      }
      case "update_draw": {
        const role = session.user.role;
        const next = body.status;
        if (next === "requested" && role !== "borrower" && role !== "vault" && role !== "processor") {
          return NextResponse.json({ error: "Only borrower/ops can request a draw." }, { status: 403 });
        }
        if (
          (next === "approved" || next === "funded" || next === "rejected") &&
          role !== "vault" &&
          role !== "lender" &&
          role !== "processor"
        ) {
          return NextResponse.json({ error: "Only ops/lender can decide draws." }, { status: 403 });
        }
        const patch: Record<string, unknown> = {
          status: next,
          note: body.note?.trim() || null,
        };
        if (next === "requested") patch.requested_at = now;
        if (next === "approved" || next === "funded" || next === "rejected") {
          patch.decided_at = now;
          patch.decided_by = session.user.id;
        }
        const { data: updated, error } = await db
          .from("draw_schedules")
          .update(patch)
          .eq("id", body.drawId)
          .eq("application_id", id)
          .select("*")
          .single();
        if (error || !updated) throw new Error(error?.message || "Draw update failed");
        const mapped = mapDrawSchedule(updated as Record<string, unknown>);
        if (next === "requested") {
          await notifyLifecycleEvent({
            borrowerId: app.borrower_id,
            applicationId: id,
            referenceCode: app.reference_code,
            kind: "draw_requested",
            title: `Draw requested — ${mapped.label}`,
            body: "A draw request is awaiting ops review on your file.",
            alsoNotifyVault: true,
            vaultTitle: `Draw requested — ${app.reference_code}`,
            vaultBody: `${mapped.label} was requested.`,
          });
        } else if (next === "approved" || next === "funded" || next === "rejected") {
          await notifyLifecycleEvent({
            borrowerId: app.borrower_id,
            applicationId: id,
            referenceCode: app.reference_code,
            kind: `draw_${next}`,
            title: `Draw ${next} — ${mapped.label}`,
            body:
              next === "rejected"
                ? "A draw request was rejected. Open the file for the note and next steps."
                : `Draw marked ${next}. Progress remains on the file timeline.`,
          });
        }
        return NextResponse.json({ draw: mapped });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Action failed" },
      { status: 500 },
    );
  }
}
