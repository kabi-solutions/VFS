import type { Metadata } from "next";
import { FinalCta, PageHero, RelatedLinks, Section, SoftStage } from "@/components/marketing/page";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Leadership",
  description:
    "Leadership at Vault Financial Services — institutional private lending for real estate investors.",
};

const seats = [
  { title: "Credit & underwriting", body: "Owns underwriting policy, condition discipline, and file quality from package through clear to close." },
  { title: "Capital markets", body: "Coordinates capital partner relationships, deployment reporting, and diligence readiness for new partner organizations." },
  { title: "Operations", body: "Runs processor routing, document workflows, and the audited lifecycle borrowers see in Vector by Vault." },
  { title: "Executive oversight", body: "Sets credit posture and operating standards across originations, underwriting, and capital partnership diligence." },
] as const;

export default function LeadershipPage() {
  return (
    <>
      <PageHero eyebrow="Company" title="Leadership" description="Accountable seats for credit quality, operating discipline, and capital partnership diligence at Vault." primaryCta={{ href: "/company/about", label: "Our story" }} secondaryCta={{ href: "/contact", label: "Contact Vault" }} image={images.plans} />
      <Section>
        <div className="mx-auto max-w-[36rem] text-center">
          <h2 className="headline-lg text-balance">Accountable leadership</h2>
          <p className="body-lg mt-5">Named bios and headshots are shared on request for diligence. Public pages describe the seats accountable for file quality — not invented personal branding.</p>
        </div>
        <ul className="mt-14 grid gap-8 sm:grid-cols-2">
          {seats.map((seat) => (
            <li key={seat.title} className="rounded-[1.5rem] bg-paper/80 px-6 py-7 sm:px-8">
              <p className="text-[1.25rem] font-semibold tracking-[-0.02em] text-ink">{seat.title}</p>
              <p className="mt-3 text-[1.0625rem] leading-relaxed text-steel">{seat.body}</p>
            </li>
          ))}
        </ul>
      </Section>
      <SoftStage src={images.capital.src}>
        <div className="mx-auto max-w-[34rem] text-center">
          <h2 className="headline-lg text-balance text-ink">Credit and operations in one system</h2>
          <p className="body-lg mt-5">Leadership is measured by file quality — published stages, retained history, and clear ownership from application through funding. Request a diligence pack via Contact for partner-facing bios.</p>
        </div>
      </SoftStage>
      <Section tone="paper">
        <RelatedLinks title="Related" links={[
          { href: "/company/about", label: "About Vault", body: "Southern Nevada roots and national operating model." },
          { href: "/contact", label: "Contact", body: "Request leadership bios or partner diligence materials." },
          { href: "/capital-partners", label: "Capital partners", body: "Deploy capital into Vault-originated credit." },
          { href: "/trust/licensing", label: "Licensing", body: "Request the compliance pack — no invented license IDs." },
        ]} />
      </Section>
      <FinalCta imageSrc={images.funded.src} title="Ready to put a file in motion?" description="Apply creates your borrower portal so documents and status live in one audited trail." />
    </>
  );
}
