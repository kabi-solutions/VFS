import { loanTypeLabels } from "@/lib/labels/status-labels";
import type { LoanApplication, LoanType } from "@/lib/types/database";

function pdfEscape(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function money(amount: number | null | undefined): string {
  if (amount == null || Number.isNaN(Number(amount))) return "To be determined";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "America/Los_Angeles",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export type LoiPdfInput = {
  reference_code: string;
  property_address: string;
  property_city: string;
  property_state: string;
  property_postal: string;
  loan_type: LoanType;
  loan_amount: number;
  purchase_price?: number | null;
  estimated_arv?: number | null;
  borrower_name?: string | null;
  generated_at?: string;
  status_label?: string;
};

export function loiPdfInputFromApplication(
  app: Pick<
    LoanApplication,
    | "reference_code"
    | "property_address"
    | "property_city"
    | "property_state"
    | "property_postal"
    | "loan_type"
    | "loan_amount"
    | "purchase_price"
    | "estimated_arv"
  > & { borrower_name?: string | null; status_label?: string },
): LoiPdfInput {
  return {
    reference_code: app.reference_code,
    property_address: app.property_address,
    property_city: app.property_city,
    property_state: app.property_state,
    property_postal: app.property_postal,
    loan_type: app.loan_type,
    loan_amount: app.loan_amount,
    purchase_price: app.purchase_price,
    estimated_arv: app.estimated_arv,
    borrower_name: app.borrower_name ?? null,
    generated_at: new Date().toISOString(),
    status_label: app.status_label ?? "Letter of Intent issued",
  };
}

/** Multi-section Letter of Intent PDF (text-based). Subject to diligence — not a commitment to lend. */
export function buildLoiPdf(input: LoiPdfInput): Uint8Array {
  const encoder = new TextEncoder();
  const byteLen = (s: string) => encoder.encode(s).byteLength;
  const generatedAt = input.generated_at ?? new Date().toISOString();
  const propertyLine = [
    input.property_address,
    `${input.property_city}, ${input.property_state} ${input.property_postal}`,
  ]
    .map((p) => p.trim())
    .filter(Boolean)
    .join(", ");
  const loanLabel = loanTypeLabels[input.loan_type] ?? String(input.loan_type);
  const borrower = (input.borrower_name || "Borrower of record").trim();
  const status = (input.status_label || "Letter of Intent issued").trim();

  const lines: { text: string; size: number; gap: number; bold?: boolean }[] = [
    { text: "VAULT FINANCIAL SERVICES", size: 16, gap: 18, bold: true },
    { text: "Letter of Intent", size: 14, gap: 22, bold: true },
    { text: `Reference: ${input.reference_code}`, size: 11, gap: 16 },
    { text: `Date: ${formatDate(generatedAt)}`, size: 11, gap: 24 },
    { text: "1. Parties", size: 12, gap: 16, bold: true },
    { text: `Lender / Originator: Vault Financial Services ("Vault")`, size: 10, gap: 14 },
    { text: `Borrower / Applicant: ${borrower}`, size: 10, gap: 20 },
    { text: "2. Subject Property", size: 12, gap: 16, bold: true },
    { text: propertyLine || "Address on file", size: 10, gap: 20 },
    { text: "3. Proposed Loan Structure", size: 12, gap: 16, bold: true },
    { text: `Loan type: ${loanLabel}`, size: 10, gap: 14 },
    { text: `Indicative loan amount: ${money(input.loan_amount)}`, size: 10, gap: 14 },
    { text: `Purchase price (if applicable): ${money(input.purchase_price)}`, size: 10, gap: 14 },
    { text: `Estimated ARV (if applicable): ${money(input.estimated_arv)}`, size: 10, gap: 20 },
    { text: "4. Status", size: 12, gap: 16, bold: true },
    { text: status, size: 10, gap: 14 },
    { text: "This LOI reflects preliminary interest based on information submitted to date.", size: 10, gap: 20 },
    { text: "5. Important Disclaimer", size: 12, gap: 16, bold: true },
    { text: "THIS LETTER OF INTENT IS SUBJECT TO DILIGENCE AND IS NOT A COMMITMENT TO LEND.", size: 10, gap: 14 },
    { text: "Any funding is contingent on satisfactory underwriting, documentation,", size: 10, gap: 12 },
    { text: "title, appraisal/valuation, insurance, entity review, and final credit approval.", size: 10, gap: 12 },
    { text: "Terms shown are indicative only. Rates, fees, LTV, and conditions are not", size: 10, gap: 12 },
    { text: "offered or guaranteed by this document. Vault may decline or modify structure.", size: 10, gap: 20 },
    { text: "6. Next Steps", size: 12, gap: 16, bold: true },
    { text: "Continue package completion in Vector by Vault. Respond to any information", size: 10, gap: 12 },
    { text: "requests on the file. Questions: use Client Login or Contact Vault.", size: 10, gap: 28 },
    { text: "Vault Financial Services  ·  Southern Nevada  ·  vfs-swart.vercel.app", size: 9, gap: 12 },
  ];

  const ops: string[] = ["BT", "/F1 11 Tf", "72 720 Td"];
  let first = true;
  for (const line of lines) {
    const font = line.bold ? "/F2" : "/F1";
    if (!first) {
      ops.push(`0 -${line.gap} Td`);
    } else {
      first = false;
    }
    ops.push(`${font} ${line.size} Tf`);
    ops.push(`(${pdfEscape(line.text.slice(0, 110))}) Tj`);
  }
  ops.push("ET");
  const contentStream = ops.join("\n");

  const objects: string[] = [
    "1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n",
    "2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n",
    "3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources<< /Font<< /F1 5 0 R /F2 6 0 R >> >> >>endobj\n",
    `4 0 obj<< /Length ${byteLen(contentStream)} >>stream\n${contentStream}\nendstream\nendobj\n`,
    "5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n",
    "6 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>endobj\n",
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

/** Alias kept for older imports. */
export function buildPlaceholderLoiPdf(referenceCode: string): Uint8Array {
  return buildLoiPdf({
    reference_code: referenceCode,
    property_address: "Subject property on file",
    property_city: "",
    property_state: "",
    property_postal: "",
    loan_type: "private_money",
    loan_amount: 0,
  });
}
