"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  buildLenderHandoffExport,
  describeLenderPageStructure,
  getLenderPortalConfig,
  upsertLenderPortalConfig,
} from "@/lib/lender-handoff";
import type { LoanApplication, Organization } from "@/lib/types/database";

type Props = {
  app: LoanApplication;
  orgs: Organization[];
};

export function LenderHandoffPanel({ app, orgs }: Props) {
  const lenderOrgs = useMemo(
    () => orgs.filter((o) => o.org_type === "lender"),
    [orgs],
  );
  const [orgId, setOrgId] = useState(
    () => app.lender_org_id || lenderOrgs[0]?.id || "",
  );
  const [portalUrlDraft, setPortalUrlDraft] = useState(() => {
    const id = app.lender_org_id || lenderOrgs[0]?.id || "";
    const fromOrg = lenderOrgs.find((o) => o.id === id)?.lender_portal_url;
    const cfg = getLenderPortalConfig(id);
    return fromOrg ?? cfg?.portalUrl ?? "";
  });
  const [status, setStatus] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [configTick, setConfigTick] = useState(0);

  const selectedOrg = lenderOrgs.find((o) => o.id === orgId) ?? null;

  useEffect(() => {
    for (const org of lenderOrgs) {
      if (org.lender_portal_url) {
        upsertLenderPortalConfig(org.id, {
          portalUrl: org.lender_portal_url,
          orgName: org.name,
        });
      }
    }
    setConfigTick((n) => n + 1);
  }, [lenderOrgs]);

  const config = useMemo(() => {
    void configTick;
    return getLenderPortalConfig(orgId || null);
  }, [orgId, configTick]);
  const structure = config
    ? describeLenderPageStructure(config)
    : null;

  function refreshExport() {
    if (!orgId) {
      setStatus("Select a lender organization first.");
      return null;
    }
    return buildLenderHandoffExport(app, {
      orgId,
      orgName: selectedOrg?.name ?? config?.orgName ?? null,
    });
  }

  async function copyPayload() {
    const exp = refreshExport();
    if (!exp) return;
    try {
      await navigator.clipboard.writeText(exp.clipboardText);
      setStatus("Copied handoff summary to clipboard.");
      setPreview(exp.clipboardText);
    } catch {
      setStatus("Clipboard unavailable — preview shown below.");
      setPreview(exp.clipboardText);
    }
  }

  function download(kind: "json" | "csv") {
    const exp = refreshExport();
    if (!exp) return;
    const body = kind === "json" ? exp.json : exp.csv;
    const blob = new Blob([body], {
      type: kind === "json" ? "application/json" : "text/csv",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${app.reference_code}-lender-handoff.${kind}`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`Downloaded ${kind.toUpperCase()} export.`);
    setPreview(kind === "json" ? exp.json : exp.csv);
  }

  function savePortalUrl() {
    if (!orgId) {
      setStatus("Select a lender organization first.");
      return;
    }
    const trimmed = portalUrlDraft.trim();
    upsertLenderPortalConfig(orgId, {
      portalUrl: trimmed || null,
      orgName: selectedOrg?.name,
      notes: trimmed
        ? "Portal URL saved for handoff export."
        : "URL cleared; awaiting client link.",
    });
    setConfigTick((n) => n + 1);
    // Best-effort persist when API supports it (ignored if mock / 404).
    void fetch(`/api/portal/organizations/${orgId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lender_portal_url: trimmed || null,
      }),
    }).catch(() => undefined);
    setStatus(
      trimmed
        ? "Lender portal URL saved for handoff."
        : "Cleared portal URL stub.",
    );
  }

  function openPortal() {
    const url = getLenderPortalConfig(orgId)?.portalUrl;
    if (!url) {
      setStatus("No portal URL yet — paste the lender intake link below.");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
    setStatus("Opened lender portal. Use export / clipboard to prepopulate fields.");
  }

  return (
    <section className="mt-10 rounded-[var(--radius-panel)] bg-white p-5 shadow-[var(--shadow-card)] ring-1 ring-[var(--card-ring)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[1.125rem] font-semibold tracking-[-0.02em] text-ink">
            Submit to lender portal
          </h2>
          <p className="mt-2 max-w-[42rem] text-[0.9375rem] leading-relaxed text-steel">
            Lenders use their own online intake sites — no Vault login required for submission.
            Prepare a handoff export, attach the portal URL when the client provides it, then open
            their site with fill instructions.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1.5 text-[0.8125rem] font-semibold ${
            structure?.ready ? "bg-green-soft text-green" : "bg-paper text-charcoal"
          }`}
        >
          {structure?.ready ? "URL ready" : "URL pending"}
        </span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="handoff-lender-org" className="block text-[0.8125rem] font-medium text-charcoal">
            Lender organization
          </label>
          <select
            id="handoff-lender-org"
            className="mt-1.5 w-full rounded-[var(--radius-control)] border border-line bg-paper px-3 py-2 text-[0.875rem]"
            value={orgId}
            onChange={(e) => {
              const next = e.target.value;
              setOrgId(next);
              setPortalUrlDraft(getLenderPortalConfig(next)?.portalUrl ?? "");
            }}
          >
            <option value="">Select…</option>
            {lenderOrgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="handoff-portal-url" className="block text-[0.8125rem] font-medium text-charcoal">
            Lender portal URL (stub)
          </label>
          <input
            id="handoff-portal-url"
            className="mt-1.5 w-full rounded-[var(--radius-control)] border border-line bg-paper px-3 py-2 text-[0.875rem]"
            value={portalUrlDraft}
            onChange={(e) => setPortalUrlDraft(e.target.value)}
            placeholder="https://lender.example/apply (paste when ready)"
          />
        </div>
      </div>

      <p className="mt-3 text-[0.8125rem] leading-relaxed text-steel">
        {structure?.message ?? "Select a lender to load the field-map stub."}
        {config?.notes ? ` ${config.notes}` : ""}
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={savePortalUrl}>
          Save portal URL
        </Button>
        <Button type="button" shine onClick={openPortal}>
          Open lender portal
        </Button>
        <Button type="button" variant="secondary" onClick={copyPayload}>
          Copy handoff
        </Button>
        <Button type="button" variant="secondary" onClick={() => download("json")}>
          Download JSON
        </Button>
        <Button type="button" variant="secondary" onClick={() => download("csv")}>
          Download CSV
        </Button>
      </div>

      {status ? (
        <p className="mt-4 text-[0.875rem] font-medium text-green" role="status">
          {status}
        </p>
      ) : null}

      {structure && structure.fields.length > 0 ? (
        <details className="mt-5 rounded-xl bg-paper/80 px-4 py-3">
          <summary className="cursor-pointer text-[0.875rem] font-semibold text-ink">
            Field map ({structure.fields.length} fields)
          </summary>
          <ul className="mt-3 space-y-1.5 text-[0.8125rem] text-charcoal">
            {structure.fields.map((f) => (
              <li key={`${f.source}-${f.label}`}>
                {f.label}
                <span className="text-steel">
                  {" "}
                  · {f.source}
                  {f.selector ? ` · ${f.selector}` : ""}
                  {f.inputName ? ` · name=${f.inputName}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {preview ? (
        <pre className="mt-5 max-h-64 overflow-auto rounded-xl bg-ink/95 px-4 py-3 text-[0.75rem] leading-relaxed text-white/90">
          {preview}
        </pre>
      ) : null}
    </section>
  );
}
