import type { Metadata } from "next";
import { FixFlipCalculator } from "@/components/marketing/tools/FixFlipCalculator";
import { FinalCta, PageHero, SoftStage, VisualSplit } from "@/components/marketing/page";
import { CTA_PRIMARY } from "@/lib/config/ctas";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Fix & Flip Calculator",
  description:
    "Illustrative fix-and-flip planning calculator. You supply assumptions — not an offer of credit.",
};

export default function FixFlipToolPage() {
  return (
    <>
      <PageHero
        eyebrow="Tools"
        title="Fix & flip calculator"
        description="Sketch purchase, rehab, and exit economics with your own assumptions before you Apply."
        primaryCta={{ href: CTA_PRIMARY.href, label: CTA_PRIMARY.label, shine: true }}
        secondaryCta={{ href: "/resources/tools", label: "All tools" }}
        image={images.rehab}
      />
      <VisualSplit
        title="Plan the work, then the file"
        body="Use this to stress scope and hold — Vault evaluates terms deal by deal after you submit."
        image={images.kitchen}
        tone="paper"
        greenAccent="corner"
      />
      <SoftStage src={images.rehab.src}>
        <FixFlipCalculator />
      </SoftStage>
      <FinalCta imageSrc={images.funded.src} primaryLabel={CTA_PRIMARY.label} />
    </>
  );
}
