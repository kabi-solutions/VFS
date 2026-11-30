import type { SupabaseClient } from "@supabase/supabase-js";

const DOC_BUCKET = "application-documents";

export async function attachCreditReportDocument(
  db: SupabaseClient,
  opts: {
    applicationId: string;
    uploadedBy: string | null;
    fileName: string;
    mimeType: string;
    contentBase64: string;
  },
): Promise<{ documentId: string; storagePath: string; fileSize: number }> {
  const bytes = Buffer.from(opts.contentBase64, "base64");
  const storage_path = `${opts.applicationId}/${crypto.randomUUID()}-${opts.fileName}`;
  const { error: uploadError } = await db.storage.from(DOC_BUCKET).upload(storage_path, bytes, {
    contentType: opts.mimeType || "application/pdf",
    upsert: false,
  });
  if (uploadError) throw new Error(uploadError.message || "Credit report upload failed");

  const { data: doc, error } = await db
    .from("documents")
    .insert({
      application_id: opts.applicationId,
      doc_type: "credit_report",
      file_name: opts.fileName,
      storage_path,
      mime_type: opts.mimeType || "application/pdf",
      file_size_bytes: bytes.byteLength,
      status: "received",
      uploaded_by: opts.uploadedBy,
    })
    .select("id")
    .single();
  if (error || !doc) throw new Error(error?.message || "Credit report document insert failed");

  return {
    documentId: String((doc as { id: string }).id),
    storagePath: storage_path,
    fileSize: bytes.byteLength,
  };
}
