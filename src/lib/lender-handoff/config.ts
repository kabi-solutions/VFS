import type { LenderPortalConfig } from "@/lib/lender-handoff/types";

/**
 * Mock / placeholder lender portal mappings.
 * Replace portalUrl + selectors when the client supplies live lender intake links.
 * Org ids match seed mock organizations in `src/lib/mock/data.ts`.
 */
export const DEFAULT_LENDER_FIELD_MAP: LenderPortalConfig["fieldMap"] = [
  { source: "reference_code", label: "Vault reference", selector: "#loan-ref", inputName: "external_ref" },
  { source: "borrower_full_name", label: "Borrower name", selector: "#borrower-name", inputName: "borrower_name" },
  { source: "borrower_email", label: "Borrower email", selector: "#borrower-email", inputName: "email" },
  { source: "borrower_phone", label: "Borrower phone", selector: "#borrower-phone", inputName: "phone" },
  { source: "borrower_credit_score", label: "Estimated credit", selector: "#credit-score", inputName: "credit_score" },
  { source: "property_address", label: "Property address", selector: "#property-address", inputName: "address" },
  { source: "property_city", label: "City", selector: "#property-city", inputName: "city" },
  { source: "property_state", label: "State", selector: "#property-state", inputName: "state" },
  { source: "property_postal", label: "ZIP", selector: "#property-zip", inputName: "zip" },
  { source: "loan_type", label: "Loan / product type", selector: "#loan-type", inputName: "loan_type" },
  { source: "loan_amount", label: "Requested loan amount", selector: "#loan-amount", inputName: "loan_amount" },
  { source: "purchase_price", label: "Purchase price", selector: "#purchase-price", inputName: "purchase_price" },
  { source: "estimated_arv", label: "Estimated ARV", selector: "#arv", inputName: "arv" },
  { source: "rehab_budget", label: "Rehab / budget", selector: "#rehab-budget", inputName: "rehab_budget" },
  { source: "entity_name", label: "Entity / vesting name", selector: "#entity-name", inputName: "entity_name" },
  { source: "experience_notes", label: "Experience notes", selector: "#experience", inputName: "experience" },
  { source: "package_notes", label: "File notes", selector: "#notes", inputName: "notes" },
];

/** In-memory overrides for portal URL / field map (admin stub + mock mode). */
const runtimeOverrides = new Map<string, Partial<LenderPortalConfig>>();

export const MOCK_LENDER_PORTAL_CONFIGS: LenderPortalConfig[] = [
  {
    orgId: "org-lender-summit",
    orgName: "Summit Private Credit",
    portalUrl: null,
    fieldMap: DEFAULT_LENDER_FIELD_MAP,
    notes: "Placeholder — paste Summit’s online intake URL when provided.",
  },
  {
    orgId: "org-lender-harbor",
    orgName: "Harbor Capital Partners",
    portalUrl: null,
    fieldMap: DEFAULT_LENDER_FIELD_MAP,
    notes: "Placeholder — paste Harbor’s online intake URL when provided.",
  },
];

export function getLenderPortalConfig(orgId: string | null | undefined): LenderPortalConfig | null {
  if (!orgId) return null;
  const base =
    MOCK_LENDER_PORTAL_CONFIGS.find((c) => c.orgId === orgId) ??
    ({
      orgId,
      orgName: orgId,
      portalUrl: null,
      fieldMap: DEFAULT_LENDER_FIELD_MAP,
      notes: "Generic lender map — attach a portal URL when available.",
    } satisfies LenderPortalConfig);
  const override = runtimeOverrides.get(orgId);
  if (!override) return base;
  return {
    ...base,
    ...override,
    fieldMap: override.fieldMap ?? base.fieldMap,
  };
}

export function listLenderPortalConfigs(): LenderPortalConfig[] {
  const ids = new Set([
    ...MOCK_LENDER_PORTAL_CONFIGS.map((c) => c.orgId),
    ...runtimeOverrides.keys(),
  ]);
  return [...ids]
    .map((id) => getLenderPortalConfig(id))
    .filter((c): c is LenderPortalConfig => Boolean(c));
}

/** Admin stub: persist portal URL / notes in-process (mock) or merge with DB later. */
export function upsertLenderPortalConfig(
  orgId: string,
  patch: Partial<Pick<LenderPortalConfig, "portalUrl" | "orgName" | "notes" | "fieldMap">>,
): LenderPortalConfig {
  const prev = runtimeOverrides.get(orgId) ?? {};
  runtimeOverrides.set(orgId, { ...prev, ...patch, orgId });
  return getLenderPortalConfig(orgId)!;
}
