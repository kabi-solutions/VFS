import type { Metadata } from "next";
import Link from "next/link";
import { PageHero, SoftStage, VisualSplit } from "@/components/marketing/page";
import { PartnerApplicationForm } from "@/components/marketing/PartnerApplicationForm";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Partner Application",
  description:
    "Submit a capital partner application to open a partnership diligence intake with Vault Financial Services.",
};

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Capital partners"
        title="Partner Application."
        description="Open a capital-partner diligence intake with Vault. This is partnership review — not a disposable lead form — so we can evaluate mandate fit, reporting needs, and deployment readiness."
        image={images.meeting}
        primaryCta={{
          href: "/capital-partners/deployment",
          label: "How Deployment Works",
          variant: "secondary",
        }}
        secondaryCta={{
          href: "/capital-partners",
          label: "Why Partner With Vault",
          variant: "secondary",
        }}
      />

      <VisualSplit
        title="What happens on submit."
        body="Contact details are used for partnership diligence and follow-up only. See Privacy under Trust for how Vault handles business contact information."
        image={images.documents}
        tone="paper"
        greenAccent="edge"
      >
        <ul className="space-y-4 text-[1.0625rem] leading-relaxed text-steel">
          <li>
            <span className="font-medium text-charcoal">Organization:</span> capital-partner record
            opened for your firm
          </li>
          <li>
            <span className="font-medium text-charcoal">Review:</span> Vault diligence before
            activation — not an automated approval email
          </li>
          <li>
            <span className="font-medium text-charcoal">Next step:</span> Follow-up on mandate fit,
            reporting, and deployment readiness
          </li>
        </ul>
      </VisualSplit>

      <SoftStage src={images.plans.src}>
        <div className="mx-auto max-w-[640px]">
          <div className="rounded-[2rem] bg-white/95 px-6 py-8 shadow-[0_20px_60px_rgba(0,0,0,0.06)] sm:px-8">
            <PartnerApplicationForm />
          </div>
        </div>
      </SoftStage>

      <SoftStage src={images.capital.src}>
        <p className="mx-auto max-w-[36rem] text-center text-[1.125rem] leading-relaxed text-steel">
          Prefer to review process first? See{" "}
          <Link
            href="/capital-partners/deployment"
            className="font-medium text-green hover:text-green-hover"
          >
            How Capital Deployment Works
          </Link>{" "}
          or{" "}
          <Link href="/trust/security" className="font-medium text-green hover:text-green-hover">
            Security &amp; Data Protection
          </Link>
          .
        </p>
      </SoftStage>
    </>
  );
}
