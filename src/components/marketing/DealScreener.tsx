"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { marketingFormCardClass } from "@/components/marketing/formStyles";
import {
  FIT_LOAN_SIZE_MAX,
  FIT_LOAN_SIZE_MIN,
  FIT_CAPTION,
} from "@/lib/config/fit-criteria";
import {
  CREDIT_SCORE_OPTIONS,
  TIMELINE_OPTIONS,
  buildApplyHref,
  isLoanType,
} from "@/lib/config/apply-prefill";
import { loanTypeLabels } from "@/lib/labels/status-labels";
import type { LoanType } from "@/lib/types/database";

type FitResult = "likely" | "edge" | "unclear";

function evaluateFit(
  amount: number | null,
  loanType: string,
  creditScore: string,
): FitResult {
  if (amount == null || amount <= 0 || !loanType) return "unclear";
  if (amount < FIT_LOAN_SIZE_MIN * 0.5 || amount > FIT_LOAN_SIZE_MAX * 1.25) {
    return "edge";
  }
  // Soft edge when estimated band is very low — never a hard reject.
  if (creditScore === "below-580" || creditScore === "580-619") return "edge";
  if (amount >= FIT_LOAN_SIZE_MIN && amount <= FIT_LOAN_SIZE_MAX) return "likely";
  return "edge";
}

const fitCopy: Record<FitResult, { title: string; body: string }> = {
  likely: {
    title: "This looks like a conversation Vault can take.",
    body: "Based on size, product shape, and what you shared — not a credit decision. Apply so the team can review the full package, or we will follow up personally.",
  },
  edge: {
    title: "We’d like to talk with you personally.",
    body: "Something in this deal sits outside the typical range — that is not a rejection. A Vault team member will reach out to walk through options and next steps with you.",
  },
  unclear: {
    title: "Add a few details so we can point you the right way.",
    body: "Address, loan type, amount, timeline, credit band, and experience help us route a personal conversation. Nothing here is an approval or a denial.",
  },
};

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[1rem] text-ink outline-none focus:border-green";
const labelClass = "block text-[0.875rem] font-medium text-charcoal";

export function DealScreener() {
  const router = useRouter();
  const [address, setAddress] = useState("");
  const [loanType, setLoanType] = useState<LoanType | "">("");
  const [amount, setAmount] = useState("");
  const [timeline, setTimeline] = useState("");
  const [creditScore, setCreditScore] = useState("");
  const [projectCount, setProjectCount] = useState("");
  const [fixFlipCount, setFixFlipCount] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const amountNum = useMemo(() => {
    const n = Number(String(amount).replace(/,/g, ""));
    return Number.isFinite(n) ? n : null;
  }, [amount]);

  const fit = evaluateFit(amountNum, loanType, creditScore);
  const copy = fitCopy[submitted ? fit : "unclear"];

  function onCheck(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  function onStartFile() {
    if (!isLoanType(loanType) && loanType !== "") return;
    const href = buildApplyHref({
      address: address.trim() || undefined,
      loanType: loanType || undefined,
      amount: amount.trim() || undefined,
      timeline: timeline || undefined,
      creditScore: creditScore || undefined,
      projectCount: projectCount.trim() || undefined,
      fixFlipCount: fixFlipCount.trim() || undefined,
      source: "screener",
    });
    router.push(href);
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
      <form
        onSubmit={onCheck}
        className={marketingFormCardClass}
      >
        <h2 className="text-[1.375rem] font-semibold tracking-[-0.02em] text-ink">
          A few details. No credit decision.
        </h2>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-steel">
          Preliminary fit only — not underwriting, pricing, or approval.
        </p>
        <div className="mt-5 space-y-3.5">
          <div>
            <label htmlFor="screener-address" className={labelClass}>
              Property address
            </label>
            <input
              id="screener-address"
              className={fieldClass}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              autoComplete="street-address"
              placeholder="Street, city, state"
            />
          </div>
          <div>
            <label htmlFor="screener-loan-type" className={labelClass}>
              Loan type
            </label>
            <select
              id="screener-loan-type"
              className={fieldClass}
              value={loanType}
              onChange={(e) => setLoanType(e.target.value as LoanType | "")}
              required
            >
              <option value="">Select…</option>
              {(Object.keys(loanTypeLabels) as LoanType[]).map((t) => (
                <option key={t} value={t}>
                  {loanTypeLabels[t]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="screener-amount" className={labelClass}>
              Requested loan amount (USD)
            </label>
            <input
              id="screener-amount"
              className={fieldClass}
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 450000"
              required
            />
          </div>
          <div>
            <label htmlFor="screener-timeline" className={labelClass}>
              Funding timeline
            </label>
            <select
              id="screener-timeline"
              className={fieldClass}
              value={timeline}
              onChange={(e) => setTimeline(e.target.value)}
              required
            >
              <option value="">Select…</option>
              {TIMELINE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="screener-credit" className={labelClass}>
              Estimated credit score
            </label>
            <select
              id="screener-credit"
              className={fieldClass}
              value={creditScore}
              onChange={(e) => setCreditScore(e.target.value)}
            >
              <option value="">Select band…</option>
              {CREDIT_SCORE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="screener-projects" className={labelClass}>
                How many projects completed?
              </label>
              <input
                id="screener-projects"
                className={fieldClass}
                inputMode="numeric"
                value={projectCount}
                onChange={(e) => setProjectCount(e.target.value)}
                placeholder="e.g. 4"
              />
            </div>
            <div>
              <label htmlFor="screener-flips" className={labelClass}>
                How many fix-and-flips?
              </label>
              <input
                id="screener-flips"
                className={fieldClass}
                inputMode="numeric"
                value={fixFlipCount}
                onChange={(e) => setFixFlipCount(e.target.value)}
                placeholder="e.g. 2"
              />
            </div>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button type="submit">Check fit</Button>
          <Button type="button" variant="secondary" onClick={onStartFile}>
            Apply Now
          </Button>
        </div>
        <p className="mt-4 text-[0.8125rem] leading-relaxed text-steel">{FIT_CAPTION}</p>
      </form>
      <div className="rounded-[1.75rem] bg-green-mist p-5 sm:p-6">
        <p className="text-[0.8125rem] font-semibold tracking-[0.06em] text-green uppercase">
          Is Vault the right fit for your project?
        </p>
        <h3 className="mt-3 text-[1.25rem] font-semibold tracking-[-0.02em] text-ink">
          {copy.title}
        </h3>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-charcoal">{copy.body}</p>
        {submitted ? (
          <div className="mt-6">
            {fit === "edge" ? (
              <>
                <p className="rounded-2xl bg-white/70 px-4 py-3 text-[0.9375rem] leading-relaxed text-charcoal">
                  Expect a personal note from Vault — we will contact you to understand the deal
                  and help you decide what makes sense. You can also start a file now if you prefer.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button type="button" shine onClick={onStartFile}>
                    Start a file anyway
                  </Button>
                  <Button href="/contact" variant="secondary">
                    Prefer to talk first
                  </Button>
                </div>
              </>
            ) : (
              <>
                <Button type="button" shine onClick={onStartFile}>
                  Apply now with these details
                </Button>
                <p className="mt-3 text-[0.8125rem] text-steel">
                  Never a promise of approval. Terms are evaluated deal by deal.
                </p>
              </>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
