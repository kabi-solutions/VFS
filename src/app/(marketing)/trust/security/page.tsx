import type { Metadata } from "next";
import {
  CheckList,
  FinalCta,
  PageHero,
  RelatedLinks,
  SoftStage,
  VisualSplit,
} from "@/components/marketing/page";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Security & Data Protection",
  description:
    "Vault’s operating security model: role-based access, audited lifecycle history, and how borrower and partner data is handled.",
};

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Trust"
        title="Security & data protection."
        description="Access is role-scoped. Status history is retained. Security language here describes the operating model — not a substitute for a formal security questionnaire."
        image={images.capital}
        secondaryCta={{ href: "/contact", label: "Contact Vault" }}
      />

      <VisualSplit
        title="Access model"
        body="Borrowers, Vault operators, processors, lenders, and escrow each see what their role requires. Organization assignment binds users to the firms active on a file."
        image={images.meeting}
        tone="paper"
        greenAccent="edge"
      >
        <CheckList
          items={[
            "Borrower portal scoped to their applications",
            "Processor access tied to assigned processor org",
            "Lender visibility for capital partners on relevant files",
            "Escrow access for closing coordination",
          ]}
        />
      </VisualSplit>

      <VisualSplit
        title="Audit trail"
        body="Lifecycle status is not overwritten in silence. Gates, info-requested loops, and funding outcomes remain on the record for operational review and partner diligence."
        image={images.documents}
        reverse
        greenAccent="corner"
      >
        <CheckList
          items={[
            "Published status sequence from application to funded or denied",
            "Info-requested tagged to the originating stage",
            "Timestamps on funded and denied outcomes",
            "Attribution retained for reporting on funded loans",
          ]}
        />
      </VisualSplit>

      <VisualSplit
        title="Data handling"
        body="Application, document, and contact data exist to originate and service credit files, run partner diligence, and meet operational and legal obligations. Marketing pages do not publish borrower documents. Formal privacy language lives under Legal when counsel finalizes copy."
        image={images.plans}
        tone="paper"
        greenAccent="edge"
      >
        <CheckList
          items={[
            "Collect what the file needs — property, entity, identity, and strategy context",
            "Limit portal visibility by role and organization assignment",
            "Retain lifecycle history so status changes stay reviewable",
            "Route security questionnaires through Contact until attestations are published",
          ]}
        />
      </VisualSplit>

      <SoftStage src={images.plans.src}>
        <div className="mx-auto max-w-[40rem] text-center">
          <h2 className="headline-lg text-balance">Built for operational diligence</h2>
          <p className="body-lg mt-5">
            Formal SOC or infrastructure attestations are shared on request through Contact. This
            page describes access controls, audit posture, and data handling for Vector by Vault —
            request the security questionnaire pack when your diligence checklist requires it.
          </p>
        </div>
      </SoftStage>

      <SoftStage src={images.atrium.src}>
        <RelatedLinks
          title="Related"
          links={[
            {
              href: "/trust/licensing",
              label: "Licensing & Compliance",
              body: "How to request Vault’s compliance pack.",
            },
            {
              href: "/trust/legal",
              label: "Legal",
              body: "Privacy, Terms, and lending disclosure outlines.",
            },
            {
              href: "/capital-partners/deployment",
              label: "How Deployment Works",
              body: "Lifecycle gates capital partners diligence.",
            },
          ]}
        />
      </SoftStage>

      <FinalCta
        imageSrc={images.funded.src}
        title="Need a security questionnaire answered?"
        description="Contact Vault with your diligence scope. Borrower files start with Apply."
        primaryHref="/contact"
        primaryLabel="Contact Vault"
        secondaryHref="/apply"
        secondaryLabel="Apply Now"
      />
    </>
  );
}
