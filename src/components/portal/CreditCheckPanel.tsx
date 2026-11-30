"use client";

import { Button } from "@/components/ui/Button";
import {
  authorizeAndStartCreditCheck,
  cancelCreditCheck,
  completeProviderCreditCheck,
  requestCreditCheck,
  setCreditCheckFeeStatus,
} from "@/lib/data/actions";
import { formatFeeCents } from "@/lib/credit-check";
import type { CreditCheck } from "@/lib/credit-check/types";
import type { UserRole } from "@/lib/types/database";

type Props = {
  applicationId: string;
  role: UserRole;
  checks: CreditCheck[];
  onChanged: () => void | Promise<void>;
  onMessage: (message: string) => void;
  onError: (message: string) => void;
};

function statusLabel(status: CreditCheck["status"]): string {
  return status.replace(/_/g, " ");
}

export function CreditCheckPanel({
  applicationId,
  role,
  checks,
  onChanged,
  onMessage,
  onError,
}: Props) {
  const isOps = role === "vault" || role === "processor" || role === "lender";
  const isBorrower = role === "borrower";

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      await onChanged();
      onMessage(success);
    } catch (e) {
      onError(e instanceof Error ? e.message : "Credit check action failed.");
    }
  }

  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[1.125rem] font-semibold tracking-[-0.02em] text-ink">
            Credit check
          </h2>
          <p className="mt-2 max-w-[40rem] text-[0.9375rem] leading-relaxed text-steel">
            Requested when diligence needs a report (package, underwriting, or a credit-report
            condition) — not required on Apply day one. Fee = provider fee + Vault markup; no
            marketing score cutoffs.
          </p>
        </div>
        {isOps ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                run(
                  () => requestCreditCheck(applicationId, "provider_run"),
                  "Provider-run credit check requested.",
                )
              }
            >
              Request (provider run)
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                run(
                  () => requestCreditCheck(applicationId, "borrower_initiated"),
                  "Borrower-initiated credit check requested.",
                )
              }
            >
              Request (borrower path)
            </Button>
          </div>
        ) : null}
      </div>

      {checks.length === 0 ? (
        <p className="mt-4 text-[0.9375rem] text-steel">
          No credit checks on this file yet.
          {isBorrower
            ? " Vault, processor, or lender will request one when the package needs it."
            : ""}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line rounded-2xl bg-white ring-1 ring-black/[0.04]">
          {checks.map((c) => (
            <li key={c.id} className="px-4 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[0.9375rem] font-medium text-ink">
                    {c.initiation_path === "provider_run"
                      ? "Provider-run check"
                      : "Borrower-initiated check"}
                  </p>
                  <p className="mt-1 text-[0.8125rem] text-steel">
                    {statusLabel(c.status)} · fee {formatFeeCents(c.total_fee_cents)} (
                    {formatFeeCents(c.provider_fee_cents)} provider +{" "}
                    {formatFeeCents(c.vault_fee_cents)} Vault) · {c.fee_status}
                    {c.provider ? ` · ${c.provider}` : ""}
                  </p>
                  {c.score_summary?.score != null ? (
                    <p className="mt-2 text-[0.875rem] text-charcoal">
                      Score summary: {c.score_summary.score}
                      {c.score_summary.score_model
                        ? ` (${c.score_summary.score_model})`
                        : ""}
                      {c.score_summary.bureau ? ` · ${c.score_summary.bureau}` : ""}
                    </p>
                  ) : null}
                  {c.notes ? (
                    <p className="mt-1 text-[0.8125rem] text-steel">{c.notes}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {isOps &&
                  c.initiation_path === "provider_run" &&
                  (c.status === "requested" || c.status === "in_progress") ? (
                    <button
                      type="button"
                      onClick={() =>
                        run(
                          () => completeProviderCreditCheck(applicationId, c.id),
                          "Provider credit check completed.",
                        )
                      }
                      className="rounded-full px-2.5 py-1 text-[0.75rem] font-medium text-steel ring-1 ring-line hover:bg-paper"
                    >
                      Run &amp; attach report
                    </button>
                  ) : null}
                  {(isBorrower || isOps) &&
                  c.initiation_path === "borrower_initiated" &&
                  (c.status === "awaiting_authorization" || c.status === "in_progress") ? (
                    <button
                      type="button"
                      onClick={() =>
                        run(
                          () => authorizeAndStartCreditCheck(applicationId, c.id),
                          "Credit check authorized and completed.",
                        )
                      }
                      className="rounded-full px-2.5 py-1 text-[0.75rem] font-medium text-steel ring-1 ring-line hover:bg-paper"
                    >
                      Authorize &amp; start
                    </button>
                  ) : null}
                  {isOps && c.status !== "completed" && c.status !== "cancelled" ? (
                    <button
                      type="button"
                      onClick={() =>
                        run(() => cancelCreditCheck(applicationId, c.id), "Credit check cancelled.")
                      }
                      className="rounded-full px-2.5 py-1 text-[0.75rem] font-medium text-steel ring-1 ring-line hover:bg-paper"
                    >
                      Cancel
                    </button>
                  ) : null}
                  {isOps
                    ? (["due", "paid", "waived"] as const).map((fee) => (
                        <button
                          key={fee}
                          type="button"
                          disabled={c.fee_status === fee}
                          onClick={() =>
                            run(
                              () => setCreditCheckFeeStatus(applicationId, c.id, fee),
                              `Fee marked ${fee}.`,
                            )
                          }
                          className="rounded-full px-2.5 py-1 text-[0.75rem] font-medium text-steel ring-1 ring-line hover:bg-paper disabled:opacity-40"
                        >
                          Fee {fee}
                        </button>
                      ))
                    : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
