import { createAdminClient } from "@/lib/supabase/admin";
import { hasServiceRole } from "@/lib/supabase/env";

export type NotifyInput = {
  userId: string;
  applicationId?: string | null;
  kind: string;
  title: string;
  body: string;
  href?: string | null;
  email?: string | null;
};

async function maybeSendEmail(to: string, subject: string, text: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return false;
  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "Vault Financial Services <onboarding@resend.dev>";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function maybeSlack(text: string): Promise<boolean> {
  const url = process.env.SLACK_WEBHOOK_URL?.trim();
  if (!url) return false;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function createNotification(input: NotifyInput): Promise<string | null> {
  if (!hasServiceRole()) return null;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("notifications")
      .insert({
        user_id: input.userId,
        application_id: input.applicationId ?? null,
        kind: input.kind,
        title: input.title,
        body: input.body,
        href: input.href ?? null,
      })
      .select("id")
      .single();
    if (error) {
      console.warn("[notify] insert failed", error.message);
      return null;
    }
    if (input.email) void maybeSendEmail(input.email, input.title, input.body);
    if (
      input.kind === "application_submitted" ||
      input.kind === "info_requested" ||
      input.kind === "broker_referral"
    ) {
      void maybeSlack(`${input.title}\n${input.body}`);
    }
    return data?.id ? String(data.id) : null;
  } catch (e) {
    console.warn("[notify] failed", e);
    return null;
  }
}

export async function notifyVaultStaff(
  input: Omit<NotifyInput, "userId"> & { excludeUserId?: string },
) {
  if (!hasServiceRole()) return;
  try {
    const admin = createAdminClient();
    const { data: vaultUsers } = await admin.from("users").select("id, email").eq("role", "vault");
    for (const row of vaultUsers ?? []) {
      const id = String((row as { id: string }).id);
      if (input.excludeUserId && id === input.excludeUserId) continue;
      await createNotification({
        ...input,
        userId: id,
        email: (row as { email?: string }).email ?? null,
      });
    }
  } catch (e) {
    console.warn("[notify] vault staff failed", e);
  }
}

export async function notifyBorrowerOnApplication(opts: {
  borrowerId: string;
  borrowerEmail?: string | null;
  applicationId: string;
  referenceCode: string;
}) {
  await createNotification({
    userId: opts.borrowerId,
    applicationId: opts.applicationId,
    kind: "application_submitted",
    title: `Application ${opts.referenceCode} submitted`,
    body: "Your file is on the record. Finish remaining package items in Vector by Vault and watch Notifications for diligence updates.",
    href: `/portal/borrower/applications/${opts.applicationId}`,
    email: opts.borrowerEmail,
  });
  await notifyVaultStaff({
    applicationId: opts.applicationId,
    kind: "application_submitted",
    title: `New application ${opts.referenceCode}`,
    body: "A new borrower application was submitted. Open the vault pipeline to begin initial review.",
    href: `/portal/vault/applications/${opts.applicationId}`,
  });
}

export async function notifyInfoRequested(opts: {
  borrowerId: string;
  borrowerEmail?: string | null;
  applicationId: string;
  referenceCode: string;
  note: string;
}) {
  const note = opts.note.trim() || "Additional information is needed on your file.";
  await createNotification({
    userId: opts.borrowerId,
    applicationId: opts.applicationId,
    kind: "info_requested",
    title: `Information requested — ${opts.referenceCode}`,
    body: note,
    href: `/portal/borrower/applications/${opts.applicationId}`,
    email: opts.borrowerEmail,
  });
  if (hasServiceRole()) {
    try {
      const admin = createAdminClient();
      const { data: vault } = await admin
        .from("users")
        .select("id")
        .eq("role", "vault")
        .limit(1)
        .maybeSingle();
      const senderId = vault?.id ? String(vault.id) : opts.borrowerId;
      await admin.from("messages").insert({
        application_id: opts.applicationId,
        sender_id: senderId,
        visibility: "borrower_visible",
        body: `Information requested: ${note}`,
      });
    } catch {
      /* non-blocking */
    }
  }
}

async function borrowerEmailFor(borrowerId: string): Promise<string | null> {
  if (!hasServiceRole()) return null;
  try {
    const admin = createAdminClient();
    const { data } = await admin.from("users").select("email").eq("id", borrowerId).maybeSingle();
    return data?.email ? String(data.email) : null;
  } catch {
    return null;
  }
}

export async function notifyLifecycleEvent(opts: {
  borrowerId: string;
  applicationId: string;
  referenceCode: string;
  kind: string;
  title: string;
  body: string;
  alsoNotifyVault?: boolean;
  vaultTitle?: string;
  vaultBody?: string;
}) {
  const email = await borrowerEmailFor(opts.borrowerId);
  await createNotification({
    userId: opts.borrowerId,
    applicationId: opts.applicationId,
    kind: opts.kind,
    title: opts.title,
    body: opts.body,
    href: `/portal/borrower/applications/${opts.applicationId}`,
    email,
  });
  if (opts.alsoNotifyVault) {
    await notifyVaultStaff({
      applicationId: opts.applicationId,
      kind: opts.kind,
      title: opts.vaultTitle ?? opts.title,
      body: opts.vaultBody ?? opts.body,
      href: `/portal/vault/applications/${opts.applicationId}`,
    });
  }
}

export async function notifyAssignee(opts: {
  userId: string;
  email?: string | null;
  applicationId: string;
  referenceCode: string;
  roleLabel: "processor" | "lender" | "escrow";
}) {
  const portal =
    opts.roleLabel === "processor"
      ? "processor"
      : opts.roleLabel === "lender"
        ? "lender"
        : "escrow";
  await createNotification({
    userId: opts.userId,
    applicationId: opts.applicationId,
    kind: `${opts.roleLabel}_assigned`,
    title: `Assigned as ${opts.roleLabel} — ${opts.referenceCode}`,
    body: `You were assigned as the ${opts.roleLabel} on file ${opts.referenceCode}. Open the file to continue.`,
    href: `/portal/${portal}/applications/${opts.applicationId}`,
    email: opts.email,
  });
}

export async function notifyBrokerReferral(opts: {
  firmName: string;
  contactName: string;
  email: string;
  referralId: string;
}) {
  await notifyVaultStaff({
    kind: "broker_referral",
    title: `Broker referral — ${opts.firmName}`,
    body: `${opts.contactName} (${opts.email}) submitted a broker referral.`,
    href: "/portal/vault/reporting",
  });
  void maybeSlack(
    `Broker referral from ${opts.firmName} — ${opts.contactName} <${opts.email}> (${opts.referralId})`,
  );
}
