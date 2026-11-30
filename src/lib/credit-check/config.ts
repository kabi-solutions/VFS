/**
 * Credit check fee + provider configuration.
 * Fees are in cents. Total charged = provider fee + Vault markup.
 */

export type CreditCheckProviderId = "mock" | "http";

export type CreditCheckFeeConfig = {
  providerFeeCents: number;
  vaultFeeCents: number;
  totalFeeCents: number;
};

function parseCents(raw: string | undefined, fallback: number): number {
  if (raw == null || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.round(n);
}

export function getCreditCheckProviderId(): CreditCheckProviderId {
  const raw = process.env.CREDIT_CHECK_PROVIDER?.trim().toLowerCase();
  if (raw === "http") return "http";
  return "mock";
}

/** Default: $24.99 provider + $5.00 Vault markup = $29.99 total (sandbox defaults). */
export function getCreditCheckFeeConfig(): CreditCheckFeeConfig {
  const providerFeeCents = parseCents(process.env.CREDIT_CHECK_PROVIDER_FEE_CENTS, 2499);
  const vaultFeeCents = parseCents(process.env.CREDIT_CHECK_VAULT_FEE_CENTS, 500);
  return {
    providerFeeCents,
    vaultFeeCents,
    totalFeeCents: providerFeeCents + vaultFeeCents,
  };
}

export function getHttpProviderConfig(): {
  baseUrl: string | null;
  apiKey: string | null;
} {
  return {
    baseUrl: process.env.CREDIT_CHECK_HTTP_BASE_URL?.trim() || null,
    apiKey: process.env.CREDIT_CHECK_HTTP_API_KEY?.trim() || null,
  };
}
