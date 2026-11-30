import { getCreditCheckFeeConfig, getCreditCheckProviderId } from "@/lib/credit-check/config";
import { httpCreditCheckProvider } from "@/lib/credit-check/http-provider";
import { mockCreditCheckProvider } from "@/lib/credit-check/mock-provider";
import type { CreditCheck, CreditCheckProvider, CreditScoreSummary } from "@/lib/credit-check/types";

export * from "@/lib/credit-check/types";
export { getCreditCheckFeeConfig, getCreditCheckProviderId } from "@/lib/credit-check/config";

export function getCreditCheckProvider(): CreditCheckProvider {
  const id = getCreditCheckProviderId();
  if (id === "http") return httpCreditCheckProvider;
  return mockCreditCheckProvider;
}

export function formatFeeCents(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function mapCreditCheck(row: Record<string, unknown>): CreditCheck {
  const summary = row.score_summary;
  let score_summary: CreditScoreSummary | null = null;
  if (summary && typeof summary === "object") {
    const s = summary as Record<string, unknown>;
    score_summary = {
      score: typeof s.score === "number" ? s.score : null,
      score_model: s.score_model != null ? String(s.score_model) : null,
      pulled_at: s.pulled_at != null ? String(s.pulled_at) : null,
      bureau: s.bureau != null ? String(s.bureau) : null,
      notes: s.notes != null ? String(s.notes) : null,
    };
  }

  return {
    id: String(row.id),
    application_id: String(row.application_id),
    status: row.status as CreditCheck["status"],
    initiation_path: row.initiation_path as CreditCheck["initiation_path"],
    provider: String(row.provider ?? "mock"),
    provider_reference: row.provider_reference != null ? String(row.provider_reference) : null,
    provider_fee_cents: Number(row.provider_fee_cents ?? 0),
    vault_fee_cents: Number(row.vault_fee_cents ?? 0),
    total_fee_cents: Number(row.total_fee_cents ?? 0),
    fee_status: row.fee_status as CreditCheck["fee_status"],
    score_summary,
    document_id: row.document_id ? String(row.document_id) : null,
    requested_by: row.requested_by ? String(row.requested_by) : null,
    authorized_by: row.authorized_by ? String(row.authorized_by) : null,
    authorized_at: row.authorized_at ? String(row.authorized_at) : null,
    completed_at: row.completed_at ? String(row.completed_at) : null,
    notes: row.notes != null ? String(row.notes) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function feeSnapshot() {
  return getCreditCheckFeeConfig();
}
