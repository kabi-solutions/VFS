import type { Metadata } from "next";
import Link from "next/link";
import { UpdatePasswordForm } from "@/components/marketing/UpdatePasswordForm";
import { FinalCta, PageHero, SoftStage } from "@/components/marketing/page";
import { images } from "@/lib/marketing/images";

export const metadata: Metadata = {
  title: "Update password | Vector by Vault",
  description: "Choose a new password for your Vector by Vault client login.",
};

export default function UpdatePasswordPage() {
  return (
    <>
      <PageHero
        eyebrow="Vector by Vault"
        title="Choose a new password"
        description="Open this page from your reset email link, then set a password you will use on Client Login."
        image={images.capital}
        primaryCta={{ href: "/login", label: "Client login" }}
        secondaryCta={{ href: "/forgot-password", label: "Request another link" }}
      />
      <SoftStage src={images.plans.src}>
        <div className="mx-auto max-w-[28rem]">
          <UpdatePasswordForm />
        </div>
        <p className="mx-auto mt-8 max-w-[36rem] text-center text-[0.9375rem] text-steel">
          Need help?{" "}
          <Link href="/contact" className="font-medium text-green hover:text-green-hover">
            Contact Vault
          </Link>
        </p>
      </SoftStage>
      <FinalCta
        imageSrc={images.funded.src}
        title="Password updated?"
        description="Sign in to Vector by Vault to continue your file."
        primaryHref="/login"
        primaryLabel="Client login"
        secondaryHref="/contact"
        secondaryLabel="Contact Vault"
      />
    </>
  );
}
