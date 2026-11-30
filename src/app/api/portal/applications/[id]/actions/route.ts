import { NextResponse } from "next/server";
import { buildLoiPdf, loiPdfInputFromApplication } from "@/lib/apply/loi-pdf";
import { mapApplication, mapCondition, mapDocument } from "@/lib/data/mappers";
import { getServerAppSession } from "@/lib/data/session-server";
import { applicationStatusLabels } from "@/lib/labels/status-labels";
import { notifyInfoRequested } from "@/lib/notify";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasServiceRole, isSupabaseConfigured } from "@/lib/supabase/env";
import type { ApplicationStatus, DocumentStatus } from "@/lib/types/database";

export const runtime = "nodejs";

const DOC_BUCKET = "application-documents";

type Params = { params: Promise<{ id: string }> };

type ActionBody =
  | { action: "transition"; toStatus: ApplicationStatus; note?: string }
  | { action: "assign_processor"; processorUserId: string }
  | { action: "assign_lender"; lenderOrgId: string }
  | { action: "assign_escrow"; escrowOrgId: string }
  | { action: "request_info"; note: string }
  | { action: "resolve_info" }
  | { action: "issue_conditions"; descriptions: string[] }
  | { action: "mark_document"; docId: string; status: DocumentStatus }
  | { action: "generate_loi" };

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
  // User JWT only — RLS enforces assignment/borrower scope (A2).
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
        return NextResponse.json({ application: updated });
      }
      case "assign_processor": {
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
        return NextResponse.json({ application: mapApplication(updated as Record<string, unknown>) });
      }
      case "assign_lender": {
        const { data: updated, error } = await db
          .from("loan_applications")
          .update({ lender_org_id: body.lenderOrgId, updated_at: now })
          .eq("id", id)
          .select("*")
          .single();
        if (error || !updated) throw new Error(error?.message || "Assign failed");
        return NextResponse.json({ application: mapApplication(updated as Record<string, unknown>) });
      }
      case "assign_escrow": {
        const { data: updated, error } = await db
          .from("loan_applications")
          .update({ escrow_org_id: body.escrowOrgId, updated_at: now })
          .eq("id", id)
          .select("*")
          .single();
        if (error || !updated) throw new Error(error?.message || "Assign failed");
        return NextResponse.json({ application: mapApplication(updated as Record<string, unknown>) });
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
          /* notifications are best-effort */
        }
        return NextResponse.json({ application: updated });
      }
      case "resolve_info": {
        const resume = app.info_requested_from ?? "package_submission";
        const updated = await pushStatus(resume, "Information request resolved; file resumed.");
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
        return NextResponse.json({
          conditions: (created ?? []).map((r) => mapCondition(r as Record<string, unknown>)),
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

        return NextResponse.json({
          application: updated,
          document: mapDocument(doc as Record<string, unknown>),
        });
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
