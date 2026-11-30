/** Credit checks remain reusable for this many days after completion. */
export const CREDIT_CHECK_VALIDITY_DAYS = 10;

export function creditCheckExpiresAt(completedAt: Date | string): Date {
  const start = typeof completedAt === "string" ? new Date(completedAt) : completedAt;
  const expires = new Date(start.getTime());
  expires.setUTCDate(expires.getUTCDate() + CREDIT_CHECK_VALIDITY_DAYS);
  return expires;
}

export function creditCheckExpiresAtIso(completedAt: Date | string): string {
  return creditCheckExpiresAt(completedAt).toISOString();
}

export function isCreditCheckValid(
  check: {
    status: string;
    completed_at?: string | null;
    expires_at?: string | null;
  },
  now: Date = new Date(),
): boolean {
  if (check.status !== "completed") return false;
  const expiresAt =
    check.expires_at != null
      ? new Date(check.expires_at)
      : check.completed_at
        ? creditCheckExpiresAt(check.completed_at)
        : null;
  if (!expiresAt || Number.isNaN(expiresAt.getTime())) return false;
  return expiresAt.getTime() > now.getTime();
}

export function creditValidityLabel(
  check: {
    status: string;
    completed_at?: string | null;
    expires_at?: string | null;
  },
  now: Date = new Date(),
): { label: string; expired: boolean; validUntil: string | null } {
  if (check.status !== "completed") {
    return { label: "Not completed", expired: false, validUntil: null };
  }
  const expiresAt =
    check.expires_at != null
      ? new Date(check.expires_at)
      : check.completed_at
        ? creditCheckExpiresAt(check.completed_at)
        : null;
  if (!expiresAt || Number.isNaN(expiresAt.getTime())) {
    return { label: "Validity unknown", expired: false, validUntil: null };
  }
  const validUntil = expiresAt.toISOString();
  if (expiresAt.getTime() <= now.getTime()) {
    return { label: "Expired", expired: true, validUntil };
  }
  return { label: "Valid until", expired: false, validUntil };
}
