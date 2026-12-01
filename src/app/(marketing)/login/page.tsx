import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/marketing/LoginForm";
import {
  CheckList,
  FinalCta,
  PageHero,
  SoftStage,
  VisualSplit,
} from "@/components/marketing/page";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Client Login | Vector by Vault",
  description:
    "Sign in to Vector by Vault with the email and password from your Apply confirmation.",
};

export default function LoginPage() {
  return (
    <>
      <PageHero
        eyebrow="Vector by Vault"
        title="Client login"
        description="Sign in with the email and portal password from your Apply confirmation. No magic-link email required."
        image={images.capital}
        primaryCta={{ href: "/apply", label: "Apply Now", shine: true }}
        secondaryCta={{ href: "/contact", label: "Contact Vault" }}
      />

      <SoftStage src={images.plans.src}>
        <div className="mx-auto max-w-[28rem]">
          <div className="rounded-[2rem] bg-white/95 px-6 py-8 shadow-[0_20px_60px_rgba(0,0,0,0.06)] sm:px-8">
            <LoginForm />
          </div>
        </div>
        <p className="mx-auto mt-10 max-w-[36rem] text-center text-[0.9375rem] text-steel">
          New to Vault?{" "}
          <Link href="/apply" className="font-medium text-green hover:text-green-hover">
            Apply
          </Link>{" "}
          creates your Vector by Vault account and file record.
        </p>
      </SoftStage>

      <VisualSplit
        title="Who logs in"
        body="Borrowers use email + password after Apply. Brokers use role-scoped access once their organizations are activated."
        image={images.documents}
        tone="paper"
        greenAccent="edge"
      >
        <CheckList
          items={[
            "Borrowers — applications, documents, info requests, and status after Apply",
            "Brokers / correspondents — files originated through approved referral channels",
            "Vault operators, processors, and escrow — internal roles for diligence and closing",
          ]}
        />
      </VisualSplit>

      <VisualSplit
        title="Security note"
        body="Do not share credentials. Vault will never ask for your password by email. Use Client Login with the portal password shown after Apply (or the one you chose during Apply). Lost it? Use Forgot password on the login form."
        image={images.meeting}
        reverse
        greenAccent="corner"
      >
        <p className="text-[0.9375rem] leading-relaxed text-steel">
          Read more under{" "}
          <Link href="/trust/security" className="font-medium text-green hover:text-green-hover">
            Security & Data Protection
          </Link>
          .
        </p>
      </VisualSplit>

      <SoftStage src={images.atrium.src}>
        <div className="mx-auto max-w-[40rem] text-center">
          <h2 className="headline-lg text-balance">No portal yet?</h2>
          <p className="body-lg mt-5">
            Borrowers start with Apply. Contact Vault if you need access restored for an existing
            file.
          </p>
          <p className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[0.9375rem]">
            <Link href="/apply" className="font-medium text-green hover:text-green-hover">
              Apply Now
            </Link>
            <Link href="/contact" className="font-medium text-green hover:text-green-hover">
              Contact Vault
            </Link>
          </p>
        </div>
      </SoftStage>

      <FinalCta
        imageSrc={images.funded.src}
        title="Starting a new file?"
        description="Apply creates portal access so you can finish documents and track status."
        primaryHref="/apply"
        primaryLabel="Apply Now"
        secondaryHref="/screener"
        secondaryLabel="Check deal fit"
      />
    </>
  );
}
