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

/** Minimal valid PDF used for generated LOI placeholders until counsel PDF templates ship. */
export function buildPlaceholderLoiPdf(referenceCode: string): Uint8Array {
  const encoder = new TextEncoder();
  const byteLen = (s: string) => encoder.encode(s).byteLength;
  const safeRef = referenceCode.replace(/[^\w\-]/g, "").slice(0, 32) || "VFS";
  const contentStream = `BT /F1 16 Tf 72 720 Td (Vault Financial Services - Letter of Intent) Tj 0 -28 Td (Reference ${safeRef}) Tj 0 -28 Td (Placeholder LOI - replace with counsel template.) Tj ET`;
  const objects: string[] = [
    "1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n",
    "2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n",
    "3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources<< /Font<< /F1 5 0 R >> >> >>endobj\n",
    `4 0 obj<< /Length ${byteLen(contentStream)} >>stream\n${contentStream}\nendstream\nendobj\n`,
    "5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n",
  ];

  let body = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(byteLen(body));
    body += obj;
  }
  const xrefStart = byteLen(body);
  let xref = `xref\n0 ${objects.length + 1}\n`;
  xref += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  body += xref;
  body += `trailer<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  body += `startxref\n${xrefStart}\n%%EOF\n`;
  return encoder.encode(body);
}
