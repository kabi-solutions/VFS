/** MIME types accepted by the application-documents Storage bucket. */
export const ALLOWED_UPLOAD_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
] as const;

export const ALLOWED_UPLOAD_ACCEPT = ALLOWED_UPLOAD_MIME_TYPES.join(",");

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export function isAllowedUploadMime(mime: string | null | undefined): boolean {
  if (!mime) return false;
  return (ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(mime);
}

export { buildLoiPdf, buildPlaceholderLoiPdf, loiPdfInputFromApplication } from "@/lib/apply/loi-pdf";
