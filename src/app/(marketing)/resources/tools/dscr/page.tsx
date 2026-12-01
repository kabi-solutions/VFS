import type { Metadata } from "next";
import { DscrCalculator } from "@/components/marketing/tools/DscrCalculator";
import { FinalCta, PageHero, SoftStage, VisualSplit } from "@/components/marketing/page";
import { CTA_PRIMARY } from "@/lib/config/ctas";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "DSCR Calculator",
  description:
    "Illustrative debt-service coverage calculator. You supply rate and term assumptions — not an offer of credit.",
};

export default function DscrToolPage() {
  return (
    <>
      <PageHero
        eyebrow="Tools"
        title="DSCR calculator"
        description="Model coverage from rents and expenses using your own rate and amortization assumptions."
        primaryCta={{ href: CTA_PRIMARY.href, label: CTA_PRIMARY.label, shine: true }}
        secondaryCta={{ href: "/resources/tools", label: "All tools" }}
        image={images.dscr}
      />
      <VisualSplit
        title="Illustrative only"
        body="You enter the assumptions. Vault does not publish rate sheets here — coverage outputs are planning aids, not credit decisions."
        image={images.courtyard}
        tone="paper"
        greenAccent="edge"
      />
      <SoftStage src={images.dscr.src}>
        <DscrCalculator />
      </SoftStage>
      <FinalCta imageSrc={images.funded.src} primaryLabel={CTA_PRIMARY.label} />
    </>
  );
}
