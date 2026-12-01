import type { Metadata } from "next";
import {
  FinalCta,
  PageHero,
  RelatedLinks,
  SoftStage,
  VisualSplit,
} from "@/components/marketing/page";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Press & Media",
  description:
    "Media contact for Vault Financial Services. Approved coverage and media kit requests are coordinated through Contact.",
};

export default function PressPage() {
  return (
    <>
      <PageHero
        eyebrow="Company"
        title="Press & Media"
        description="Media inquiries, interviews, and brand assets for Vault Financial Services. Approved clips appear here after Vault supplies outlet links."
        primaryCta={{ href: "/contact", label: "Media inquiries" }}
        secondaryCta={{ href: "/company/about", label: "About Vault" }}
        image={images.plans}
      />

      <VisualSplit
        title="Coverage"
        body="We do not publish fabricated awards, circulation metrics, or invented headlines. When Vault approves a clip, it will be listed here with a real outlet link."
        image={images.meeting}
        tone="paper"
        greenAccent="edge"
      >
        <p className="rounded-[1.5rem] bg-white px-6 py-8 text-[1.0625rem] leading-relaxed text-steel ring-1 ring-black/[0.04]">
          No selected mentions are live on this page yet. For interviews, logo assets, or corporate
          boilerplate, use Contact and request the media kit.
        </p>
      </VisualSplit>

      <SoftStage src={images.capital.src}>
        <div className="mx-auto max-w-[34rem] text-center">
          <h2 className="headline-lg text-balance text-ink">Media kit & inquiries</h2>
          <p className="body-lg mt-5">
            Route press questions through Contact. Do not invent NMLS identifiers or rate tables in
            third-party copy — Vault confirms facts for diligence.
          </p>
        </div>
      </SoftStage>

      <SoftStage src={images.atrium.src}>
        <RelatedLinks
          title="Company context"
          links={[
            {
              href: "/company/about",
              label: "About Vault",
              body: "How Vault originates investor real estate credit.",
            },
            {
              href: "/company/community-impact",
              label: "Community impact",
              body: "Youth housing support in Southern Nevada.",
            },
            {
              href: "/trust/licensing",
              label: "Licensing",
              body: "Request the compliance pack for formal disclosures.",
            },
            {
              href: "/contact",
              label: "Contact",
              body: "Media kit and interview requests.",
            },
          ]}
        />
      </SoftStage>

      <FinalCta
        imageSrc={images.funded.src}
        title="Borrowers start with Apply"
        description="Press coverage does not replace diligence — Apply creates the portal trail for live files."
      />
    </>
  );
}
