"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { usesSupabaseData } from "@/lib/data/source";

const schema = z.object({
  firmName: z.string().trim().min(2, "Enter the firm name."),
  contactName: z.string().trim().min(2, "Enter a contact name."),
  email: z.email("Enter a valid email."),
  phone: z.string().trim().min(7, "Enter a phone number."),
  markets: z.string().trim().max(500).optional(),
  borrowerName: z.string().trim().max(200).optional(),
  propertyAddress: z.string().trim().max(300).optional(),
  estimatedLoanAmount: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(2000).optional(),
});

type Values = z.infer<typeof schema>;

const fieldClass =
  "mt-2 w-full rounded-2xl border border-line-strong bg-white px-4 py-3 text-[1.0625rem] text-ink outline-none transition placeholder:text-steel/70 focus:border-green focus:shadow-[var(--shadow-focus)]";
const labelClass = "block text-[0.9375rem] font-medium text-charcoal";

export function BrokerReferralForm() {
  const [result, setResult] = useState<{ id: string; firmName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      firmName: "",
      contactName: "",
      email: "",
      phone: "",
      markets: "",
      borrowerName: "",
      propertyAddress: "",
      estimatedLoanAmount: "",
      notes: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      if (usesSupabaseData()) {
        const res = await fetch("/api/brokers/refer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || "Submit failed");
        setResult({ id: String(body.referral.id), firmName: values.firmName });
        return;
      }
      // Demo fallback — local acknowledgment only
      setResult({ id: `demo-${Date.now()}`, firmName: values.firmName });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Submit failed");
    }
  });

  if (result) {
    return (
      <div className="rounded-[2rem] bg-white p-8 shadow-[0_20px_60px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.04] sm:p-10">
        <p className="text-[0.875rem] font-semibold text-green">Referral received</p>
        <h2 className="headline-lg mt-3 max-w-[18ch] text-balance text-ink">
          We have your broker referral.
        </h2>
        <p className="mt-4 text-[1.0625rem] leading-relaxed text-steel">
          Vault logged an intake for <span className="font-medium text-charcoal">{result.firmName}</span>.
          Attribution stays on the file trail when the borrower Applies — use partner referral on the
          deal screener or Apply notes when helpful.
        </p>
        <p className="mt-4 font-mono text-[0.8125rem] text-steel">Referral ID {result.id}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button href="/apply">Borrower Apply</Button>
          <Button href="/screener" variant="secondary">
            Deal screener
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-[2rem] bg-white p-8 shadow-[0_20px_60px_rgba(0,0,0,0.06)] ring-1 ring-black/[0.04] sm:p-10"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="firmName">
            Firm name
          </label>
          <input id="firmName" className={fieldClass} {...register("firmName")} />
          {errors.firmName ? <p className="mt-2 text-[0.875rem] text-red-700">{errors.firmName.message}</p> : null}
        </div>
        <div>
          <label className={labelClass} htmlFor="contactName">
            Contact name
          </label>
          <input id="contactName" className={fieldClass} {...register("contactName")} />
          {errors.contactName ? <p className="mt-2 text-[0.875rem] text-red-700">{errors.contactName.message}</p> : null}
        </div>
        <div>
          <label className={labelClass} htmlFor="email">
            Work email
          </label>
          <input id="email" type="email" className={fieldClass} {...register("email")} />
          {errors.email ? <p className="mt-2 text-[0.875rem] text-red-700">{errors.email.message}</p> : null}
        </div>
        <div>
          <label className={labelClass} htmlFor="phone">
            Phone
          </label>
          <input id="phone" className={fieldClass} {...register("phone")} />
          {errors.phone ? <p className="mt-2 text-[0.875rem] text-red-700">{errors.phone.message}</p> : null}
        </div>
        <div>
          <label className={labelClass} htmlFor="markets">
            Markets (optional)
          </label>
          <input id="markets" className={fieldClass} placeholder="NV, CA, TX…" {...register("markets")} />
        </div>
        <div>
          <label className={labelClass} htmlFor="borrowerName">
            Borrower name (optional)
          </label>
          <input id="borrowerName" className={fieldClass} {...register("borrowerName")} />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="propertyAddress">
            Subject property (optional)
          </label>
          <input id="propertyAddress" className={fieldClass} {...register("propertyAddress")} />
        </div>
        <div>
          <label className={labelClass} htmlFor="estimatedLoanAmount">
            Estimated loan amount (optional)
          </label>
          <input id="estimatedLoanAmount" className={fieldClass} inputMode="decimal" {...register("estimatedLoanAmount")} />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="notes">
            Notes (optional)
          </label>
          <textarea id="notes" rows={4} className={fieldClass} {...register("notes")} />
        </div>
      </div>
      {error ? <p className="mt-4 text-[0.875rem] text-red-700">{error}</p> : null}
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={isSubmitting} shine>
          {isSubmitting ? "Submitting…" : "Submit referral"}
        </Button>
        <p className="text-[0.8125rem] text-steel">
          Brokers stay on the same audited file trail — not a separate marketplace login.{" "}
          <Link href="/login" className="font-medium text-green hover:text-green-hover">
            Client Login
          </Link>
        </p>
      </div>
    </form>
  );
}
