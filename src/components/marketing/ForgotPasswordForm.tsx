"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { marketingFormCardClass } from "@/components/marketing/formStyles";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not request reset");
      setInfo(
        body.message ||
          "If an account exists for that email, a password reset link has been sent.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not request reset");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className={marketingFormCardClass}>
      <p className="text-[0.875rem] font-semibold text-green">Password reset</p>
      <h2 className="mt-1.5 text-[1.375rem] font-semibold tracking-[-0.02em] text-ink">
        Request a reset link
      </h2>
      <p className="body-md mt-2">
        Use the same email you used on Apply. After you open the link, you can choose a new portal
        password.
      </p>
      <label className="mt-5 block">
        <span className="text-[0.875rem] font-medium text-ink">Email</span>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1.5 w-full rounded-[var(--radius-control)] border border-line bg-paper px-4 py-2.5 text-[1.0625rem] text-ink outline-none ring-green focus:ring-2"
        />
      </label>
      {error ? <p className="mt-3 text-[0.875rem] text-red-700">{error}</p> : null}
      {info ? <p className="mt-3 text-[0.875rem] text-green">{info}</p> : null}
      <div className="mt-5 flex flex-wrap gap-3">
        <Button type="submit" shine disabled={submitting}>
          {submitting ? "Sending…" : "Send reset link"}
        </Button>
        <Button href="/login" variant="secondary">
          Back to login
        </Button>
      </div>
      <p className="mt-4 text-[0.8125rem] text-steel">
        Still stuck? <Link href="/contact">Contact Vault</Link>.
      </p>
    </form>
  );
}
