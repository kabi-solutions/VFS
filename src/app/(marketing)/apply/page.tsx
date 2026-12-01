import type { Metadata } from "next";
import { ApplyWizard } from "@/components/apply/ApplyWizard";
import { ApplyFooterNote } from "@/components/apply/ApplyFooterNote";
import { FinalCta, PageHero, SoftStage } from "@/components/marketing/page";
import { images } from "@/lib/marketing/images";
import { parseApplyPrefill } from "@/lib/config/apply-prefill";

export const metadata: Metadata = {
  title: "Apply Now",
  description:
    "Submit a Vault private capital application — property, borrower, loan details, and documents in one digital file.",
};

type ApplySearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ApplyPage({
  searchParams,
}: {
  searchParams: ApplySearchParams;
}) {
  const params = await searchParams;
  const priorRaw = params.prior;
  const priorApplicationId = Array.isArray(priorRaw) ? priorRaw[0] : priorRaw;
  const prefill = parseApplyPrefill(params);

  return (
    <>
      <PageHero
        eyebrow="Apply"
        title="Apply now."
        description="Submit your deal in about two minutes, then finish your package in the portal. We show what is still missing — terms are evaluated deal by deal. Not a promise of approval."
        image={images.plans}
      />

      <SoftStage src={images.lifecycleApply.src}>
        <div className="mx-auto w-full max-w-[880px]">
          <div className="rounded-[2rem] bg-white/95 px-4 py-6 shadow-[0_20px_60px_rgba(0,0,0,0.06)] sm:px-8 sm:py-8">
            <ApplyWizard priorApplicationId={priorApplicationId} prefill={prefill} />
          </div>
        </div>
        <ApplyFooterNote />
      </SoftStage>

      <FinalCta
        imageSrc={images.funded.src}
        title="Prefer to check fit first?"
        description="Four fields. No credit decision. Then come back to Apply when you are ready."
        primaryHref="/screener"
        primaryLabel="Check if your deal fits"
        secondaryHref="/contact"
        secondaryLabel="Talk to Vault"
      />
    </>
  );
}
