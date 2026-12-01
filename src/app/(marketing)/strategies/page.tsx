import type { Metadata } from "next";
import {
  FinalCta,
  PageHero,
  PhotoTile,
  Section,
  SoftStage,
} from "@/components/marketing/page";
import { CTA_PRIMARY, CTA_SECONDARY } from "@/lib/config/ctas";
import { experienceList, strategyList } from "@/lib/config/strategies";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Strategies & Experience",
  description:
    "Fix & flip, BRRRR, buy & hold, and ground-up — plus framing for first project, scaling, and high-volume operators.",
};

const strategyImages = {
  "fix-flip": images.rehab,
  brrrr: images.bridge,
  "buy-hold": images.dscr,
  "ground-up": images.groundUp,
} as const;

const experienceImages = {
  "first-project": images.lifecycleApply,
  scaling: images.atrium,
  "high-volume": images.meeting,
} as const;

export default function StrategiesIndexPage() {
  return (
    <>
      <PageHero
        eyebrow="Strategies"
        title="Land on the right structure."
        description="Choose how you invest — or where you are in volume — and we route you to the product framing that fits."
        primaryCta={{ href: CTA_PRIMARY.href, label: CTA_PRIMARY.label, shine: true }}
        secondaryCta={{ href: CTA_SECONDARY.href, label: CTA_SECONDARY.label }}
        image={images.privateMoney}
      />

      <Section>
        <h2 className="headline-lg max-w-[16ch] text-balance">By strategy</h2>
        <p className="body-lg mt-4 max-w-[36rem]">
          Pick the investment pattern that matches your hold and exit — each path lands on a Vault
          product page with fit language, not invented rates.
        </p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {strategyList.map((s) => (
            <PhotoTile
              key={s.slug}
              href={`/strategies/${s.slug}`}
              title={s.name}
              body={s.headline}
              image={strategyImages[s.slug]}
              cta="View strategy"
            />
          ))}
        </div>
      </Section>

      <SoftStage src={images.investor.src}>
        <h2 className="headline-lg mx-auto max-w-[16ch] text-balance text-center">By experience</h2>
        <p className="body-lg mx-auto mt-4 max-w-[36rem] text-center">
          First project, scaling, or high-volume — we frame the next step around where you are today.
        </p>
        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {experienceList.map((e) => (
            <PhotoTile
              key={e.slug}
              href={`/strategies/experience/${e.slug}`}
              title={e.name}
              body={e.headline}
              image={experienceImages[e.slug]}
              cta="See framing"
            />
          ))}
        </div>
      </SoftStage>

      <FinalCta imageSrc={images.funded.src} primaryLabel={CTA_PRIMARY.label} />
    </>
  );
}
