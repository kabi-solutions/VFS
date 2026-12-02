import type {
  CreditCheck,
  CreditCheckFeeStatus,
  CreditCheckPath,
} from "@/lib/credit-check/types";
import {
  assignEscrow as mockAssignEscrow,
  assignLender as mockAssignLender,
  assignProcessor as mockAssignProcessor,
  authorizeAndStartCreditCheck as mockAuthorizeCredit,
  cancelCreditCheck as mockCancelCredit,
  clearToClose as mockClearToClose,
  completeProviderCreditCheck as mockCompleteProviderCredit,
  denyApplication as mockDeny,
  generateLoi as mockGenerateLoi,
  issueConditions as mockIssueConditions,
  listCreditChecks as mockListCreditChecks,
  markClosingPrep as mockClosingPrep,
  markDocumentStatus as mockMarkDoc,
  markFunded as mockFunded,
  markSigningFunding as mockSigning,
  findReusableCreditCheck as mockFindReusableCredit,
  requestCreditCheck as mockRequestCredit,
  requestInfo as mockRequestInfo,
  resolveInfoRequest as mockResolveInfo,
  reuseValidCreditCheck as mockReuseCredit,
  seedDraws as mockSeedDraws,
  setCreditCheckFeeStatus as mockSetCreditFee,
  startInitialReview as mockStartReview,
  submitPackageToLender as mockSubmitPackage,
  transitionStatus as mockTransition,
  updateCondition as mockUpdateCondition,
  updateDraw as mockUpdateDraw,
} from "@/lib/mock/actions";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type {
  ApplicationStatus,
  ConditionStatus,
  DocumentStatus,
  DrawStatus,
  LoanApplication,
} from "@/lib/types/database";

async function postAction(appId: string, body: Record<string, unknown>) {
  const res = await fetch(`/api/portal/applications/${appId}/actions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Action failed");
  return json;
}

export async function transitionStatus(appId: string, toStatus: ApplicationStatus, note?: string) {
  if (!isSupabaseConfigured()) return mockTransition(appId, toStatus, note);
  const { application } = await postAction(appId, { action: "transition", toStatus, note });
  return application as LoanApplication;
}

export async function denyApplication(appId: string, note?: string) {
  if (!isSupabaseConfigured()) return mockDeny(appId, note);
  return transitionStatus(appId, "denied", note ?? "Application denied.");
}

export async function startInitialReview(appId: string) {
  if (!isSupabaseConfigured()) return mockStartReview(appId);
  return transitionStatus(appId, "initial_review", "Vault opened initial review.");
}

export async function generateLoi(appId: string) {
  if (!isSupabaseConfigured()) return mockGenerateLoi(appId);
  return postAction(appId, { action: "generate_loi" });
}

export async function assignProcessor(appId: string, processorUserId: string) {
  if (!isSupabaseConfigured()) return mockAssignProcessor(appId, processorUserId);
  const { application } = await postAction(appId, { action: "assign_processor", processorUserId });
  return application as LoanApplication;
}

export async function assignLender(appId: string, lenderUserId: string) {
  if (!isSupabaseConfigured()) return mockAssignLender(appId, lenderUserId);
  const { application } = await postAction(appId, { action: "assign_lender", lenderUserId });
  return application as LoanApplication;
}

export async function assignEscrow(appId: string, escrowUserId: string) {
  if (!isSupabaseConfigured()) return mockAssignEscrow(appId, escrowUserId);
  const { application } = await postAction(appId, { action: "assign_escrow", escrowUserId });
  return application as LoanApplication;
}

export async function requestInfo(appId: string, note: string) {
  if (!isSupabaseConfigured()) return mockRequestInfo(appId, note);
  const { application } = await postAction(appId, { action: "request_info", note });
  return application as LoanApplication;
}

export async function resolveInfoRequest(appId: string) {
  if (!isSupabaseConfigured()) return mockResolveInfo(appId);
  const { application } = await postAction(appId, { action: "resolve_info" });
  return application as LoanApplication;
}

export async function submitPackageToLender(appId: string) {
  if (!isSupabaseConfigured()) return mockSubmitPackage(appId);
  return transitionStatus(appId, "underwriting", "Package submitted to lender for underwriting.");
}

export async function issueConditions(appId: string, descriptions: string[]) {
  if (!isSupabaseConfigured()) return mockIssueConditions(appId, descriptions);
  return postAction(appId, { action: "issue_conditions", descriptions });
}

export async function clearToClose(appId: string) {
  if (!isSupabaseConfigured()) return mockClearToClose(appId);
  return transitionStatus(appId, "clear_to_close", "Lender cleared file to close.");
}

export async function markClosingPrep(appId: string) {
  if (!isSupabaseConfigured()) return mockClosingPrep(appId);
  return transitionStatus(appId, "closing_prep", "Moved to closing preparation.");
}

export async function markSigningFunding(appId: string) {
  if (!isSupabaseConfigured()) return mockSigning(appId);
  return transitionStatus(appId, "signing_funding", "Signing and funding in progress.");
}

export async function markFunded(appId: string) {
  if (!isSupabaseConfigured()) return mockFunded(appId);
  return transitionStatus(appId, "funded", "File funded.");
}

export async function markDocumentStatus(docId: string, status: DocumentStatus, appId: string) {
  if (!isSupabaseConfigured()) return mockMarkDoc(docId, status);
  const { document } = await postAction(appId, { action: "mark_document", docId, status });
  return document;
}

export async function updateCondition(appId: string, conditionId: string, status: ConditionStatus) {
  if (!isSupabaseConfigured()) return mockUpdateCondition(appId, conditionId, status);
  return postAction(appId, { action: "update_condition", conditionId, status });
}

export async function seedDraws(appId: string) {
  if (!isSupabaseConfigured()) return mockSeedDraws(appId);
  const { draws } = await postAction(appId, { action: "seed_draws" });
  return draws;
}

export async function updateDraw(appId: string, drawId: string, status: DrawStatus, note?: string) {
  if (!isSupabaseConfigured()) return mockUpdateDraw(appId, drawId, status, note);
  const { draw } = await postAction(appId, { action: "update_draw", drawId, status, note });
  return draw;
}

async function postCreditCheck(appId: string, body: Record<string, unknown>) {
  const res = await fetch(`/api/portal/applications/${appId}/credit-checks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Credit check action failed");
  return json;
}

export async function listCreditChecks(appId: string): Promise<{
  credit_checks: CreditCheck[];
  reusable_check: CreditCheck | null;
}> {
  if (!isSupabaseConfigured()) {
    const credit_checks = mockListCreditChecks(appId);
    const { getApplicationById } = await import("@/lib/mock/applications");
    const app = getApplicationById(appId);
    const reusable_check = app ? mockFindReusableCredit(app.borrower_id, appId) : null;
    return { credit_checks, reusable_check };
  }
  const res = await fetch(`/api/portal/applications/${appId}/credit-checks`, { cache: "no-store" });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Failed to load credit checks");
  return {
    credit_checks: (json.credit_checks ?? []) as CreditCheck[],
    reusable_check: (json.reusable_check ?? null) as CreditCheck | null,
  };
}

export async function requestCreditCheck(
  appId: string,
  path: CreditCheckPath,
  notes?: string,
): Promise<CreditCheck> {
  if (!isSupabaseConfigured()) return mockRequestCredit(appId, path, notes);
  const { credit_check } = await postCreditCheck(appId, { action: "request", path, notes });
  return credit_check as CreditCheck;
}

export async function reuseValidCreditCheck(
  appId: string,
  sourceCreditCheckId?: string,
): Promise<CreditCheck> {
  if (!isSupabaseConfigured()) return mockReuseCredit(appId, sourceCreditCheckId);
  const { credit_check } = await postCreditCheck(appId, {
    action: "reuse_valid_check",
    sourceCreditCheckId,
  });
  return credit_check as CreditCheck;
}

export async function completeProviderCreditCheck(
  appId: string,
  creditCheckId: string,
): Promise<CreditCheck> {
  if (!isSupabaseConfigured()) return mockCompleteProviderCredit(appId, creditCheckId);
  const { credit_check } = await postCreditCheck(appId, {
    action: "complete_provider_run",
    creditCheckId,
  });
  return credit_check as CreditCheck;
}

export async function authorizeAndStartCreditCheck(
  appId: string,
  creditCheckId: string,
  notes?: string,
  attestationAccepted?: boolean,
): Promise<CreditCheck> {
  if (!isSupabaseConfigured()) {
    return mockAuthorizeCredit(appId, creditCheckId, notes, attestationAccepted);
  }
  const { credit_check } = await postCreditCheck(appId, {
    action: "authorize_and_start",
    creditCheckId,
    notes,
    attestationAccepted: !!attestationAccepted,
  });
  return credit_check as CreditCheck;
}

export async function setCreditCheckFeeStatus(
  appId: string,
  creditCheckId: string,
  feeStatus: CreditCheckFeeStatus,
): Promise<CreditCheck> {
  if (!isSupabaseConfigured()) return mockSetCreditFee(appId, creditCheckId, feeStatus);
  const { credit_check } = await postCreditCheck(appId, {
    action: "set_fee_status",
    creditCheckId,
    feeStatus,
  });
  return credit_check as CreditCheck;
}

export async function cancelCreditCheck(appId: string, creditCheckId: string): Promise<CreditCheck> {
  if (!isSupabaseConfigured()) return mockCancelCredit(appId, creditCheckId);
  const { credit_check } = await postCreditCheck(appId, { action: "cancel", creditCheckId });
  return credit_check as CreditCheck;
}
