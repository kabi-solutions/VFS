"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { PortalPageHeader, PortalPanel } from "@/components/portal/PortalUi";
import { upsertLenderPortalConfig } from "@/lib/lender-handoff";
import { usesSupabaseData } from "@/lib/data/source";
import { organizations as mockOrganizations } from "@/lib/mock/data";
import type { Organization } from "@/lib/types/database";

export default function VaultOrganizationsPage() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [draftUrls, setDraftUrls] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!usesSupabaseData()) {
      setOrganizations(mockOrganizations);
      setDraftUrls(
        Object.fromEntries(
          mockOrganizations.map((o) => [o.id, o.lender_portal_url ?? ""]),
        ),
      );
      return;
    }
    fetch("/api/portal/organizations")
      .then((r) => r.json())
      .then((body) => {
        const orgs = (body.organizations ?? []) as Organization[];
        setOrganizations(orgs);
        setDraftUrls(
          Object.fromEntries(orgs.map((o) => [o.id, o.lender_portal_url ?? ""])),
        );
      })
      .catch(() => setOrganizations([]));
  }, []);

  async function savePortalUrl(org: Organization) {
    const trimmed = (draftUrls[org.id] ?? "").trim();
    upsertLenderPortalConfig(org.id, {
      portalUrl: trimmed || null,
      orgName: org.name,
    });

    if (usesSupabaseData()) {
      const res = await fetch(`/api/portal/organizations/${org.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lender_portal_url: trimmed || null }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setMessage(body.error || "Failed to save portal URL.");
        return;
      }
      const body = await res.json();
      if (body.organization) {
        setOrganizations((prev) =>
          prev.map((o) => (o.id === org.id ? body.organization : o)),
        );
      }
    } else {
      org.lender_portal_url = trimmed || null;
      setOrganizations((prev) => [...prev]);
    }
    setMessage(`Saved portal URL stub for ${org.name}.`);
  }

  return (
    <div>
      <PortalPageHeader
        eyebrow="Vault ops"
        title="Organizations"
        description="Processors, lenders, escrow firms, and pending capital partners. Lender portal URLs power external handoff (no Vault login for lender intake)."
      />
      {message ? (
        <p className="mt-4 text-[0.875rem] font-medium text-green" role="status">
          {message}
        </p>
      ) : null}
      <PortalPanel className="mt-8 overflow-hidden">
        <ul className="divide-y divide-line">
          {organizations.map((org) => (
            <li key={org.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-[1rem] font-semibold text-ink">{org.name}</p>
                <p className="mt-1 text-[0.8125rem] text-steel">
                  {org.org_type.replaceAll("_", " ")} · {org.contact_email ?? "No email on file"}
                </p>
                {org.org_type === "lender" ? (
                  <div className="mt-3 max-w-xl">
                    <label
                      htmlFor={`portal-url-${org.id}`}
                      className="block text-[0.75rem] font-semibold uppercase tracking-[0.05em] text-steel"
                    >
                      Lender portal URL
                    </label>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      <input
                        id={`portal-url-${org.id}`}
                        className="min-w-[16rem] flex-1 rounded-[var(--radius-control)] border border-line bg-paper px-3 py-2 text-[0.875rem]"
                        value={draftUrls[org.id] ?? ""}
                        onChange={(e) =>
                          setDraftUrls((prev) => ({ ...prev, [org.id]: e.target.value }))
                        }
                        placeholder="Paste intake URL when client provides it"
                      />
                      <Button type="button" variant="secondary" onClick={() => savePortalUrl(org)}>
                        Save
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
              <span className="rounded-full bg-green-soft px-2.5 py-1 text-[0.75rem] font-semibold text-green">
                {org.status.replaceAll("_", " ")}
              </span>
            </li>
          ))}
        </ul>
      </PortalPanel>
    </div>
  );
}
