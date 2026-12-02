import { buildAttestationRecord } from "@/lib/credit/attestation";
import { mergeScoreSummary, parseCreditReportBytes } from "@/lib/credit/parse-report";
import { creditCheckExpiresAtIso, isCreditCheckValid } from "@/lib/credit/validity";
import { feeSnapshot, getCreditCheckProvider } from "@/lib/credit-check";
import type {
  CreditCheck,
  CreditCheckFeeStatus,
  CreditCheckPath,
} from "@/lib/credit-check/types";
import type {
  ApplicationStatus,
  Condition,
  Document,
  DrawSchedule,
  DrawStatus,
  ConditionStatus,
  DocumentStatus,
  LoanApplication,
  UserRole,
} from "@/lib/types/database";
import {
  getApplicationById,
  hydrateMockApplicationsFromStorage,
  listAllApplications,
  persistMockState,
  type MockDocumentInput,
} from "@/lib/mock/applications";
import {
  conditions,
  creditChecks,
  documents,
  drawSchedules,
  getSession,
  loanApplications,
  organizations,
  statusEvents,
  users,
} from "@/lib/mock/data";

function nowIso() {
  return new Date().toISOString();
}

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function requireApp(appId: string): LoanApplication {
  hydrateMockApplicationsFromStorage();
  const app = loanApplications.find((a) => a.id === appId);
  if (!app) throw new Error(`Application not found: ${appId}`);
  return app;
}

function pushStatusEvent(
  app: LoanApplication,
  toStatus: ApplicationStatus,
  note?: string | null,
) {
  const session = getSession();
  const event = {
    id: uid("evt"),
    application_id: app.id,
    actor_id: session.user.id,
    from_status: app.status,
    to_status: toStatus,
    note: note?.trim() || null,
    created_at: nowIso(),
  };
  statusEvents.push(event);
  app.status = toStatus;
  app.updated_at = event.created_at;
  return event;
}

export function transitionStatus(appId: string, toStatus: ApplicationStatus, note?: string) {
  const app = requireApp(appId);
  if (toStatus === "denied") {
    app.denied_at = nowIso();
  }
  if (toStatus === "funded") {
    app.funded_at = nowIso();
  }
  if (toStatus !== "info_requested") {
    app.info_requested_from = null;
  }
  pushStatusEvent(app, toStatus, note);
  persistMockState();
  return app;
}

export function denyApplication(appId: string, note?: string) {
  const app = requireApp(appId);
  app.denied_at = nowIso();
  app.info_requested_from = null;
  pushStatusEvent(app, "denied", note ?? "Application denied.");
  persistMockState();
  return app;
}

export function startInitialReview(appId: string) {
  return transitionStatus(appId, "initial_review", "Vault opened initial review.");
}

export function generateLoi(appId: string) {
  const app = requireApp(appId);
  const session = getSession();
  const stamp = nowIso();
  pushStatusEvent(app, "loi_issued", "LOI generated and attached to file.");
  const doc: Document = {
    id: uid("doc"),
    application_id: app.id,
    doc_type: "loi",
    file_name: `LOI-${app.reference_code}.pdf`,
    storage_path: `mock/${app.id}/LOI-${app.reference_code}.pdf`,
    mime_type: "application/pdf",
    file_size_bytes: 175000,
    status: "received",
    uploaded_by: session.user.id,
    created_at: stamp,
    updated_at: stamp,
  };
  documents.push(doc);
  persistMockState();
  return { app, document: doc };
}

export function assignProcessor(appId: string, processorUserId: string) {
  const app = requireApp(appId);
  const processor = users.find((u) => u.id === processorUserId && u.role === "processor");
  if (!processor) throw new Error(`Processor user not found: ${processorUserId}`);
  app.assigned_processor_id = processor.id;
  app.processor_org_id = processor.organization_id;
  app.updated_at = nowIso();
  persistMockState();
  return app;
}

export function assignLender(appId: string, lenderUserId: string) {
  const app = requireApp(appId);
  const lender = users.find((u) => u.id === lenderUserId && u.role === "lender");
  if (!lender) throw new Error(`Lender user not found: ${lenderUserId}`);
  app.assigned_lender_id = lender.id;
  app.lender_org_id = lender.organization_id;
  app.updated_at = nowIso();
  persistMockState();
  return app;
}

export function assignEscrow(appId: string, escrowUserId: string) {
  const app = requireApp(appId);
  const escrow = users.find((u) => u.id === escrowUserId && u.role === "escrow");
  if (!escrow) throw new Error(`Escrow user not found: ${escrowUserId}`);
  app.assigned_escrow_id = escrow.id;
  app.escrow_org_id = escrow.organization_id;
  app.updated_at = nowIso();
  persistMockState();
  return app;
}

export function requestInfo(appId: string, note: string) {
  const app = requireApp(appId);
  app.info_requested_from = app.status;
  pushStatusEvent(app, "info_requested", note);
  persistMockState();
  return app;
}

export function resolveInfoRequest(appId: string) {
  const app = requireApp(appId);
  const resume = app.info_requested_from ?? "package_submission";
  app.info_requested_from = null;
  pushStatusEvent(app, resume, "Information request resolved; file resumed.");
  persistMockState();
  return app;
}

export function submitPackageToLender(appId: string) {
  return transitionStatus(appId, "underwriting", "Package submitted to lender for underwriting.");
}

export function issueConditions(appId: string, descriptions: string[]) {
  const app = requireApp(appId);
  const session = getSession();
  const stamp = nowIso();
  const created: Condition[] = descriptions
    .map((d) => d.trim())
    .filter(Boolean)
    .map((description) => ({
      id: uid("cond"),
      application_id: app.id,
      description,
      status: "open" as const,
      created_by: session.user.id,
      created_at: stamp,
      satisfied_at: null,
    }));
  for (const c of created) conditions.push(c);
  app.updated_at = stamp;
  if (app.status !== "underwriting" && app.status !== "clear_to_close") {
    pushStatusEvent(app, "underwriting", "Conditions issued; file remains in underwriting.");
  }
  persistMockState();
  return { app, conditions: created };
}

export function clearToClose(appId: string) {
  return transitionStatus(appId, "clear_to_close", "Lender cleared file to close.");
}

export function markClosingPrep(appId: string) {
  return transitionStatus(appId, "closing_prep", "Moved to closing preparation.");
}

export function markSigningFunding(appId: string) {
  return transitionStatus(appId, "signing_funding", "Signing and funding in progress.");
}

export function markFunded(appId: string) {
  const app = requireApp(appId);
  app.funded_at = nowIso();
  app.info_requested_from = null;
  pushStatusEvent(app, "funded", "File funded.");
  persistMockState();
  return app;
}

export function markDocumentStatus(docId: string, status: DocumentStatus) {
  hydrateMockApplicationsFromStorage();
  const doc = documents.find((d) => d.id === docId);
  if (!doc) throw new Error(`Document not found: ${docId}`);
  doc.status = status;
  doc.updated_at = nowIso();
  const app = getApplicationById(doc.application_id);
  if (app) app.updated_at = doc.updated_at;
  persistMockState();
  return doc;
}

export function addMockDocument(appId: string, input: MockDocumentInput) {
  const app = requireApp(appId);
  const session = getSession();
  const stamp = nowIso();
  const doc: Document = {
    id: uid("doc"),
    application_id: app.id,
    doc_type: input.doc_type,
    file_name: input.file_name,
    storage_path: `mock/${app.id}/${input.file_name}`,
    mime_type: input.mime_type ?? "application/pdf",
    file_size_bytes: input.file_size_bytes,
    status: "pending",
    uploaded_by: session.user.id,
    created_at: stamp,
    updated_at: stamp,
  };
  documents.push(doc);
  app.updated_at = stamp;
  persistMockState();
  return doc;
}

function sortForRole(apps: LoanApplication[], role: UserRole): LoanApplication[] {
  const priority = (status: ApplicationStatus): number => {
    if (role === "vault") {
      const order: ApplicationStatus[] = [
        "application_submitted",
        "initial_review",
        "loi_issued",
        "package_submission",
        "info_requested",
        "underwriting",
        "clear_to_close",
        "closing_prep",
        "signing_funding",
        "funded",
        "denied",
      ];
      return order.indexOf(status);
    }
    if (role === "processor") {
      if (status === "info_requested") return 0;
      if (status === "package_submission") return 1;
      if (status === "loi_issued") return 2;
      return 10;
    }
    if (role === "lender") {
      if (status === "underwriting") return 0;
      if (status === "clear_to_close") return 1;
      return 10;
    }
    if (role === "escrow") {
      if (status === "closing_prep") return 0;
      if (status === "signing_funding") return 1;
      if (status === "clear_to_close") return 2;
      return 10;
    }
    return 0;
  };
  return [...apps].sort((a, b) => {
    const d = priority(a.status) - priority(b.status);
    if (d !== 0) return d;
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
  });
}

/** Role pipeline filter — assigned-only (mirrors live RLS). */
export function filterApplicationsForRole(role: UserRole): LoanApplication[] {
  const all = listAllApplications();
  const session = getSession();
  const orgId = session.user.organization_id;
  const userId = session.user.id;

  let filtered: LoanApplication[] = all;

  if (role === "vault") {
    filtered = all;
  } else if (role === "processor") {
    filtered = all.filter(
      (a) => a.assigned_processor_id === userId || (orgId != null && a.processor_org_id === orgId),
    );
  } else if (role === "lender") {
    filtered = all.filter(
      (a) => a.assigned_lender_id === userId || (orgId != null && a.lender_org_id === orgId),
    );
  } else if (role === "escrow") {
    filtered = all.filter(
      (a) => a.assigned_escrow_id === userId || (orgId != null && a.escrow_org_id === orgId),
    );
  } else if (role === "borrower") {
    filtered = all.filter((a) => a.borrower_id === userId);
  }

  return sortForRole(filtered, role);
}

export function listProcessorUsers() {
  return listStaffByRole("processor");
}

export function listStaffByRole(role: "processor" | "lender" | "escrow") {
  hydrateMockApplicationsFromStorage();
  return users.filter((u) => u.role === role);
}

export function listOrgsByType(orgType: "lender" | "escrow" | "processor") {
  return organizations.filter((o) => o.org_type === orgType && o.status === "active");
}


export function updateCondition(appId: string, conditionId: string, status: ConditionStatus) {
  const app = requireApp(appId);
  const cond = conditions.find((c) => c.id === conditionId && c.application_id === appId);
  if (!cond) throw new Error(`Condition not found: ${conditionId}`);
  const stamp = nowIso();
  cond.status = status;
  cond.satisfied_at = status === "satisfied" || status === "waived" ? stamp : null;
  app.updated_at = stamp;
  persistMockState();
  return cond;
}

export function seedDraws(appId: string) {
  const app = requireApp(appId);
  const existing = drawSchedules.filter((d) => d.application_id === appId);
  if (existing.length) return existing.sort((a, b) => a.sort_order - b.sort_order);
  const weights = [0.25, 0.35, 0.25, 0.15];
  const labels = [
    "Draw 1 — Mobilization / start",
    "Draw 2 — Mid-progress",
    "Draw 3 — Substantial completion",
    "Draw 4 — Final / retainage",
  ];
  const session = getSession();
  const stamp = nowIso();
  const created: DrawSchedule[] = labels.map((label, i) => ({
    id: uid("draw"),
    application_id: app.id,
    label,
    amount: Math.round((app.loan_amount || 0) * weights[i]),
    sort_order: i,
    status: "scheduled",
    note: null,
    requested_at: null,
    decided_at: null,
    created_by: session.user.id,
    decided_by: null,
    created_at: stamp,
    updated_at: stamp,
  }));
  drawSchedules.push(...created);
  app.updated_at = stamp;
  persistMockState();
  return created;
}

export function updateDraw(appId: string, drawId: string, status: DrawStatus, note?: string) {
  const app = requireApp(appId);
  const draw = drawSchedules.find((d) => d.id === drawId && d.application_id === appId);
  if (!draw) throw new Error(`Draw not found: ${drawId}`);
  const session = getSession();
  const stamp = nowIso();
  draw.status = status;
  draw.note = note?.trim() || null;
  draw.updated_at = stamp;
  if (status === "requested") draw.requested_at = stamp;
  if (status === "approved" || status === "funded" || status === "rejected") {
    draw.decided_at = stamp;
    draw.decided_by = session.user.id;
  }
  app.updated_at = stamp;
  persistMockState();
  return draw;
}

function requireCreditCheck(appId: string, creditCheckId: string): CreditCheck {
  hydrateMockApplicationsFromStorage();
  const check = creditChecks.find((c) => c.id === creditCheckId && c.application_id === appId);
  if (!check) throw new Error(`Credit check not found: ${creditCheckId}`);
  return check;
}

async function completeMockPull(app: LoanApplication, check: CreditCheck, path: CreditCheckPath) {
  const session = getSession();
  const stamp = nowIso();
  const borrower = users.find((u) => u.id === app.borrower_id);
  const provider = getCreditCheckProvider();
  const result =
    path === "provider_run"
      ? await provider.runProviderCheck({
          applicationId: app.id,
          referenceCode: app.reference_code,
          borrowerName: borrower?.full_name ?? "Borrower",
          borrowerEmail: borrower?.email ?? null,
          path,
          notes: check.notes,
        })
      : await provider.retrieveBorrowerCheck({
          applicationId: app.id,
          referenceCode: app.reference_code,
          borrowerName: borrower?.full_name ?? "Borrower",
          borrowerEmail: borrower?.email ?? null,
          path,
          notes: check.notes,
        });

  const first = result.documents[0];
  let documentId: string | null = null;
  if (first) {
    const doc: Document = {
      id: uid("doc"),
      application_id: app.id,
      doc_type: "credit_report",
      file_name: first.file_name,
      storage_path: `mock/${app.id}/${first.file_name}`,
      mime_type: first.mime_type,
      file_size_bytes: Math.round((first.content_base64.length * 3) / 4),
      status: "received",
      uploaded_by: session.user.id,
      created_at: stamp,
      updated_at: stamp,
    };
    documents.push(doc);
    documentId = doc.id;
  }

  let scoreSummary = result.score_summary;
  if (first?.content_base64) {
    const bytes = Buffer.from(first.content_base64, "base64");
    const parsed = parseCreditReportBytes(bytes, first.mime_type);
    scoreSummary = mergeScoreSummary(result.score_summary, parsed, stamp);
  }

  check.status = "completed";
  check.provider_reference = result.provider_reference;
  check.score_summary = scoreSummary;
  check.document_id = documentId;
  check.completed_at = stamp;
  check.expires_at = creditCheckExpiresAtIso(stamp);
  check.updated_at = stamp;
  app.updated_at = stamp;
  persistMockState();
  return check;
}

export function listCreditChecks(appId: string): CreditCheck[] {
  requireApp(appId);
  hydrateMockApplicationsFromStorage();
  return creditChecks
    .filter((c) => c.application_id === appId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function requestCreditCheck(
  appId: string,
  path: CreditCheckPath,
  notes?: string,
): Promise<CreditCheck> {
  const app = requireApp(appId);
  const session = getSession();
  const fees = feeSnapshot();
  const stamp = nowIso();
  const check: CreditCheck = {
    id: uid("cc"),
    application_id: app.id,
    status: path === "borrower_initiated" ? "awaiting_authorization" : "requested",
    initiation_path: path,
    provider: getCreditCheckProvider().name,
    provider_reference: null,
    provider_fee_cents: fees.providerFeeCents,
    vault_fee_cents: fees.vaultFeeCents,
    total_fee_cents: fees.totalFeeCents,
    fee_status: "due",
    score_summary: null,
    document_id: null,
    requested_by: session.user.id,
    authorized_by: null,
    authorized_at: null,
    completed_at: null,
    expires_at: null,
    attestation_accepted_at: null,
    attestation_user_id: null,
    attestation_version: null,
    attestation_text_hash: null,
    source_credit_check_id: null,
    notes: notes?.trim() || null,
    created_at: stamp,
    updated_at: stamp,
  };
  creditChecks.unshift(check);
  app.updated_at = stamp;
  persistMockState();
  return check;
}

export async function completeProviderCreditCheck(
  appId: string,
  creditCheckId: string,
): Promise<CreditCheck> {
  const app = requireApp(appId);
  const check = requireCreditCheck(appId, creditCheckId);
  if (check.initiation_path !== "provider_run") {
    throw new Error("Not a provider-run check.");
  }
  if (check.status === "completed") return check;
  check.status = "in_progress";
  check.updated_at = nowIso();
  return completeMockPull(app, check, "provider_run");
}

export async function authorizeAndStartCreditCheck(
  appId: string,
  creditCheckId: string,
  notes?: string,
  attestationAccepted?: boolean,
): Promise<CreditCheck> {
  const app = requireApp(appId);
  const check = requireCreditCheck(appId, creditCheckId);
  if (check.initiation_path !== "borrower_initiated") {
    throw new Error("Not a borrower-initiated check.");
  }
  if (check.status === "completed") return check;
  if (!attestationAccepted) {
    throw new Error("Credit report attestation is required before submit.");
  }
  const session = getSession();
  const stamp = nowIso();
  const attest = buildAttestationRecord(session.user.id, stamp);
  check.status = "in_progress";
  check.authorized_by = session.user.id;
  check.authorized_at = stamp;
  check.attestation_accepted_at = attest.attestation_accepted_at;
  check.attestation_user_id = attest.attestation_user_id;
  check.attestation_version = attest.attestation_version;
  check.attestation_text_hash = attest.attestation_text_hash;
  if (notes?.trim()) check.notes = notes.trim();
  check.updated_at = stamp;
  return completeMockPull(app, check, "borrower_initiated");
}

export function findReusableCreditCheck(borrowerId: string, excludeAppId?: string): CreditCheck | null {
  hydrateMockApplicationsFromStorage();
  const borrowerApps = new Set(
    loanApplications.filter((a) => a.borrower_id === borrowerId).map((a) => a.id),
  );
  const candidates = creditChecks
    .filter(
      (c) =>
        borrowerApps.has(c.application_id) &&
        c.application_id !== excludeAppId &&
        isCreditCheckValid(c),
    )
    .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  return candidates[0] ?? null;
}

export async function reuseValidCreditCheck(
  appId: string,
  sourceCreditCheckId?: string,
): Promise<CreditCheck> {
  const app = requireApp(appId);
  const session = getSession();
  const stamp = nowIso();
  hydrateMockApplicationsFromStorage();

  let source =
    sourceCreditCheckId != null
      ? creditChecks.find((c) => c.id === sourceCreditCheckId) ?? null
      : findReusableCreditCheck(app.borrower_id, appId);

  if (!source || !isCreditCheckValid(source)) {
    throw new Error("No valid (non-expired) credit check is available to reuse. Request a new check.");
  }

  // Ensure source belongs to same borrower.
  const sourceApp = loanApplications.find((a) => a.id === source!.application_id);
  if (!sourceApp || sourceApp.borrower_id !== app.borrower_id) {
    throw new Error("Credit check reuse is limited to the same borrower.");
  }

  let documentId: string | null = null;
  if (source.document_id) {
    const srcDoc = documents.find((d) => d.id === source!.document_id);
    if (srcDoc) {
      const doc: Document = {
        ...srcDoc,
        id: uid("doc"),
        application_id: app.id,
        uploaded_by: session.user.id,
        created_at: stamp,
        updated_at: stamp,
        file_name: srcDoc.file_name.replace(/(\.[^.]+)?$/, "-reused$1"),
      };
      documents.push(doc);
      documentId = doc.id;
    }
  }

  const fees = feeSnapshot();
  const check: CreditCheck = {
    id: uid("cc"),
    application_id: app.id,
    status: "completed",
    initiation_path: source.initiation_path,
    provider: source.provider,
    provider_reference: source.provider_reference,
    provider_fee_cents: 0,
    vault_fee_cents: 0,
    total_fee_cents: 0,
    fee_status: "waived",
    score_summary: source.score_summary,
    document_id: documentId,
    requested_by: session.user.id,
    authorized_by: source.authorized_by,
    authorized_at: source.authorized_at,
    completed_at: source.completed_at,
    expires_at: source.expires_at,
    attestation_accepted_at: source.attestation_accepted_at,
    attestation_user_id: source.attestation_user_id,
    attestation_version: source.attestation_version,
    attestation_text_hash: source.attestation_text_hash,
    source_credit_check_id: source.id,
    notes: `Reused valid credit check from ${source.application_id} (within 10-day window). Fresh pull fees: ${fees.totalFeeCents}¢ if requested.`,
    created_at: stamp,
    updated_at: stamp,
  };
  creditChecks.unshift(check);
  app.updated_at = stamp;
  persistMockState();
  return check;
}

export function setCreditCheckFeeStatus(
  appId: string,
  creditCheckId: string,
  feeStatus: CreditCheckFeeStatus,
): CreditCheck {
  const app = requireApp(appId);
  const check = requireCreditCheck(appId, creditCheckId);
  check.fee_status = feeStatus;
  check.updated_at = nowIso();
  app.updated_at = check.updated_at;
  persistMockState();
  return check;
}

export function cancelCreditCheck(appId: string, creditCheckId: string): CreditCheck {
  const app = requireApp(appId);
  const check = requireCreditCheck(appId, creditCheckId);
  if (check.status === "completed") throw new Error("Completed checks cannot be cancelled.");
  check.status = "cancelled";
  check.updated_at = nowIso();
  app.updated_at = check.updated_at;
  persistMockState();
  return check;
}
