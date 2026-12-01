import type { Metadata } from "next";
import { DealScreener } from "@/components/marketing/DealScreener";
import { QualificationBox } from "@/components/marketing/QualificationBox";
import { FinalCta, PageHero, SoftStage, VisualSplit } from "@/components/marketing/page";
import { CTA_PRIMARY, CTA_TERTIARY } from "@/lib/config/ctas";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Is Vault the Right Fit for Your Project?",
  description:
    "Give us 2 minutes for a preliminary pre-approval read. Four fields. No credit decision.",
};

export default function ScreenerPage() {
  return (
    <>
      <PageHero
        eyebrow="Pre-approval screener"
        title="Is Vault the right fit for your project?"
        description="Give us 2 minutes and we’ll give you a pre-approval. Four fields. No credit decision."
        image={images.investor}
        tone="white"
      />

      <SoftStage src={images.greenery.src}>
        <DealScreener />
      </SoftStage>

      <VisualSplit
        title="What this screener is — and isn’t"
        body="Four fields help you see whether Vault’s private-credit path is worth a full Apply. It is not a hard credit decision, rate quote, or guarantee of approval."
        image={images.courtyard}
        tone="paper"
        reverse
        greenAccent="corner"
      >
        <div className="mt-2">
          <QualificationBox compact />
        </div>
      </VisualSplit>

      <FinalCta
        imageSrc={images.funded.src}
        title="Ready to start your file?"
        description="Apply Now opens Vector by Vault so you can finish your package and track status."
        primaryLabel={CTA_PRIMARY.label}
        secondaryHref={CTA_TERTIARY.href}
        secondaryLabel={CTA_TERTIARY.label}
      />
    </>
  );
}
