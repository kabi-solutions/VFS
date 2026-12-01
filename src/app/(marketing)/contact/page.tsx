import type { Metadata } from "next";
import { ContactForm } from "@/components/marketing/ContactForm";
import {
  FinalCta,
  PageHero,
  RelatedLinks,
  SoftStage,
  VisualSplit,
} from "@/components/marketing/page";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Connect with Vault Financial Services — borrower questions, media, recruiting, and general inquiries.",
};

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Connect"
        title="Contact Vault"
        description="Reach the team for file questions, partnership diligence, media, or recruiting. Product applications start on Apply."
        primaryCta={{ href: "/apply", label: "Apply Now", shine: true }}
        secondaryCta={{ href: "/company/about", label: "About Vault" }}
        image={images.plans}
      />

      <VisualSplit
        title="How to reach us"
        body="Use the form for general inquiries. Borrowers with a live file should prefer the portal once Apply creates access. Capital partners should use Partner Application for diligence intake."
        image={images.meeting}
        tone="paper"
        greenAccent="edge"
      >
        <dl className="space-y-4 border-t border-line pt-6 text-[0.9375rem]">
          <div>
            <dt className="font-medium text-charcoal">Headquarters</dt>
            <dd className="mt-1 text-steel">Las Vegas, Nevada · Southern Nevada</dd>
          </div>
          <div>
            <dt className="font-medium text-charcoal">Inquiries</dt>
            <dd className="mt-1 text-steel">
              Use the form on this page — we route borrower, partnership, media, and recruiting
              messages from one intake.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-charcoal">Diligence pack</dt>
            <dd className="mt-1 text-steel">
              Request licensing or security questionnaires through this form or Partner Application —
              we do not publish license IDs on marketing pages.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-charcoal">Hours</dt>
            <dd className="mt-1 text-steel">Weekdays · business hours Pacific</dd>
          </div>
        </dl>
      </VisualSplit>

      <SoftStage src={images.plans.src}>
        <div className="mx-auto max-w-[720px]">
          <div className="mb-8 text-center">
            <h2 className="headline-lg text-balance text-ink">Send a message</h2>
            <p className="body-lg mt-4">We route every inquiry from one intake.</p>
          </div>
          <div className="rounded-[2rem] bg-white/95 px-6 py-8 shadow-[0_20px_60px_rgba(0,0,0,0.06)] sm:px-8">
            <ContactForm />
          </div>
        </div>
      </SoftStage>

      <SoftStage src={images.capital.src}>
        <div className="mx-auto max-w-[34rem] text-center">
          <h2 className="headline-lg text-balance text-ink">Prefer a structured intake?</h2>
          <p className="body-lg mt-5">
            Borrowers: start Apply. Capital partners: submit a Partner Application to create a pending
            organization for diligence.
          </p>
        </div>
      </SoftStage>

      <SoftStage src={images.atrium.src}>
        <RelatedLinks
          title="Related"
          links={[
            {
              href: "/apply",
              label: "Apply",
              body: "Create your borrower portal and start a file.",
            },
            {
              href: "/capital-partners/apply",
              label: "Partner Application",
              body: "Pending capital_partner organization for diligence.",
            },
            {
              href: "/company/press",
              label: "Press & Media",
              body: "Media kit requests and approved coverage.",
            },
            {
              href: "/locations",
              label: "Locations",
              body: "Starter markets and state pages.",
            },
          ]}
        />
      </SoftStage>

      <FinalCta
        imageSrc={images.funded.src}
        title="Ready to submit a file?"
        description="Apply creates your borrower portal so you can return, update documents, and track status across the lifecycle."
      />
    </>
  );
}
