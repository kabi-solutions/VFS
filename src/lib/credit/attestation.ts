import { createHash } from "crypto";
import {
  CREDIT_REPORT_SUBMISSION_ATTESTATION,
  CREDIT_REPORT_SUBMISSION_ATTESTATION_VERSION,
} from "@/lib/credit/attestation-copy";

export {
  CREDIT_REPORT_SUBMISSION_ATTESTATION,
  CREDIT_REPORT_SUBMISSION_ATTESTATION_VERSION,
} from "@/lib/credit/attestation-copy";

export function hashAttestationText(
  text: string = CREDIT_REPORT_SUBMISSION_ATTESTATION,
  version: string = CREDIT_REPORT_SUBMISSION_ATTESTATION_VERSION,
): string {
  return createHash("sha256").update(`${version}\n${text}`).digest("hex");
}

export type CreditAttestationRecord = {
  attestation_accepted_at: string;
  attestation_user_id: string;
  attestation_version: string;
  attestation_text_hash: string;
};

export function buildAttestationRecord(userId: string, acceptedAtIso?: string): CreditAttestationRecord {
  return {
    attestation_accepted_at: acceptedAtIso ?? new Date().toISOString(),
    attestation_user_id: userId,
    attestation_version: CREDIT_REPORT_SUBMISSION_ATTESTATION_VERSION,
    attestation_text_hash: hashAttestationText(),
  };
}
