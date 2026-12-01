import type { Metadata } from "next";
import { BridgeCashToCloseCalculator } from "@/components/marketing/tools/BridgeCashToCloseCalculator";
import { FinalCta, PageHero, SoftStage, VisualSplit } from "@/components/marketing/page";
import { CTA_PRIMARY } from "@/lib/config/ctas";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Bridge Cash-to-Close Calculator",
  description:
    "Illustrative bridge cash-to-close planner. You supply assumptions — not an offer of credit.",
};

export default function BridgeCashToolPage() {
  return (
    <>
      <PageHero
        eyebrow="Tools"
        title="Bridge cash-to-close"
        description="Estimate cash needed to close a bridge acquisition using your own inputs."
        primaryCta={{ href: CTA_PRIMARY.href, label: CTA_PRIMARY.label, shine: true }}
        secondaryCta={{ href: "/resources/tools", label: "All tools" }}
        image={images.bridge}
      />
      <VisualSplit
        title="Transitional capital planning"
        body="Bridge structures keep the close on your schedule. This calculator is illustrative — exit and terms stay deal-specific."
        image={images.exterior}
        tone="paper"
        reverse
        greenAccent="edge"
      />
      <SoftStage src={images.bridge.src}>
        <BridgeCashToCloseCalculator />
      </SoftStage>
      <FinalCta imageSrc={images.funded.src} primaryLabel={CTA_PRIMARY.label} />
    </>
  );
}
