/** Vault → external lender website handoff (no lender Vault login required). */

export type LenderFieldSource =
  | "reference_code"
  | "loan_type"
  | "loan_amount"
  | "purchase_price"
  | "estimated_arv"
  | "rehab_budget"
  | "property_address"
  | "property_city"
  | "property_state"
  | "property_postal"
  | "borrower_full_name"
  | "borrower_email"
  | "borrower_phone"
  | "borrower_credit_score"
  | "entity_name"
  | "experience_notes"
  | "package_notes";

export type LenderFieldMapEntry = {
  /** Logical Vault source field */
  source: LenderFieldSource;
  /** Human label on the lender form (or export column) */
  label: string;
  /**
   * Optional CSS selector / input name for browser-fill instructions.
   * Placeholders until the client provides live lender portal URLs.
   */
  selector?: string;
  /** Input name attribute when known */
  inputName?: string;
};

export type LenderPortalConfig = {
  orgId: string;
  orgName: string;
  /** External lender application URL — null until client provides the link */
  portalUrl: string | null;
  /** Best-effort field map for export + optional browser fill */
  fieldMap: LenderFieldMapEntry[];
  notes?: string;
};

export type LenderHandoffPayload = {
  generatedAt: string;
  applicationId: string;
  referenceCode: string;
  lenderOrgId: string | null;
  lenderOrgName: string | null;
  portalUrl: string | null;
  fields: Array<{
    source: LenderFieldSource;
    label: string;
    value: string;
    selector?: string;
    inputName?: string;
  }>;
  browserFillInstructions: string[];
};

export type LenderHandoffExport = {
  payload: LenderHandoffPayload;
  json: string;
  csv: string;
  clipboardText: string;
};
