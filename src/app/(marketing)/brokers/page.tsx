import type { Metadata } from "next";
import { BrokerReferralForm } from "@/components/marketing/BrokerReferralForm";
import {
  CheckList,
  FinalCta,
  PageHero,
  SoftStage,
  VisualSplit,
} from "@/components/marketing/page";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Broker & correspondent referrals",
  description:
    "Refer investor real estate files to Vault. Brokers and correspondents submit deals into the same audited Vector by Vault lifecycle — not a rate-shopping marketplace.",
};

export default function BrokersPage() {
  return (
    <>
      <PageHero
        eyebrow="Referral channel"
        title="Refer files into an audited private-credit path."
        description="Approved brokers and correspondents can introduce borrower deals without inventing rate sheets. Attribution stays on the file; status, conditions, and draws remain visible in Vector by Vault."
        primaryCta={{ href: "/brokers#refer", label: "Submit a referral" }}
        secondaryCta={{ href: "/apply", label: "Borrower Apply" }}
        image={images.meeting}
      />

      <VisualSplit
        eyebrow="How referrals work"
        title="Same lifecycle. Clear attribution."
        body="Broker-introduced files follow the published Vector by Vault stages — review, package, underwriting, clear to close, and funding — with referral ownership retained on the record."
        image={images.documents}
        tone="paper"
        greenAccent="edge"
      >
        <CheckList
          items={[
            "Introduce the borrower deal with property, loan intent, and contact details",
            "Vault opens the audited lifecycle — no parallel email trail required",
            "Borrower finishes package and status in the portal",
            "Referral attribution stays attached through funding",
          ]}
        />
      </VisualSplit>

      <SoftStage src={images.capital.src}>
        <div id="refer" className="mx-auto max-w-[720px]">
          <div className="mb-10 text-center">
            <h2 className="headline-lg text-balance text-ink">Submit a referral</h2>
            <p className="body-lg mt-4">
              Share the deal outline below. Vault routes fit without publishing rate sheets or
              inventing LTVs.
            </p>
          </div>
          <div className="rounded-[2rem] bg-white/95 px-6 py-8 shadow-[0_20px_60px_rgba(0,0,0,0.06)] sm:px-8">
            <BrokerReferralForm />
          </div>
        </div>
      </SoftStage>

      <FinalCta
        title="Have a live borrower ready?"
        description="Send them to Apply so portal access and package tracking start on day one."
        primaryHref="/apply"
        primaryLabel="Apply Now"
        secondaryHref="/screener"
        secondaryLabel="Deal screener"
        imageSrc={images.funded.src}
      />
    </>
  );
}
