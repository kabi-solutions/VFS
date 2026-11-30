import { mergeScoreSummary, parseCreditReportBytes, parseStructuredProviderPayload } from "@/lib/credit/parse-report";
import { getHttpProviderConfig } from "@/lib/credit-check/config";
import type {
  CreditCheckProvider,
  CreditCheckProviderRequest,
  CreditCheckProviderResult,
  CreditScoreSummary,
} from "@/lib/credit-check/types";

/**
 * Generic HTTP vendor stub. Point CREDIT_CHECK_HTTP_BASE_URL at a real vendor
 * adapter later (SoftPull / Experian Connect / Array / custom). Expected contract:
 *
 * POST {base}/v1/credit-checks
 * Authorization: Bearer {CREDIT_CHECK_HTTP_API_KEY}
 * Body: { applicationId, referenceCode, borrowerName, borrowerEmail, path, notes }
 * Response JSON:
 * {
 *   provider_reference: string,
 *   score_summary: { score, score_model, pulled_at, bureau, notes },
 *   documents: [{ file_name, mime_type, content_base64 }]
 * }
 */
async function callVendor(
  input: CreditCheckProviderRequest,
): Promise<CreditCheckProviderResult> {
  const { baseUrl, apiKey } = getHttpProviderConfig();
  if (!baseUrl) {
    throw new Error(
      "CREDIT_CHECK_HTTP_BASE_URL is not set. Use CREDIT_CHECK_PROVIDER=mock until a vendor endpoint is configured.",
    );
  }
  if (!apiKey) {
    throw new Error(
      "CREDIT_CHECK_HTTP_API_KEY is not set. Configure vendor credentials before switching CREDIT_CHECK_PROVIDER=http.",
    );
  }

  const url = `${baseUrl.replace(/\/$/, "")}/v1/credit-checks`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      applicationId: input.applicationId,
      referenceCode: input.referenceCode,
      borrowerName: input.borrowerName,
      borrowerEmail: input.borrowerEmail,
      path: input.path,
      notes: input.notes ?? null,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Credit vendor HTTP ${res.status}: ${text.slice(0, 240) || res.statusText}`);
  }

  const json = (await res.json()) as {
    provider_reference?: string;
    score_summary?: Partial<CreditScoreSummary>;
    documents?: Array<{
      file_name?: string;
      mime_type?: string;
      content_base64?: string;
    }>;
  };

  const score = json.score_summary ?? {};
  const documents = (json.documents ?? [])
    .filter((d) => d.file_name && d.content_base64)
    .map((d) => ({
      file_name: String(d.file_name),
      mime_type: String(d.mime_type || "application/pdf"),
      content_base64: String(d.content_base64),
    }));

  const structured = parseStructuredProviderPayload(json);
  let score_summary: CreditScoreSummary = mergeScoreSummary(
    {
      score: typeof score.score === "number" ? score.score : null,
      score_model: score.score_model != null ? String(score.score_model) : null,
      pulled_at: score.pulled_at != null ? String(score.pulled_at) : new Date().toISOString(),
      bureau: score.bureau != null ? String(score.bureau) : null,
      notes: score.notes != null ? String(score.notes) : null,
    },
    structured,
  );

  const firstDoc = documents[0];
  if (firstDoc) {
    const bytes = Buffer.from(firstDoc.content_base64, "base64");
    const parsed = parseCreditReportBytes(bytes, firstDoc.mime_type);
    score_summary = mergeScoreSummary(score_summary, parsed, score_summary.pulled_at);
  }

  return {
    provider_reference: String(json.provider_reference || `http-${Date.now()}`),
    score_summary,
    documents,
  };
}

export const httpCreditCheckProvider: CreditCheckProvider = {
  name: "http",
  async runProviderCheck(input) {
    return callVendor({ ...input, path: "provider_run" });
  },
  async retrieveBorrowerCheck(input) {
    return callVendor({ ...input, path: "borrower_initiated" });
  },
};
