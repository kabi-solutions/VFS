import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  CheckList,
  FinalCta,
  PageHero,
  RelatedLinks,
  SoftStage,
  VisualSplit,
} from "@/components/marketing/page";
import { images } from "@/lib/marketing/images";
import { getStateBySlug, starterStates } from "@/lib/marketing/states";

export function generateStaticParams() {
  return starterStates.map((s) => ({ state: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ state: string }>;
}): Promise<Metadata> {
  const { state: slug } = await params;
  const state = getStateBySlug(slug);
  if (!state) {
    return { title: "Market" };
  }
  return {
    title: `${state.name} Lending`,
    description: `Private lending context for investors in ${state.name}. ${state.blurb}`,
  };
}

export default async function StateLocationPage({
  params,
}: {
  params: Promise<{ state: string }>;
}) {
  const { state: slug } = await params;
  const state = getStateBySlug(slug);
  if (!state) notFound();

  return (
    <>
      <PageHero
        eyebrow={`${state.abbr} · Markets`}
        title={`${state.name} investor lending`}
        description={`${state.blurb} Vault evaluates files against product fit and market coverage — not a promise that every structure is available in every county.`}
        primaryCta={{ href: "/apply", label: "Apply Now", shine: true }}
        secondaryCta={{ href: "/contact", label: "Contact Vault" }}
        image={images.neighborhood}
      />

      <VisualSplit
        title={`Products discussed in ${state.name}`}
        body={`Availability is confirmed during review. Qualitatively, investors in ${state.name} typically inquire about the structures below. Terms stay deal-specific — Vault does not publish rate or LTV tables on state pages.`}
        image={images.courtyard}
        tone="paper"
        greenAccent="edge"
      >
        <CheckList
          items={[
            "Private money and hard-money structures for acquisition",
            "Rehab / fix-and-flip credit when renovation scope is defined",
            "Bridge holds with a clear exit into sale or refinance",
            "Ground-up construction with milestone draws where the project fits",
            "DSCR / non-QM rental credit when property cash flow supports the file",
          ]}
        />
      </VisualSplit>

      <VisualSplit
        title="Process in this market"
        body="Same gated lifecycle as every Vault file — application through funding — with portal visibility for documents and status."
        image={images.documents}
        reverse
        greenAccent="corner"
      >
        <CheckList
          items={[
            "Start Apply to create borrower portal access for your entity",
            "Upload property, entity, and strategy documents when requested",
            "Respond to info-requested loops without restarting the file",
            "Track clear-to-close and funding gates in the portal",
          ]}
        />
      </VisualSplit>

      <SoftStage src={images.plans.src}>
        <div className="mx-auto max-w-[40rem] text-center">
          <h2 className="headline-lg text-balance">Licensing & coverage</h2>
          <p className="body-lg mt-5">
            Listing {state.name} as a starter market does not by itself mean Vault holds every
            license that may be required for every loan type in every locality. Request the
            compliance diligence pack via Contact or Trust — we do not invent NMLS or license IDs on
            marketing pages.
          </p>
        </div>
      </SoftStage>

      <SoftStage src={images.atrium.src}>
        <div className="mx-auto max-w-[40rem]">
          <h2 className="headline-lg text-balance text-center">{state.name} FAQs</h2>
          <dl className="mt-10 divide-y divide-line overflow-hidden rounded-[1.75rem] border border-line/60 bg-white/95 px-6 shadow-[0_16px_50px_rgba(0,0,0,0.05)] sm:px-8">
            <div className="py-7">
              <dt className="text-[1.0625rem] font-semibold tracking-[-0.02em] text-ink">
                Does a {state.name} page mean every product is available everywhere?
              </dt>
              <dd className="body-md mt-3">
                No. Product fit and coverage are confirmed on the file. County-level and structure
                constraints can apply even within a listed state.
              </dd>
            </div>
            <div className="py-7">
              <dt className="text-[1.0625rem] font-semibold tracking-[-0.02em] text-ink">
                Where do I find licensing IDs for {state.abbr}?
              </dt>
              <dd className="body-md mt-3">
                Licensing identifiers are not invented on marketing pages. Request materials via
                Contact or review Trust → Licensing when Vault publishes the compliance pack.
              </dd>
            </div>
            <div className="py-7">
              <dt className="text-[1.0625rem] font-semibold tracking-[-0.02em] text-ink">
                How do I start a {state.name} file?
              </dt>
              <dd className="body-md mt-3">
                Apply with property and borrower details. Portal access is created on submit so you
                can return with documents and track status.
              </dd>
            </div>
          </dl>
        </div>
      </SoftStage>

      <SoftStage src={images.skyline.src}>
        <RelatedLinks
          title="Next steps"
          links={[
            {
              href: "/locations",
              label: "All starter markets",
              body: "Return to the states index.",
            },
            {
              href: "/solutions/private-money",
              label: "Private Money",
              body: "Asset-based product overview.",
            },
            {
              href: "/resources/faqs",
              label: "FAQs",
              body: "Markets, documents, and portal.",
            },
          ]}
        />
      </SoftStage>

      <FinalCta
        imageSrc={images.funded.src}
        title={`Ready to submit a ${state.name} file?`}
        description="Apply creates your portal. Prefer a conversation first — Contact Vault with property and strategy context."
        secondaryHref="/contact"
        secondaryLabel="Contact Vault"
      />
    </>
  );
}
