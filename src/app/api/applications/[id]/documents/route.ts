import { NextResponse } from "next/server";
import {
  isAllowedUploadMime,
  MAX_UPLOAD_BYTES,
} from "@/lib/apply/allowed-uploads";
import { buildAttestationRecord } from "@/lib/credit/attestation";
import { mergeScoreSummary, parseCreditReportBytes } from "@/lib/credit/parse-report";
import { creditCheckExpiresAtIso } from "@/lib/credit/validity";
import { mapCreditCheck } from "@/lib/credit-check";
import { mapDocument } from "@/lib/data/mappers";
import { getServerAppSession } from "@/lib/data/session-server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";
const BUCKET = "application-documents";
type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const { id: applicationId } = await params;
  const session = await getServerAppSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  const docType = String(form.get("doc_type") || "other");
  const attestationAccepted = String(form.get("attestation_accepted") || "") === "true";
  if (!(file instanceof File)) return NextResponse.json({ error: "file is required" }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "File exceeds 25MB limit" }, { status: 400 });
  }
  const mime = file.type || "application/octet-stream";
  if (!isAllowedUploadMime(mime)) {
    return NextResponse.json(
      {
        error:
          "Unsupported file type. Use PDF, JPEG, PNG, WEBP, HEIC, Word, or Excel.",
      },
      { status: 400 },
    );
  }

  if (docType === "credit_report" && !attestationAccepted) {
    return NextResponse.json(
      { error: "Credit report attestation is required before upload." },
      { status: 400 },
    );
  }

  // User-scoped client — RLS enforces loan access (no service-role bypass).
  const supabase = await createClient();
  const { data: app } = await supabase
    .from("loan_applications")
    .select("id, borrower_id")
    .eq("id", applicationId)
    .maybeSingle();
  if (!app) return NextResponse.json({ error: "Application not found" }, { status: 404 });

  const safeName = file.name.replace(/[^\w.\-()+ ]+/g, "_");
  const storage_path = `${applicationId}/${crypto.randomUUID()}-${safeName}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storage_path, bytes, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });
  if (uploadError) return NextResponse.json({ error: uploadError.message }, { status: 500 });

  const { data: docRow, error: docError } = await supabase
    .from("documents")
    .insert({
      application_id: applicationId,
      doc_type: docType,
      file_name: file.name,
      storage_path,
      mime_type: file.type || null,
      file_size_bytes: file.size,
      status: docType === "credit_report" ? "received" : "pending",
      uploaded_by: session.user.id,
    })
    .select("*")
    .single();
  if (docError || !docRow) {
    return NextResponse.json({ error: docError?.message || "Metadata insert failed" }, { status: 500 });
  }

  let creditCheck = null;
  if (docType === "credit_report") {
    const now = new Date().toISOString();
    const parsed = parseCreditReportBytes(bytes, mime);
    const score_summary = mergeScoreSummary(null, parsed, now);
    const attest = buildAttestationRecord(session.user.id, now);
    const { data: checkRow, error: checkError } = await supabase
      .from("credit_checks")
      .insert({
        application_id: applicationId,
        status: "completed",
        initiation_path: "borrower_initiated",
        provider: "upload",
        provider_fee_cents: 0,
        vault_fee_cents: 0,
        total_fee_cents: 0,
        fee_status: "waived",
        score_summary,
        document_id: (docRow as { id: string }).id,
        requested_by: session.user.id,
        authorized_by: session.user.id,
        authorized_at: now,
        completed_at: now,
        expires_at: creditCheckExpiresAtIso(now),
        ...attest,
        notes: "Score extracted from uploaded credit report.",
      })
      .select("*")
      .single();
    if (!checkError && checkRow) {
      creditCheck = mapCreditCheck(checkRow as Record<string, unknown>);
    }
  }

  return NextResponse.json(
    {
      document: mapDocument(docRow as Record<string, unknown>),
      credit_check: creditCheck,
    },
    { status: 201 },
  );
}
