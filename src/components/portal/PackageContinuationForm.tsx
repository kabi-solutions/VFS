"use client";

import { useMemo, useState } from "react";
import {
  DealContactPanel,
  DealLoanPanel,
  DealPropertyPanel,
  PackageBudgetPanel,
  PackageContractorPanel,
  PackageSreoPanel,
  PackageTrackPanel,
  ProfileBorrowerPanel,
  ProfileContactsPanel,
  ProfileDeclarationsPanel,
  ProfilePropertyDetailPanel,
  ProfileStrategyPanel,
} from "@/components/apply/ApplyPhasePanels";
import { needsContractorPackage } from "@/components/apply/ContractorFields";
import { Button } from "@/components/ui/Button";
import {
  applyGroundUpLoanRequestFlags,
  emptyApplicationPackage,
  emptyContractor,
  needsConstructionBudgetPackage,
  type ApplicationPackage,
  type LoanRequestInfo,
  type StrategyInfo,
  type SubjectPropertyInfo,
  type VestingInfo,
} from "@/lib/apply/package";
import { updateApplicationPackage } from "@/lib/data/applications";
import type { LoanApplication, LoanType } from "@/lib/types/database";

type SectionId =
  | "property"
  | "loan"
  | "contact"
  | "borrower"
  | "declarations"
  | "details"
  | "contacts"
  | "strategy"
  | "track"
  | "sreo"
  | "budget"
  | "contractor";

const SECTIONS: Array<{ id: SectionId; label: string }> = [
  { id: "property", label: "Property" },
  { id: "loan", label: "Loan" },
  { id: "contact", label: "Contact" },
  { id: "borrower", label: "Borrower" },
  { id: "declarations", label: "Declarations" },
  { id: "details", label: "Property & loan detail" },
  { id: "contacts", label: "Contacts" },
  { id: "strategy", label: "Strategy" },
  { id: "track", label: "Track record" },
  { id: "sreo", label: "SREO" },
  { id: "budget", label: "Budget" },
  { id: "contractor", label: "Contractor" },
];

type Props = {
  app: LoanApplication;
  docTypes?: string[];
  onSaved?: (app: LoanApplication) => void;
};

export function PackageContinuationForm({ app, docTypes: _docTypes = [], onSaved }: Props) {
  const [pkg, setPkg] = useState<ApplicationPackage>(() => app.package ?? emptyApplicationPackage());
  const [loanType] = useState<LoanType>(app.loan_type);
  const [section, setSection] = useState<SectionId>("borrower");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const showContractor = needsContractorPackage(loanType, pkg.loan_request.requesting_rehab_financing);
  const showBudget = needsConstructionBudgetPackage(
    loanType,
    pkg.loan_request.requesting_rehab_financing,
    pkg.loan_request.requesting_ground_up,
    pkg.strategy.rehab_or_upgrade,
  );

  const visibleSections = useMemo(
    () =>
      SECTIONS.filter((s) => {
        if (s.id === "budget") return showBudget;
        if (s.id === "contractor") return showContractor;
        return true;
      }),
    [showBudget, showContractor],
  );

  function patchPkg(updater: (prev: ApplicationPackage) => ApplicationPackage) {
    setPkg((prev) => applyGroundUpLoanRequestFlags(updater(prev)));
    setMessage(null);
  }
  function patchSubject(patch: Partial<SubjectPropertyInfo>) {
    patchPkg((prev) => ({ ...prev, subject_property: { ...prev.subject_property, ...patch } }));
  }
  function patchLoan(patch: Partial<LoanRequestInfo>) {
    patchPkg((prev) => ({ ...prev, loan_request: { ...prev.loan_request, ...patch } }));
  }
  function patchVesting(patch: Partial<VestingInfo>) {
    patchPkg((prev) => ({ ...prev, vesting: { ...prev.vesting, ...patch } }));
  }
  function patchStrategy(patch: Partial<StrategyInfo>) {
    patchPkg((prev) => ({
      ...prev,
      strategy: { ...prev.strategy, ...patch },
      contractor: prev.contractor ?? emptyContractor(),
    }));
  }
  async function save() {
    setSaving(true);
    try {
      const next = await updateApplicationPackage(app.id, pkg);
      setMessage("Package saved.");
      onSaved?.(next);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not save package.");
    } finally {
      setSaving(false);
    }
  }

  const shared = {
    pkg,
    loanType,
    loanTypeAutoNote: null as string | null,
    errors: {},
    patchPkg,
    patchSubject,
    patchLoan,
    patchVesting,
    patchStrategy,
    setLoanType: () => undefined,
  };

  return (
    <section className="mt-10 rounded-[var(--radius-panel)] bg-white p-5 shadow-[var(--shadow-card)] ring-1 ring-[var(--card-ring)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[1.125rem] font-semibold tracking-[-0.02em] text-ink">
            Continue your package
          </h2>
          <p className="mt-2 max-w-[40rem] text-[0.9375rem] leading-relaxed text-steel">
            You already submitted. Update any section below and save — the team will follow up if
            anything else is needed.
          </p>
        </div>
        <Button type="button" shine onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save package"}
        </Button>
      </div>
      {message ? (
        <p className="mt-4 text-[0.875rem] font-medium text-green" role="status">
          {message}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Package sections">
        {visibleSections.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={section === s.id}
            onClick={() => setSection(s.id)}
            className={`rounded-full px-3 py-1.5 text-[0.8125rem] font-medium transition ${
              section === s.id ? "bg-green text-white" : "bg-paper text-charcoal hover:bg-green-soft"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="mt-8" role="tabpanel">
        {section === "property" ? <DealPropertyPanel {...shared} /> : null}
        {section === "loan" ? <DealLoanPanel {...shared} /> : null}
        {section === "contact" ? <DealContactPanel {...shared} /> : null}
        {section === "borrower" ? <ProfileBorrowerPanel {...shared} /> : null}
        {section === "declarations" ? <ProfileDeclarationsPanel {...shared} /> : null}
        {section === "details" ? <ProfilePropertyDetailPanel {...shared} /> : null}
        {section === "contacts" ? <ProfileContactsPanel {...shared} /> : null}
        {section === "strategy" ? <ProfileStrategyPanel {...shared} /> : null}
        {section === "track" ? <PackageTrackPanel {...shared} /> : null}
        {section === "sreo" ? <PackageSreoPanel {...shared} /> : null}
        {section === "budget" && showBudget ? <PackageBudgetPanel {...shared} /> : null}
        {section === "contractor" && showContractor ? <PackageContractorPanel {...shared} /> : null}
      </div>
      <div className="mt-8 flex justify-end border-t border-line pt-5">
        <Button type="button" shine onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save package"}
        </Button>
      </div>
    </section>
  );
}
