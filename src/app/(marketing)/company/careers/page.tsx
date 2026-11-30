import type { Metadata } from "next";
import { CheckList, FinalCta, PageHero, RelatedLinks, Section, SoftStage } from "@/components/marketing/page";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Careers",
  description:
    "Careers at Vault Financial Services — private lending operations, credit, and capital markets. Openings are confirmed through Contact.",
};

const teams = [
  { title: "Operations / loan processing", summary: "Package intake, info-requested loops, and condition tracking across the published loan lifecycle." },
  { title: "Credit / underwriting", summary: "Investor real estate credit files — private money, bridge, rehab, and DSCR — with clear condition ownership." },
  { title: "Capital markets", summary: "Partner diligence, organization review, and deployment reporting for capital partners." },
] as const;

export default function CareersPage() {
  return (
    <>
      <PageHero eyebrow="Company" title="Careers" description="Join a private lending team built around file quality, audited process, and institutional plain English — not invented rate tables." primaryCta={{ href: "/contact", label: "Contact recruiting" }} secondaryCta={{ href: "/company/about", label: "About Vault" }} image={images.capital} />
      <SoftStage src={images.plans.src}>
        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <h2 className="headline-lg max-w-[14ch] text-balance text-ink">How we work together</h2>
            <p className="body-lg mt-5">Roles sit on a shared lifecycle. Processors, underwriters, and capital markets share one system of record for status, documents, and conditions.</p>
          </div>
          <CheckList items={[
            "Published stages with retained status history",
            "Clear ownership of conditions and info requests",
            "Borrower and partner portals that outlast a single email thread",
            "Compliance-minded copy — no fake metrics in marketing work",
          ]} />
        </div>
      </SoftStage>
      <Section>
        <div className="mx-auto max-w-[36rem] text-center">
          <h2 className="headline-lg text-balance">Teams we hire for</h2>
          <p className="body-lg mt-5">Current openings are confirmed through Contact — we do not invent ATS postings or headcount on this page. Share your background and the seat you want to fill.</p>
        </div>
        <ul className="mx-auto mt-12 max-w-[40rem] divide-y divide-line border-y border-line">
          {teams.map((team) => (
            <li key={team.title} className="py-7">
              <p className="text-[1.1875rem] font-semibold tracking-[-0.02em] text-ink">{team.title}</p>
              <p className="mt-2 text-[1.0625rem] leading-relaxed text-steel">{team.summary}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Section tone="paper">
        <RelatedLinks title="Related" links={[
          { href: "/contact", label: "Contact recruiting", body: "Send your background — we confirm live openings directly." },
          { href: "/company/about", label: "About Vault", body: "Southern Nevada roots and national operating model." },
          { href: "/company/leadership", label: "Leadership", body: "Seats accountable for credit and operations." },
          { href: "/trust/security", label: "Security", body: "How Vector by Vault handles access and audit." },
        ]} />
      </Section>
      <FinalCta imageSrc={images.funded.src} title="Building with Vault?" description="Contact recruiting with your experience. Borrowers and partners start with Apply or Partner Application." />
    </>
  );
}
