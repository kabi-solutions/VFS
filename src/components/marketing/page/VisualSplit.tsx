import type { ReactNode } from "react";
import { BrandImage } from "@/components/marketing/BrandImage";

type Tone = "white" | "paper" | "mist" | "ink";

/**
 * Two-column section: copy + BrandImage. Keeps marketing mid-pages from becoming
 * empty text bands while staying inside the Vault design system.
 */
export function VisualSplit({
  eyebrow,
  title,
  body,
  image,
  children,
  reverse = false,
  tone = "white",
  greenAccent = "corner",
}: {
  eyebrow?: string;
  title: string;
  body?: string;
  image: { src: string; alt: string };
  children?: ReactNode;
  reverse?: boolean;
  tone?: Tone;
  greenAccent?: "corner" | "edge" | "none";
}) {
  const tones: Record<Tone, string> = {
    white: "bg-white",
    paper: "bg-paper",
    mist: "bg-green-mist",
    ink: "bg-ink",
  };
  const dark = tone === "ink";

  return (
    <section className={tones[tone]}>
      <div className="mx-auto grid max-w-[1080px] items-center gap-10 px-6 py-[var(--spacing-section)] lg:grid-cols-2 lg:gap-14 lg:px-8">
        <div className={reverse ? "lg:order-2" : undefined}>
          {eyebrow ? (
            <p className={`text-[0.875rem] font-semibold ${dark ? "text-green" : "text-green"}`}>
              {eyebrow}
            </p>
          ) : null}
          <h2
            className={`headline-lg max-w-[14ch] text-balance ${
              eyebrow ? "mt-3" : ""
            } ${dark ? "text-white" : "text-ink"}`}
          >
            {title}
          </h2>
          {body ? (
            <p
              className={`mt-5 text-[1.125rem] leading-relaxed ${
                dark ? "text-white/70" : "text-steel"
              }`}
            >
              {body}
            </p>
          ) : null}
          {children ? <div className="mt-6">{children}</div> : null}
        </div>
        <div
          className={`relative aspect-[5/4] overflow-hidden rounded-[1.75rem] ${
            dark ? "bg-white/10" : "bg-green-mist"
          } ${reverse ? "lg:order-1" : ""}`}
        >
          <BrandImage
            src={image.src}
            alt={image.alt}
            greenAccent={greenAccent}
            className="absolute inset-0"
            sizes="(max-width: 1024px) 90vw, 480px"
          />
        </div>
      </div>
    </section>
  );
}
