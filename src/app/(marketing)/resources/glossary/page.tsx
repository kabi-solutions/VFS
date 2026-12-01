import type { Metadata } from "next";
import {
  FinalCta,
  PageHero,
  RelatedLinks,
  SoftStage,
  VisualSplit,
} from "@/components/marketing/page";
import { glossaryTerms } from "@/lib/marketing/glossary";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Glossary",
  description:
    "Institutional plain-language definitions of private lending terms used across Vault products.",
};

export default function GlossaryPage() {
  return (
    <>
      <PageHero
        eyebrow="Resources"
        title="Lending glossary"
        description="Short definitions for terms you will see in applications, term sheets, and underwriting — written for operators, not jargon for its own sake."
        primaryCta={{ href: "/resources", label: "Learning Center" }}
        secondaryCta={{ href: "/apply", label: "Apply Now", shine: true }}
        image={images.privateMoney}
      />

      <VisualSplit
        eyebrow="Plain English"
        title="Terms you’ll see on the file"
        body="Use these definitions while you package a deal. Specific economics still follow diligence on the live application — we do not invent rates here."
        image={images.documents}
        tone="paper"
        greenAccent="edge"
      />

      <SoftStage src={images.plans.src}>
        <dl className="mx-auto max-w-[880px] divide-y divide-line overflow-hidden rounded-[1.75rem] border border-line/60 bg-white/95 shadow-[0_16px_50px_rgba(0,0,0,0.05)]">
          {glossaryTerms.map((item) => (
            <div
              key={item.term}
              className="grid gap-3 px-6 py-8 sm:grid-cols-[minmax(0,14rem)_1fr] sm:gap-10 sm:px-8"
            >
              <dt className="text-[1.0625rem] font-semibold tracking-[-0.02em] text-ink">
                {item.term}
              </dt>
              <dd className="body-md">{item.definition}</dd>
            </div>
          ))}
        </dl>
      </SoftStage>

      <SoftStage src={images.atrium.src} className="!bg-white">
        <RelatedLinks
          title="Keep learning"
          links={[
            {
              href: "/resources/guides/how-hard-money-works",
              label: "How Hard Money Works",
              body: "Structure and fit in plain English.",
            },
            {
              href: "/resources/faqs",
              label: "Expanded FAQs",
              body: "Borrower and partner questions without rate tables.",
            },
            {
              href: "/solutions/private-money",
              label: "Private Money",
              body: "Product page for asset-based credit.",
            },
          ]}
        />
      </SoftStage>

      <FinalCta imageSrc={images.plans.src} />
    </>
  );
}
