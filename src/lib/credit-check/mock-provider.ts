import type {
  CreditCheckProvider,
  CreditCheckProviderRequest,
  CreditCheckProviderResult,
} from "@/lib/credit-check/types";

function mockPdfBase64(label: string): string {
  // Minimal valid-ish PDF bytes (not for production viewing fidelity).
  const body = `%PDF-1.1
1 0 obj<<>>endobj
2 0 obj<< /Length 44 >>stream
BT /F1 12 Tf 40 700 Td (${label}) Tj ET
endstream
endobj
trailer<<>>
%%EOF`;
  return Buffer.from(body, "utf8").toString("base64");
}

function buildResult(
  input: CreditCheckProviderRequest,
  pathLabel: string,
): CreditCheckProviderResult {
  const pulledAt = new Date().toISOString();
  // Deterministic-ish mock score from reference code — illustrative only.
  const seed = Array.from(input.referenceCode).reduce((a, c) => a + c.charCodeAt(0), 0);
  const score = 620 + (seed % 120);
  return {
    provider_reference: `mock-${pathLabel}-${input.applicationId.slice(0, 8)}-${Date.now()}`,
    score_summary: {
      score,
      score_model: "Mock FICO-like (sandbox)",
      pulled_at: pulledAt,
      bureau: "MockBureau",
      notes: `Sandbox ${pathLabel} result for ${input.borrowerName}. Not a real credit pull.`,
    },
    documents: [
      {
        file_name: `credit-report-${input.referenceCode}-${pathLabel}.pdf`,
        mime_type: "application/pdf",
        content_base64: mockPdfBase64(`Vault mock credit report ${input.referenceCode}`),
      },
    ],
  };
}

export const mockCreditCheckProvider: CreditCheckProvider = {
  name: "mock",
  async runProviderCheck(input) {
    return buildResult(input, "provider");
  },
  async retrieveBorrowerCheck(input) {
    return buildResult(input, "borrower");
  },
};
