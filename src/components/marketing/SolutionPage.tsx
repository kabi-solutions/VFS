import { QualificationBox } from "@/components/marketing/QualificationBox";
import {
  CheckList,
  FinalCta,
  PageHero,
  RelatedLinks,
  Section,
  SoftStage,
  VisualSplit,
} from "@/components/marketing/page";
import { JsonLd } from "@/components/seo/JsonLd";
import { CTA_PRIMARY, CTA_SECONDARY, CTA_TERTIARY } from "@/lib/config/ctas";
import { fundingSpeedClaim } from "@/lib/config/claims";
import { solutions, type SolutionSlug } from "@/lib/marketing/solutions";
import { images } from "@/lib/marketing/images";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";

function getServiceJsonLd(slug: SolutionSlug) {
  const s = solutions[slug];
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: s.name,
    description: s.description,
    url: `${SITE_URL}${s.href}`,
    provider: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
    areaServed: "US",
    serviceType: "Private real estate lending",
  };
}

export function SolutionPage({ slug }: { slug: SolutionSlug }) {
  const s = solutions[slug];
  const related = s.related.map((id) => ({
    href: solutions[id].href,
    label: solutions[id].name,
    body: solutions[id].headline,
  }));

  return (
    <>
      <JsonLd data={getServiceJsonLd(slug)} />

      <PageHero
        eyebrow={s.eyebrow}
        title={s.headline}
        description={s.description}
        primaryCta={{ href: CTA_PRIMARY.href, label: CTA_PRIMARY.label, shine: true }}
        secondaryCta={{ href: CTA_SECONDARY.href, label: CTA_SECONDARY.label }}
        image={s.image}
      />

      <Section>
        <div className="mx-auto max-w-[40rem]">
          <QualificationBox compact />
        </div>
      </Section>

      <VisualSplit
        title="Who this product is for"
        image={s.image}
        tone="paper"
        greenAccent="edge"
      >
        <CheckList items={s.whoFor} />
        <div className="mt-10">
          <h3 className="text-[1.25rem] font-semibold tracking-[-0.02em] text-ink">
            Who this is not for
          </h3>
          <p className="body-lg mt-4">{s.whoNotFor}</p>
          <p className="mt-6 text-[0.9375rem] leading-relaxed text-steel">
            {fundingSpeedClaim()}
          </p>
        </div>
      </VisualSplit>

      <VisualSplit
        title="How this structure differs"
        image={images.atrium}
        reverse
        greenAccent="corner"
      >
        <CheckList items={s.differentiators} />
        <div className="mt-10">
          <h3 className="text-[1.25rem] font-semibold tracking-[-0.02em] text-ink">
            Prefer a conversation?
          </h3>
          <p className="body-lg mt-4">
            Talk to Vault when the deal needs context before a file — or check fit in four fields
            first.
          </p>
          <p className="mt-4">
            <a href={CTA_TERTIARY.href} className="font-medium text-green hover:text-green-hover">
              {CTA_TERTIARY.label}
            </a>
          </p>
        </div>
      </VisualSplit>

      <SoftStage src={s.image.src}>
        <div className="mx-auto max-w-[40rem] text-center">
          <h2 className="headline-lg text-balance">{s.processTitle}</h2>
          <p className="body-lg mt-5">{s.processBody}</p>
        </div>
        <div className="mx-auto mt-10 max-w-[36rem] rounded-[2rem] bg-white/95 px-8 py-8 shadow-[0_20px_60px_rgba(0,0,0,0.06)]">
          <CheckList items={s.processPoints} />
        </div>
      </SoftStage>

      <VisualSplit
        title="Documents typically requested"
        body={`Exact checklists appear in the borrower portal after you start a file. The list below reflects materials commonly needed to move a ${s.name.toLowerCase()} file through package and underwriting.`}
        image={images.documents}
        tone="paper"
        reverse
        greenAccent="edge"
      >
        <CheckList items={s.documents} />
      </VisualSplit>

      <SoftStage src={images.plans.src}>
        <div className="mx-auto max-w-[40rem]">
          <h2 className="headline-lg text-balance text-center">{s.name} FAQs</h2>
          <p className="body-lg mt-5 text-center">
            Short answers for search and diligence. Terms stay deal-specific after you submit.
          </p>
          <dl className="mt-10 divide-y divide-line border-y border-line rounded-[1.5rem] bg-white/95 px-6 shadow-[0_16px_50px_rgba(0,0,0,0.05)] sm:px-8">
            {s.faqs.map((faq) => (
              <div key={faq.question} className="py-7">
                <dt className="text-[1.0625rem] font-semibold tracking-[-0.02em] text-ink">
                  {faq.question}
                </dt>
                <dd className="body-md mt-3">{faq.answer}</dd>
              </div>
            ))}
          </dl>
        </div>
      </SoftStage>

      <Section tone="mist">
        <RelatedLinks title="Related solutions" links={related} />
      </Section>

      <FinalCta
        imageSrc={images.funded.src}
        primaryLabel={CTA_PRIMARY.label}
        secondaryHref={CTA_SECONDARY.href}
        secondaryLabel={CTA_SECONDARY.label}
      />
    </>
  );
}
