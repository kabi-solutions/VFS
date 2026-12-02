import { displayName, getPackageCompleteness, type ApplicationPackage } from "@/lib/apply/package";
import {
  createApplication as createMockApplication,
  getApplicationById as getMockApplicationById,
  getConditionsForApplication as getMockConditions,
  getDocumentsForApplication as getMockDocuments,
  getStatusEventsForApplication as getMockStatusEvents,
  getUserById as getMockUserById,
  listAllApplications as listMockAll,
  listApplicationsForBorrower as listMockForBorrower,
  resolveBorrowerId as resolveMockBorrowerId,
  updateApplicationPackage as updateMockPackage,
  type CreateApplicationInput,
  type CreateApplicationResult,
  type MockDocumentInput,
} from "@/lib/mock/applications";
import {
  filterApplicationsForRole as filterMockForRole,
  listOrgsByType as listMockOrgsByType,
  listProcessorUsers as listMockProcessors,
  listStaffByRole as listMockStaffByRole,
} from "@/lib/mock/actions";
import { organizations as mockOrganizations } from "@/lib/mock/data";
import { usesSupabaseData } from "@/lib/data/source";
import type {
  Condition,
  Document,
  DrawSchedule,
  LoanApplication,
  Organization,
  StatusEvent,
  User,
  UserRole,
} from "@/lib/types/database";

export type { CreateApplicationInput, CreateApplicationResult, MockDocumentInput };

export function usesLiveBackend(): boolean {
  return usesSupabaseData();
}

export async function createApplicationLive(
  input: CreateApplicationInput & { password?: string; establishSession?: boolean },
): Promise<
  CreateApplicationResult & { sessionEstablished?: boolean; portalPassword?: string }
> {
  const res = await fetch("/api/applications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || `Failed to create application (${res.status})`);
  }
  return body as CreateApplicationResult & {
    sessionEstablished?: boolean;
    portalPassword?: string;
  };
}

export async function createApplication(
  input: CreateApplicationInput & { password?: string; establishSession?: boolean },
): Promise<
  CreateApplicationResult & { sessionEstablished?: boolean; portalPassword?: string }
> {
  if (usesSupabaseData()) {
    return createApplicationLive(input);
  }
  return {
    ...createMockApplication(input),
    sessionEstablished: false,
    portalPassword: input.password?.trim() || undefined,
  };
}

export async function listApplicationsForBorrower(borrowerId?: string): Promise<LoanApplication[]> {
  if (!usesSupabaseData()) {
    return listMockForBorrower(borrowerId ?? resolveMockBorrowerId());
  }
  const res = await fetch("/api/portal/applications?scope=borrower", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load applications");
  return ((await res.json()) as { applications: LoanApplication[] }).applications;
}

export async function listAllApplications(): Promise<LoanApplication[]> {
  if (!usesSupabaseData()) return listMockAll();
  const res = await fetch("/api/portal/applications?scope=all", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load applications");
  return ((await res.json()) as { applications: LoanApplication[] }).applications;
}

export async function filterApplicationsForRole(role: UserRole): Promise<LoanApplication[]> {
  if (!usesSupabaseData()) return filterMockForRole(role);
  const res = await fetch(`/api/portal/applications?scope=role`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load pipeline");
  return ((await res.json()) as { applications: LoanApplication[] }).applications;
}

export async function getApplicationById(id: string): Promise<LoanApplication | null> {
  if (!usesSupabaseData()) return getMockApplicationById(id) ?? null;
  const res = await fetch(`/api/portal/applications/${id}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Failed to load application");
  return ((await res.json()) as { application: LoanApplication }).application;
}

export async function getApplicationDetail(id: string): Promise<{
  application: LoanApplication | null;
  events: StatusEvent[];
  documents: Document[];
  conditions: Condition[];
  draws: DrawSchedule[];
  creditChecks: import("@/lib/credit-check/types").CreditCheck[];
  reusableCreditCheck: import("@/lib/credit-check/types").CreditCheck | null;
  borrower: User | null;
}> {
  if (!usesSupabaseData()) {
    const application = getMockApplicationById(id) ?? null;
    const { getMockDraws, getMockCreditChecks } = await import("@/lib/mock/applications");
    const { findReusableCreditCheck } = await import("@/lib/mock/actions");
    return {
      application,
      events: application ? getMockStatusEvents(id) : [],
      documents: application ? getMockDocuments(id) : [],
      conditions: application ? getMockConditions(id) : [],
      draws: application ? getMockDraws(id) : [],
      creditChecks: application ? getMockCreditChecks(id) : [],
      reusableCreditCheck: application
        ? findReusableCreditCheck(application.borrower_id, id)
        : null,
      borrower: application ? getMockUserById(application.borrower_id) ?? null : null,
    };
  }
  const res = await fetch(`/api/portal/applications/${id}`, { cache: "no-store" });
  if (!res.ok) {
    if (res.status === 401 || res.status === 404) {
      const application = res.status === 404 ? null : getMockApplicationById(id) ?? null;
      const { getMockDraws, getMockCreditChecks } = await import("@/lib/mock/applications");
      const { findReusableCreditCheck } = await import("@/lib/mock/actions");
      return {
        application,
        events: application ? getMockStatusEvents(id) : [],
        documents: application ? getMockDocuments(id) : [],
        conditions: application ? getMockConditions(id) : [],
        draws: application ? getMockDraws(id) : [],
        creditChecks: application ? getMockCreditChecks(id) : [],
        reusableCreditCheck: application
          ? findReusableCreditCheck(application.borrower_id, id)
          : null,
        borrower: application ? getMockUserById(application.borrower_id) ?? null : null,
      };
    }
    throw new Error("Failed to load application");
  }
  const json = await res.json();
  return { draws: [], creditChecks: [], reusableCreditCheck: null, ...json };
}

export async function updateApplicationPackage(
  applicationId: string,
  pkg: ApplicationPackage,
): Promise<LoanApplication> {
  if (!usesSupabaseData()) return updateMockPackage(applicationId, pkg);
  const res = await fetch(`/api/applications/${applicationId}/package`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ package: pkg }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || "Failed to update package");
  return body.application as LoanApplication;
}

export async function uploadApplicationDocument(
  applicationId: string,
  file: File,
  docType: string,
  opts?: { attestationAccepted?: boolean },
): Promise<Document> {
  if (!usesSupabaseData()) {
    const { addMockDocument } = await import("@/lib/mock/actions");
    return addMockDocument(applicationId, {
      file_name: file.name,
      doc_type: docType,
      file_size_bytes: file.size,
      mime_type: file.type || null,
    });
  }
  const form = new FormData();
  form.set("file", file);
  form.set("doc_type", docType);
  if (docType === "credit_report" && opts?.attestationAccepted) {
    form.set("attestation_accepted", "true");
  }
  const res = await fetch(`/api/applications/${applicationId}/documents`, {
    method: "POST",
    body: form,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || "Upload failed");
  return body.document as Document;
}

export async function getDocumentDownloadUrl(
  applicationId: string,
  documentId: string,
): Promise<{ url: string; fileName: string }> {
  if (!usesSupabaseData()) {
    throw new Error("Document download requires live Storage.");
  }
  const res = await fetch(`/api/applications/${applicationId}/documents/${documentId}/url`, {
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || "Download unavailable");
  return { url: body.url as string, fileName: String(body.fileName || "document") };
}

export async function getUserById(id: string): Promise<User | undefined> {
  if (!usesSupabaseData()) return getMockUserById(id);
  const res = await fetch(`/api/portal/users/${id}`, { cache: "no-store" });
  if (!res.ok) return undefined;
  return ((await res.json()) as { user: User }).user;
}

export async function listProcessorUsers(): Promise<User[]> {
  return listStaffByRole("processor");
}

export async function listStaffByRole(
  role: "processor" | "lender" | "escrow",
): Promise<User[]> {
  if (!usesSupabaseData()) {
    if (role === "processor") return listMockProcessors();
    return listMockStaffByRole(role);
  }
  const res = await fetch(`/api/portal/users?role=${role}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load ${role} users`);
  return ((await res.json()) as { users: User[] }).users;
}

export async function listOrgsByType(
  orgType: "lender" | "escrow" | "processor",
): Promise<Organization[]> {
  if (!usesSupabaseData()) return listMockOrgsByType(orgType);
  const res = await fetch(`/api/portal/organizations?type=${orgType}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load organizations");
  return ((await res.json()) as { organizations: Organization[] }).organizations;
}

export function listOrganizationsLocalFallback(): Organization[] {
  return mockOrganizations;
}

export { resolveMockBorrowerId as resolveBorrowerId, getPackageCompleteness, displayName };
