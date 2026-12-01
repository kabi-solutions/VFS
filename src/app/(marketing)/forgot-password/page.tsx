import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/marketing/ForgotPasswordForm";
import { FinalCta, PageHero, SoftStage } from "@/components/marketing/page";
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
      <SoftStage src={images.plans.src}>
        <div className="mx-auto max-w-[28rem]">
          <div className="rounded-[2rem] bg-white/95 px-6 py-8 shadow-[0_20px_60px_rgba(0,0,0,0.06)] sm:px-8">
            <ForgotPasswordForm />
          </div>
        </div>
        <p className="mx-auto mt-10 max-w-[36rem] text-center text-[0.9375rem] text-steel">
          Remembered it?{" "}
          <Link href="/login" className="font-medium text-green hover:text-green-hover">
            Client login
          </Link>
        </p>
      </SoftStage>
      <FinalCta
        imageSrc={images.funded.src}
        title="Need a new portal?"
        description="Apply creates Vector by Vault access for borrowers starting a file."
        primaryHref="/apply"
        primaryLabel="Apply Now"
        secondaryHref="/login"
        secondaryLabel="Back to login"
      />
    </>
  );
}
