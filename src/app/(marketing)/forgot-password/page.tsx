import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/marketing/ForgotPasswordForm";
import { PageHero, Section } from "@/components/marketing/page";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Forgot password | Vector by Vault",
  description: "Request a password reset link for your Vector by Vault client login.",
};

export default function ForgotPasswordPage() {
  return (
    <>
      <PageHero
        eyebrow="Vector by Vault"
        title="Reset your password"
        description="Enter the email from Apply. We’ll send a reset link when an account exists for that address."
        image={images.capital}
        primaryCta={{ href: "/login", label: "Back to login" }}
        secondaryCta={{ href: "/contact", label: "Contact Vault" }}
      />
      <Section tone="paper">
        <div className="mx-auto max-w-[28rem]">
          <ForgotPasswordForm />
        </div>
        <p className="mx-auto mt-10 max-w-[36rem] text-center text-[0.9375rem] text-steel">
          Remembered it?{" "}
          <Link href="/login" className="font-medium text-green hover:text-green-hover">
            Client login
          </Link>
        </p>
      </Section>
    </>
  );
}
