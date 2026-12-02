import { displayName, type ApplicationPackage } from "@/lib/apply/package";
import { loanTypeLabels } from "@/lib/labels/status-labels";
import { getLenderPortalConfig } from "@/lib/lender-handoff/config";
import type {
  LenderFieldSource,
  LenderHandoffExport,
  LenderHandoffPayload,
  LenderPortalConfig,
} from "@/lib/lender-handoff/types";
import type { LoanApplication } from "@/lib/types/database";

function money(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "";
  return String(n);
}

function resolveSourceValue(
  source: LenderFieldSource,
  app: LoanApplication,
  pkg: ApplicationPackage | null,
): string {
  switch (source) {
    case "reference_code":
      return app.reference_code;
    case "loan_type":
      return loanTypeLabels[app.loan_type] ?? app.loan_type;
    case "loan_amount":
      return money(app.loan_amount);
    case "purchase_price":
      return money(app.purchase_price);
    case "estimated_arv":
      return money(app.estimated_arv);
    case "rehab_budget":
      return pkg?.loan_request.budget_amount?.trim() || "";
    case "property_address":
      return app.property_address;
    case "property_city":
      return app.property_city;
    case "property_state":
      return app.property_state;
    case "property_postal":
      return app.property_postal;
    case "borrower_full_name":
      return pkg ? displayName(pkg.borrower) : "";
    case "borrower_email":
      return pkg?.borrower.email?.trim() || "";
    case "borrower_phone":
      return pkg?.borrower.cell_phone?.trim() || "";
    case "borrower_credit_score":
      return pkg?.borrower.estimated_credit_score?.trim() || "";
    case "entity_name":
      return pkg?.vesting.entity_name?.trim() || "";
    case "experience_notes": {
      const notes = pkg?.notes ?? "";
      const match = notes
        .split("\n")
        .filter((line) => /screener experience|projects completed|fix-and-flip/i.test(line));
      return match.join(" · ") || notes.slice(0, 280);
    }
    case "package_notes":
      return pkg?.notes?.trim() || "";
    default:
      return "";
  }
}

/**
 * Best-effort “read” of a lender application page structure:
 * uses the configurable field map (selectors / names) — does not scrape live URLs.
 */
export function describeLenderPageStructure(config: LenderPortalConfig): {
  portalUrl: string | null;
  fields: Array<{ label: string; selector?: string; inputName?: string; source: string }>;
  ready: boolean;
  message: string;
} {
  const ready = Boolean(config.portalUrl);
  return {
    portalUrl: config.portalUrl,
    fields: config.fieldMap.map((f) => ({
      label: f.label,
      selector: f.selector,
      inputName: f.inputName,
      source: f.source,
    })),
    ready,
    message: ready
      ? "Portal URL on file. Export loan details, then open the lender site and use fill instructions."
      : "No lender portal URL yet — mappings are stubs. Paste the client link on Organizations or update lender-handoff config.",
  };
}

export function buildLenderHandoffPayload(
  app: LoanApplication,
  opts?: { orgId?: string | null; orgName?: string | null },
): LenderHandoffPayload {
  const orgId = opts?.orgId ?? app.lender_org_id;
  const config = getLenderPortalConfig(orgId);
  const orgName = opts?.orgName ?? config?.orgName ?? null;
  const fieldMap = config?.fieldMap ?? [];
  const pkg = app.package;

  const fields = fieldMap.map((entry) => ({
    source: entry.source,
    label: entry.label,
    value: resolveSourceValue(entry.source, app, pkg),
    selector: entry.selector,
    inputName: entry.inputName,
  }));

  const browserFillInstructions: string[] = [];
  if (!config?.portalUrl) {
    browserFillInstructions.push(
      "Portal URL pending — attach the lender’s intake link before browser fill.",
    );
  } else {
    browserFillInstructions.push(`Open ${config.portalUrl} in a browser.`);
    browserFillInstructions.push("Copy values from the export payload into matching fields:");
    for (const f of fields) {
      if (!f.value) continue;
      const target = f.selector || f.inputName || f.label;
      browserFillInstructions.push(`  · ${f.label} → ${target}: ${f.value}`);
    }
    browserFillInstructions.push(
      "Do not auto-submit. Review every field on the lender site before submission.",
    );
  }

  return {
    generatedAt: new Date().toISOString(),
    applicationId: app.id,
    referenceCode: app.reference_code,
    lenderOrgId: orgId,
    lenderOrgName: orgName,
    portalUrl: config?.portalUrl ?? null,
    fields,
    browserFillInstructions,
  };
}

function toCsv(payload: LenderHandoffPayload): string {
  const header = ["label", "source", "value", "selector", "inputName"];
  const rows = payload.fields.map((f) =>
    [f.label, f.source, f.value, f.selector ?? "", f.inputName ?? ""]
      .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

function toClipboard(payload: LenderHandoffPayload): string {
  const lines = [
    `Vault handoff · ${payload.referenceCode}`,
    payload.lenderOrgName ? `Lender: ${payload.lenderOrgName}` : null,
    payload.portalUrl ? `Portal: ${payload.portalUrl}` : "Portal: (URL pending)",
    "",
    ...payload.fields
      .filter((f) => f.value)
      .map((f) => `${f.label}: ${f.value}`),
    "",
    "Fill notes:",
    ...payload.browserFillInstructions,
  ].filter((line): line is string => line != null);
  return lines.join("\n");
}

export function buildLenderHandoffExport(
  app: LoanApplication,
  opts?: { orgId?: string | null; orgName?: string | null },
): LenderHandoffExport {
  const payload = buildLenderHandoffPayload(app, opts);
  return {
    payload,
    json: JSON.stringify(payload, null, 2),
    csv: toCsv(payload),
    clipboardText: toClipboard(payload),
  };
}
