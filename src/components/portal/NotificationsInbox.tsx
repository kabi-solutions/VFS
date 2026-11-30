"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { PortalPageHeader, PortalPanel } from "@/components/portal/PortalUi";
import { roleLabels } from "@/lib/portal/nav";
import { usesSupabaseData } from "@/lib/data/source";
import type { UserRole } from "@/lib/types/database";

type PortalNotification = {
  id: string;
  title: string;
  body: string;
  href: string | null;
  kind: string;
  read_at: string | null;
  created_at: string;
};

const mockByRole: Record<UserRole, PortalNotification[]> = {
  borrower: [
    {
      id: "mock-1",
      title: "Welcome to Vector by Vault",
      body: "Demo mode — live notifications appear here after Apply and info requests when Supabase is connected.",
      href: "/portal/borrower/applications",
      kind: "welcome",
      read_at: null,
      created_at: new Date().toISOString(),
    },
  ],
  vault: [
    {
      id: "mock-v1",
      title: "Pipeline ready",
      body: "Demo mode — new applications notify vault staff in production.",
      href: "/portal/vault/pipeline",
      kind: "system",
      read_at: null,
      created_at: new Date().toISOString(),
    },
  ],
  processor: [
    {
      id: "mock-p1",
      title: "Workqueue",
      body: "Demo mode — assigned-file alerts will land here when live.",
      href: "/portal/processor/pipeline",
      kind: "system",
      read_at: null,
      created_at: new Date().toISOString(),
    },
  ],
  lender: [
    {
      id: "mock-l1",
      title: "Lender desk",
      body: "Demo mode — underwriting alerts appear here when wired to your org.",
      href: "/portal/lender/pipeline",
      kind: "system",
      read_at: null,
      created_at: new Date().toISOString(),
    },
  ],
  escrow: [
    {
      id: "mock-e1",
      title: "Escrow",
      body: "Demo mode — closing-prep alerts appear here when wired to your org.",
      href: "/portal/escrow/pipeline",
      kind: "system",
      read_at: null,
      created_at: new Date().toISOString(),
    },
  ],
};

function formatWhen(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function NotificationsInbox({ role }: { role: UserRole }) {
  const [items, setItems] = useState<PortalNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const live = usesSupabaseData();

  const load = useCallback(async () => {
    setError(null);
    if (!live) {
      setItems(mockByRole[role]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/portal/notifications", { cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Failed to load notifications");
      setItems((body.notifications as PortalNotification[]) ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load notifications");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [live, role]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markRead(id: string) {
    if (!live) {
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n)),
      );
      return;
    }
    const res = await fetch("/api/portal/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n)),
      );
    }
  }

  async function markAllRead() {
    if (!live) {
      const now = new Date().toISOString();
      setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? now })));
      return;
    }
    const res = await fetch("/api/portal/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    if (res.ok) {
      const now = new Date().toISOString();
      setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? now })));
    }
  }

  const unread = items.filter((n) => !n.read_at).length;

  return (
    <div>
      <PortalPageHeader
        eyebrow={roleLabels[role]}
        title="Notifications"
        description="File alerts for new applications, information requests, conditions, draws, and status changes."
        actions={
          unread > 0 ? (
            <Button type="button" variant="secondary" onClick={() => void markAllRead()}>
              Mark all read
            </Button>
          ) : null
        }
      />
      <PortalPanel className="mt-8 px-6 py-8 sm:px-8">
        {loading ? (
          <p className="text-[0.9375rem] text-steel">Loading notifications…</p>
        ) : error ? (
          <p className="text-[0.9375rem] text-red-700">{error}</p>
        ) : items.length === 0 ? (
          <p className="text-[0.9375rem] leading-relaxed text-steel">
            No notifications yet. New applications and information requests will appear here.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {items.map((n) => (
              <li
                key={n.id}
                className={`flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6 ${
                  n.read_at ? "opacity-80" : ""
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {!n.read_at ? (
                      <span className="inline-block h-2 w-2 rounded-full bg-green" aria-hidden />
                    ) : null}
                    <p className="text-[1.0625rem] font-semibold tracking-[-0.02em] text-ink">
                      {n.title}
                    </p>
                  </div>
                  <p className="mt-1 text-[0.9375rem] leading-relaxed text-charcoal">{n.body}</p>
                  <p className="mt-2 text-[0.8125rem] text-steel">{formatWhen(n.created_at)}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-3">
                  {n.href ? (
                    <Link
                      href={n.href}
                      className="text-[0.875rem] font-medium text-green hover:text-green-hover"
                      onClick={() => void markRead(n.id)}
                    >
                      Open
                    </Link>
                  ) : null}
                  {!n.read_at ? (
                    <button
                      type="button"
                      className="text-[0.875rem] font-medium text-steel hover:text-charcoal"
                      onClick={() => void markRead(n.id)}
                    >
                      Mark read
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </PortalPanel>
    </div>
  );
}
