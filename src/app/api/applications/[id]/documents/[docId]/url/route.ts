import { NextResponse } from "next/server";
import { getServerAppSession } from "@/lib/data/session-server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";

const BUCKET = "application-documents";
const SIGNED_TTL_SECONDS = 60 * 15;

type Params = { params: Promise<{ id: string; docId: string }> };

/** Return a short-lived signed download URL for a document the caller can access. */
export async function GET(_request: Request, { params }: Params) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const session = await getServerAppSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: applicationId, docId } = await params;
  const supabase = await createClient();

  const { data: app } = await supabase
    .from("loan_applications")
    .select("id")
    .eq("id", applicationId)
    .maybeSingle();
  if (!app) return NextResponse.json({ error: "Application not found" }, { status: 404 });

  const { data: doc, error: docError } = await supabase
    .from("documents")
    .select("id, application_id, file_name, storage_path, mime_type")
    .eq("id", docId)
    .eq("application_id", applicationId)
    .maybeSingle();
  if (docError || !doc) {
    return NextResponse.json({ error: docError?.message || "Document not found" }, { status: 404 });
  }

  const storagePath = String((doc as { storage_path: string }).storage_path || "");
  // Meta-only Apply rows use .../meta/... and have no Storage object.
  if (!storagePath || storagePath.includes("/meta/")) {
    return NextResponse.json(
      { error: "This document has no file bytes stored yet. Re-upload from the portal." },
      { status: 404 },
    );
  }

  const { data: signed, error: signError } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(storagePath, SIGNED_TTL_SECONDS, {
      download: String((doc as { file_name: string }).file_name || "document"),
    });
  if (signError || !signed?.signedUrl) {
    return NextResponse.json(
      { error: signError?.message || "Could not create download link" },
      { status: 404 },
    );
  }

  return NextResponse.json({
    url: signed.signedUrl,
    expiresIn: SIGNED_TTL_SECONDS,
    fileName: (doc as { file_name: string }).file_name,
    mimeType: (doc as { mime_type: string | null }).mime_type,
  });
}
