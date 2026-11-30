"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/client";

export function UpdatePasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw new Error(updateError.message);
      setInfo("Password updated. Redirecting to your portal…");
      router.push("/portal");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update password. Request a new reset link and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-[2rem] bg-white p-8 shadow-[0_16px_50px_rgba(0,0,0,0.07)] ring-1 ring-black/[0.04] sm:p-10"
    >
      <p className="text-[0.875rem] font-semibold text-green">New password</p>
      <h2 className="mt-2 text-[1.5rem] font-semibold tracking-[-0.02em] text-ink">
        Update portal password
      </h2>
      <p className="body-md mt-3">
        You must arrive here from a valid reset link so your session is established. Then choose a
        password for Client Login.
      </p>
      <div className="mt-6 space-y-4">
        <label className="block">
          <span className="text-[0.875rem] font-medium text-ink">New password</span>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-2 w-full rounded-[var(--radius-control)] border border-line bg-paper px-4 py-3 text-[1.0625rem] text-ink outline-none ring-green focus:ring-2"
          />
        </label>
        <label className="block">
          <span className="text-[0.875rem] font-medium text-ink">Confirm password</span>
          <input
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="mt-2 w-full rounded-[var(--radius-control)] border border-line bg-paper px-4 py-3 text-[1.0625rem] text-ink outline-none ring-green focus:ring-2"
          />
        </label>
      </div>
      {error ? <p className="mt-4 text-[0.875rem] text-red-700">{error}</p> : null}
      {info ? <p className="mt-4 text-[0.875rem] text-green">{info}</p> : null}
      <div className="mt-8 flex flex-wrap gap-3">
        <Button type="submit" shine disabled={submitting}>
          {submitting ? "Saving…" : "Save password"}
        </Button>
        <Button href="/forgot-password" variant="secondary">
          Request new link
        </Button>
      </div>
      <p className="mt-6 text-[0.8125rem] text-steel">
        Or return to <Link href="/login">Client login</Link>.
      </p>
    </form>
  );
}
