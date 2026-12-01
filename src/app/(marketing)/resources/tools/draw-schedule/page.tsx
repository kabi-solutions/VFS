import type { Metadata } from "next";
import { DrawScheduleCalculator } from "@/components/marketing/tools/DrawScheduleCalculator";
import { FinalCta, PageHero, SoftStage, VisualSplit } from "@/components/marketing/page";
import { CTA_PRIMARY } from "@/lib/config/ctas";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Draw Schedule Calculator",
  description:
    "Illustrative construction draw schedule planner. You supply assumptions — not an offer of credit.",
};

export default function DrawScheduleToolPage() {
  return (
    <>
      <PageHero
        eyebrow="Tools"
        title="Draw schedule planner"
        description="Map milestone draws against a construction budget using your own assumptions."
        primaryCta={{ href: CTA_PRIMARY.href, label: CTA_PRIMARY.label, shine: true }}
        secondaryCta={{ href: "/resources/tools", label: "All tools" }}
        image={images.groundUp}
      />
      <VisualSplit
        title="Draws follow verified progress"
        body="Vault ground-up credit releases against milestones. This planner helps you sketch the schedule — it is not a commitment to fund."
        image={images.documents}
        tone="paper"
        greenAccent="corner"
      />
      <SoftStage src={images.groundUp.src}>
        <DrawScheduleCalculator />
      </SoftStage>
      <FinalCta imageSrc={images.funded.src} primaryLabel={CTA_PRIMARY.label} />
    </>
  );
}
