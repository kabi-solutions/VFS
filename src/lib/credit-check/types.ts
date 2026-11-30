/** Credit check domain types — diligence tooling, not underwriting policy cutoffs. */

export type CreditCheckStatus =
  | "requested"
  | "awaiting_authorization"
  | "in_progress"
  | "completed"
  | "failed"
  | "cancelled";

export type CreditCheckPath = "provider_run" | "borrower_initiated";

export type CreditCheckFeeStatus = "due" | "paid" | "waived";

export type CreditScoreSummary = {
  /** Vendor band / score when returned — never treated as a marketing cutoff. */
  score: number | null;
  score_model: string | null;
  pulled_at: string | null;
  bureau: string | null;
  notes: string | null;
  /** Optional multi-score extraction (FICO / Vantage / bureau variants). */
  scores?: Array<{
    score: number;
    score_model: string | null;
    bureau: string | null;
  }>;
};

export type CreditCheckDocumentPayload = {
  file_name: string;
  mime_type: string;
  /** Base64 payload from provider (mock / HTTP stub). */
  content_base64: string;
};

export type CreditCheck = {
  id: string;
  application_id: string;
  status: CreditCheckStatus;
  initiation_path: CreditCheckPath;
  provider: string;
  provider_reference: string | null;
  provider_fee_cents: number;
  vault_fee_cents: number;
  total_fee_cents: number;
  fee_status: CreditCheckFeeStatus;
  score_summary: CreditScoreSummary | null;
  document_id: string | null;
  requested_by: string | null;
  authorized_by: string | null;
  authorized_at: string | null;
  completed_at: string | null;
  /** completed_at + 10 days; reusable until this timestamp. */
  expires_at: string | null;
  attestation_accepted_at: string | null;
  attestation_user_id: string | null;
  attestation_version: string | null;
  attestation_text_hash: string | null;
  /** Prior completed check reused onto this file (same borrower, within validity). */
  source_credit_check_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type CreditCheckProviderResult = {
  provider_reference: string;
  score_summary: CreditScoreSummary;
  documents: CreditCheckDocumentPayload[];
};

export type CreditCheckProviderRequest = {
  applicationId: string;
  referenceCode: string;
  borrowerName: string;
  borrowerEmail: string | null;
  path: CreditCheckPath;
  notes?: string | null;
};

export interface CreditCheckProvider {
  readonly name: string;
  /** Provider-run path: Vault/ops initiates; vendor pulls and returns score + docs. */
  runProviderCheck(input: CreditCheckProviderRequest): Promise<CreditCheckProviderResult>;
  /**
   * Borrower-initiated path: after borrower authorizes (and optionally uploads a
   * retrieval token / confirmation), we fetch score + docs from the vendor.
   */
  retrieveBorrowerCheck(input: CreditCheckProviderRequest): Promise<CreditCheckProviderResult>;
}
