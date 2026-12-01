import type { Metadata } from "next";
import {
  CheckList,
  FinalCta,
  PageHero,
  RelatedLinks,
  SoftStage,
  VisualSplit,
} from "@/components/marketing/page";
import { BrandImage } from "@/components/marketing/BrandImage";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Careers",
  description:
    "Careers at Vault Financial Services — private lending operations, credit, and capital markets. Openings are confirmed through Contact.",
};

const teams = [
  {
    title: "Operations / loan processing",
    summary:
      "Package intake, info-requested loops, and condition tracking across the published loan lifecycle.",
    image: images.plans,
  },
  {
    title: "Credit / underwriting",
    summary:
      "Investor real estate credit files — private money, bridge, rehab, and DSCR — with clear condition ownership.",
    image: images.documents,
  },
  {
    title: "Capital markets",
    summary:
      "Partner diligence, organization review, and deployment reporting for capital partners.",
    image: images.meeting,
  },
] as const;

export default function CareersPage() {
  return (
    <>
      <PageHero
        eyebrow="Company"
        title="Careers"
        description="Join a private lending team built around file quality, audited process, and institutional plain English — not invented rate tables."
        primaryCta={{ href: "/contact", label: "Contact recruiting" }}
        secondaryCta={{ href: "/company/about", label: "About Vault" }}
        image={images.capital}
      />

      <SoftStage src={images.plans.src}>
        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <h2 className="headline-lg max-w-[14ch] text-balance text-ink">How we work together</h2>
            <p className="body-lg mt-5">
              Roles sit on a shared lifecycle. Processors, underwriters, and capital markets share
              one system of record for status, documents, and conditions.
            </p>
          </div>
          <CheckList
            items={[
              "Published stages with retained status history",
              "Clear ownership of conditions and info requests",
              "Borrower and partner portals that outlast a single email thread",
              "Compliance-minded copy — no fake metrics in marketing work",
            ]}
          />
        </div>
      </SoftStage>

      <VisualSplit
        title="Teams we hire for"
        body="Current openings are confirmed through Contact — we do not invent ATS postings or headcount on this page. Share your background and the seat you want to fill."
        image={images.meeting}
        tone="paper"
        reverse
        greenAccent="corner"
      />

      <section className="bg-white">
        <div className="mx-auto max-w-[880px] px-6 py-[var(--spacing-section)] lg:px-8">
          <ul className="space-y-5">
            {teams.map((team) => (
              <li
                key={team.title}
                className="grid overflow-hidden rounded-[1.75rem] bg-paper ring-1 ring-black/[0.04] sm:grid-cols-[minmax(0,14rem)_1fr]"
              >
                <div className="relative min-h-[10rem] sm:min-h-full">
                  <BrandImage
                    src={team.image.src}
                    alt={team.image.alt}
                    greenAccent="edge"
                    className="absolute inset-0"
                    sizes="(max-width: 640px) 100vw, 224px"
                  />
                </div>
                <div className="px-6 py-7 sm:px-8">
                  <p className="text-[1.1875rem] font-semibold tracking-[-0.02em] text-ink">
                    {team.title}
                  </p>
                  <p className="mt-2 text-[1.0625rem] leading-relaxed text-steel">{team.summary}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <SoftStage src={images.atrium.src}>
        <RelatedLinks
          title="Related"
          links={[
            {
              href: "/contact",
              label: "Contact recruiting",
              body: "Send your background — we confirm live openings directly.",
            },
            {
              href: "/company/about",
              label: "About Vault",
              body: "Southern Nevada roots and national operating model.",
            },
            {
              href: "/company/leadership",
              label: "Leadership",
              body: "Seats accountable for credit and operations.",
            },
            {
              href: "/trust/security",
              label: "Security",
              body: "How Vector by Vault handles access and audit.",
            },
          ]}
        />
      </SoftStage>

      <FinalCta
        imageSrc={images.funded.src}
        title="Building with Vault?"
        description="Contact recruiting with your experience. Borrowers and partners start with Apply or Partner Application."
      />
    </>
  );
}
