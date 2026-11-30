import type { BorrowerParty } from "@/lib/apply/package";
import { emptyBorrowerParty } from "@/lib/apply/package";

export type ContactPrefill = {
  first_name: string;
  middle_name: string;
  last_name: string;
  email: string;
  cell_phone: string;
  secondary_phone: string;
  source: "session_profile" | "prior_package" | "merged";
};

function splitFullName(fullName: string): Pick<BorrowerParty, "first_name" | "middle_name" | "last_name"> {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first_name: "", middle_name: "", last_name: "" };
  if (parts.length === 1) return { first_name: parts[0], middle_name: "", last_name: "" };
  if (parts.length === 2) return { first_name: parts[0], middle_name: "", last_name: parts[1] };
  return {
    first_name: parts[0],
    middle_name: parts.slice(1, -1).join(" "),
    last_name: parts[parts.length - 1],
  };
}

/** Contact-only fields for Apply prefill — never copies financial package data. */
export function buildContactPrefill(opts: {
  profile?: { full_name?: string | null; email?: string | null; phone?: string | null } | null;
  packageBorrower?: Partial<BorrowerParty> | null;
}): ContactPrefill {
  const empty = emptyBorrowerParty();
  const fromPkg = opts.packageBorrower ?? {};
  const fromProfile = opts.profile
    ? {
        ...splitFullName(opts.profile.full_name ?? ""),
        email: (opts.profile.email ?? "").trim().toLowerCase(),
        cell_phone: (opts.profile.phone ?? "").trim(),
      }
    : null;

  const first_name = (fromPkg.first_name || fromProfile?.first_name || empty.first_name).trim();
  const middle_name = (fromPkg.middle_name || fromProfile?.middle_name || empty.middle_name).trim();
  const last_name = (fromPkg.last_name || fromProfile?.last_name || empty.last_name).trim();
  const email = (fromPkg.email || fromProfile?.email || empty.email).trim().toLowerCase();
  const cell_phone = (fromPkg.cell_phone || fromProfile?.cell_phone || empty.cell_phone).trim();
  const secondary_phone = (fromPkg.secondary_phone || empty.secondary_phone).trim();

  let source: ContactPrefill["source"] = "session_profile";
  if (fromPkg.first_name || fromPkg.email || fromPkg.cell_phone) {
    source = fromProfile ? "merged" : "prior_package";
  }

  return {
    first_name,
    middle_name,
    last_name,
    email,
    cell_phone,
    secondary_phone,
    source,
  };
}

export function applyContactPrefillToPackageBorrower(
  borrower: BorrowerParty,
  prefill: ContactPrefill,
): BorrowerParty {
  return {
    ...borrower,
    first_name: borrower.first_name.trim() || prefill.first_name,
    middle_name: borrower.middle_name.trim() || prefill.middle_name,
    last_name: borrower.last_name.trim() || prefill.last_name,
    email: borrower.email.trim() || prefill.email,
    cell_phone: borrower.cell_phone.trim() || prefill.cell_phone,
    secondary_phone: borrower.secondary_phone.trim() || prefill.secondary_phone,
  };
}
