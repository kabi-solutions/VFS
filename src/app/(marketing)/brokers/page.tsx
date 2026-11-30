import type { Metadata } from "next";
import { BrokerReferralForm } from "@/components/marketing/BrokerReferralForm";
import { FinalCta, PageHero } from "@/components/marketing/page";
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
      />
      <section id="refer" className="bg-paper py-16 lg:py-20">
        <div className="mx-auto max-w-[720px] px-6 lg:px-8">
          <BrokerReferralForm />
        </div>
      </section>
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
