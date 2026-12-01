import type { Metadata } from "next";
import {
  FinalCta,
  PageHero,
  RelatedLinks,
  SoftStage,
  VisualSplit,
} from "@/components/marketing/page";
import { BrandImage } from "@/components/marketing/BrandImage";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Leadership",
  description:
    "Leadership at Vault Financial Services — institutional private lending for real estate investors.",
};

const seats = [
  {
    title: "Credit & underwriting",
    body: "Owns underwriting policy, condition discipline, and file quality from package through clear to close.",
    image: images.documents,
  },
  {
    title: "Capital markets",
    body: "Coordinates capital partner relationships, deployment reporting, and diligence readiness for new partner organizations.",
    image: images.meeting,
  },
  {
    title: "Operations",
    body: "Runs processor routing, document workflows, and the audited lifecycle borrowers see in Vector by Vault.",
    image: images.plans,
  },
  {
    title: "Executive oversight",
    body: "Sets credit posture and operating standards across originations, underwriting, and capital partnership diligence.",
    image: images.capital,
  },
] as const;

export default function LeadershipPage() {
  return (
    <>
      <PageHero
        eyebrow="Company"
        title="Leadership"
        description="Accountable seats for credit quality, operating discipline, and capital partnership diligence at Vault."
        primaryCta={{ href: "/company/about", label: "Our story" }}
        secondaryCta={{ href: "/contact", label: "Contact Vault" }}
        image={images.plans}
      />

      <VisualSplit
        title="Accountable leadership"
        body="Named bios and headshots are shared on request for diligence. Public pages describe the seats accountable for file quality — not invented personal branding."
        image={images.meeting}
        tone="paper"
        greenAccent="edge"
      />

      <section className="bg-white">
        <div className="mx-auto max-w-[1080px] px-6 py-[var(--spacing-section)] lg:px-8">
          <ul className="grid gap-5 sm:grid-cols-2">
            {seats.map((seat) => (
              <li
                key={seat.title}
                className="overflow-hidden rounded-[1.75rem] bg-paper ring-1 ring-black/[0.04]"
              >
                <div className="relative aspect-[16/9]">
                  <BrandImage
                    src={seat.image.src}
                    alt={seat.image.alt}
                    greenAccent="corner"
                    className="absolute inset-0"
                    sizes="(max-width: 640px) 100vw, 50vw"
                  />
                </div>
                <div className="px-6 py-7 sm:px-8">
                  <p className="text-[1.25rem] font-semibold tracking-[-0.02em] text-ink">
                    {seat.title}
                  </p>
                  <p className="mt-3 text-[1.0625rem] leading-relaxed text-steel">{seat.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <SoftStage src={images.capital.src}>
        <div className="mx-auto max-w-[34rem] text-center">
          <h2 className="headline-lg text-balance text-ink">Credit and operations in one system</h2>
          <p className="body-lg mt-5">
            Leadership is measured by file quality — published stages, retained history, and clear
            ownership from application through funding. Request a diligence pack via Contact for
            partner-facing bios.
          </p>
        </div>
      </SoftStage>

      <SoftStage src={images.atrium.src}>
        <RelatedLinks
          title="Related"
          links={[
            {
              href: "/company/about",
              label: "About Vault",
              body: "Southern Nevada roots and national operating model.",
            },
            {
              href: "/contact",
              label: "Contact",
              body: "Request leadership bios or partner diligence materials.",
            },
            {
              href: "/capital-partners",
              label: "Capital partners",
              body: "Deploy capital into Vault-originated credit.",
            },
            {
              href: "/trust/licensing",
              label: "Licensing",
              body: "Request the compliance pack — no invented license IDs.",
            },
          ]}
        />
      </SoftStage>

      <FinalCta
        imageSrc={images.funded.src}
        title="Ready to put a file in motion?"
        description="Apply creates your borrower portal so documents and status live in one audited trail."
      />
    </>
  );
}
