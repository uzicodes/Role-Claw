"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

function Reveal({ children, className = "", delay = 0 }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;

    if (!element) {
      return;
    }

    if (!("IntersectionObserver" in window)) {
      const frame = requestAnimationFrame(() => setIsVisible(true));
      return () => cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.2 },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`pipeline-reveal ${isVisible ? "is-visible" : ""} ${className}`}
      style={{ transitionDelay: isVisible ? `${delay}ms` : "0ms" }}
    >
      {children}
    </div>
  );
}

function DownConnector() {
  return (
    <Reveal className="flex h-12 items-center justify-center">
      <svg
        aria-hidden="true"
        className="h-full w-8 overflow-visible"
        fill="none"
        viewBox="0 0 32 48"
      >
        <path className="pipeline-line" d="M 16 2 V 40" pathLength={1} />
        <path
          className="pipeline-line"
          d="M 10 34 L 16 40 L 22 34"
          pathLength={1}
        />
      </svg>
    </Reveal>
  );
}

function ForkConnector() {
  return (
    <Reveal className="flex h-10 items-center justify-center">
      <svg
        aria-hidden="true"
        className="h-full w-full overflow-visible"
        fill="none"
        preserveAspectRatio="none"
        viewBox="0 0 100 40"
      >
        <path
          className="pipeline-line"
          d="M 50 0 V 10 H 25 V 34"
          pathLength={1}
        />
        <path
          className="pipeline-line"
          d="M 50 10 H 75 V 34"
          pathLength={1}
        />
        <path
          className="pipeline-line"
          d="M 24.4 29 L 25 34 L 25.6 29"
          pathLength={1}
        />
        <path
          className="pipeline-line"
          d="M 74.4 29 L 75 34 L 75.6 29"
          pathLength={1}
        />
      </svg>
    </Reveal>
  );
}

function MergeConnector() {
  return (
    <Reveal className="mx-4 flex h-10 items-center justify-center sm:mx-6">
      <svg
        aria-hidden="true"
        className="h-full w-full overflow-visible"
        fill="none"
        preserveAspectRatio="none"
        viewBox="0 0 100 40"
      >
        <path
          className="pipeline-line"
          d="M 25 0 V 13 H 50 V 34"
          pathLength={1}
        />
        <path
          className="pipeline-line"
          d="M 75 0 V 13 H 50"
          pathLength={1}
        />
        <path
          className="pipeline-line"
          d="M 49.4 29 L 50 34 L 50.6 29"
          pathLength={1}
        />
      </svg>
    </Reveal>
  );
}

function StageHeading({
  number,
  light,
  children,
}: {
  number: string;
  light: boolean;
  children: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <span className="font-mono text-xs font-semibold tracking-widest text-[#55DD4A]">
        {number}
      </span>
      <span className={`h-px flex-1 ${light ? "bg-[#00403A]/10" : "bg-white/10"}`} />
      <span
        className={`font-mono text-[10px] uppercase tracking-[0.16em] ${
          light ? "text-[#00403A]/45" : "text-white/45"
        }`}
      >
        {children}
      </span>
    </div>
  );
}

function ProviderPill({
  children,
  light,
}: {
  children: ReactNode;
  light: boolean;
}) {
  return (
    <span
      className={`rounded-lg border px-2.5 py-1.5 text-xs ${
        light
          ? "border-[#00403A]/10 bg-[#00403A]/[0.03] text-[#00403A]/75"
          : "border-white/10 bg-white/[0.04] text-white/75"
      }`}
    >
      {children}
    </span>
  );
}

export default function HowItWorksSection({
  theme = "dark",
}: {
  theme?: "dark" | "light";
}) {
  const light = theme === "light";
  const surfaceClass = light
    ? "border-[#00403A]/15 bg-white/50 shadow-sm shadow-[#00403A]/[0.04]"
    : "border-white/10 bg-[#073B34]/80 shadow-[0_20px_60px_rgba(0,0,0,0.18)]";
  const mutedTextClass = light ? "text-[#00403A]/70" : "text-white/60";
  const providers = ["Greenhouse", "Lever", "Ashby", "Workable"];
  const aiProviders = ["OpenRouter", "Gemini", "OpenAI", "DeepSeek"];

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className={`relative isolate scroll-mt-20 overflow-hidden border-t px-5 sm:px-8 ${
        light
          ? "border-[#00403A]/10 bg-[#F3EDE4] py-16 text-[#00403A] sm:py-24"
          : "border-white/[0.08] bg-[#00403A] py-20 text-[#F3EDE4] sm:py-28"
      }`}
    >
      {!light && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_0%,rgba(85,221,74,0.10),transparent_58%)]"
        />
      )}
      <div className="mx-auto max-w-3xl">
        <header className="mx-auto mb-10 max-w-2xl text-center sm:mb-12">
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 font-mono text-xs font-semibold uppercase tracking-widest ${
              light
                ? "border-[#00403A]/20 bg-[#00403A]/5 text-[#00403A]"
                : "border-[#55DD4A]/20 bg-[#55DD4A]/[0.07] text-[#9AF293]"
            }`}
          >
            How RoleRadar works
          </span>
          <h2
            id="how-it-works-heading"
            className="mt-4 text-3xl font-black tracking-tight [-webkit-text-stroke:0.75px_currentColor] sm:text-4xl"
          >
            FROM PORTALS TO YOUR INBOX
          </h2>
          <p className={`mx-auto mt-3 max-w-xl text-sm leading-relaxed sm:text-base ${mutedTextClass}`}>
            A simple daily pipeline, with optional AI matching.
          </p>
        </header>

        <div className="space-y-0">
          <Reveal>
            <article
              className={`rounded-2xl border p-5 backdrop-blur-sm sm:p-6 ${surfaceClass}`}
            >
              <StageHeading number="01" light={light}>
                ATS Crawl
              </StageHeading>
              <h3 className="text-lg font-semibold">Find fresh roles</h3>
              <p className={`mt-2 text-sm leading-6 ${mutedTextClass}`}>
                Daily scans across supported job boards.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {providers.map((provider) => (
                  <ProviderPill key={provider} light={light}>
                    {provider}
                  </ProviderPill>
                ))}
              </div>
              <span
                className={`mt-4 inline-flex rounded-full border px-2.5 py-1 font-mono text-[10px] ${
                  light
                    ? "border-[#55DD4A]/30 bg-[#55DD4A]/10 text-[#287D28]"
                    : "border-[#55DD4A]/20 bg-[#55DD4A]/10 text-[#9AF293]"
                }`}
              >
                Normalized job description URLs
              </span>
            </article>
          </Reveal>

          <DownConnector />

          <Reveal delay={80}>
            <article
              className={`rounded-2xl border p-5 backdrop-blur-sm sm:p-6 ${surfaceClass}`}
            >
              <StageHeading number="02" light={light}>
                Account & BYOK
              </StageHeading>
              <h3 className="text-lg font-semibold">Sign up, add a key if you like</h3>
              <p className={`mt-2 text-sm leading-6 ${mutedTextClass}`}>
                Clerk account; AI key is optional.
              </p>
              <div
                className={`mt-4 rounded-xl border p-4 ${
                  light
                    ? "border-[#00403A]/10 bg-white/60"
                    : "border-white/10 bg-[#032F2A]/70"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium">BYOK Vault</span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-[9px] ${
                      light
                        ? "border-[#55DD4A]/30 bg-[#55DD4A]/10 text-[#287D28]"
                        : "border-[#55DD4A]/20 bg-[#55DD4A]/10 text-[#9AF293]"
                    }`}
                  >
                    <svg
                      aria-hidden="true"
                      className="h-3 w-3"
                      fill="none"
                      viewBox="0 0 16 16"
                    >
                      <rect
                        x="3.5"
                        y="7"
                        width="9"
                        height="7"
                        rx="1.5"
                        stroke="currentColor"
                      />
                      <path
                        d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"
                        stroke="currentColor"
                        strokeLinecap="round"
                      />
                    </svg>
                    AES-256-GCM encrypted
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {aiProviders.map((provider) => (
                    <ProviderPill key={provider} light={light}>
                      {provider}
                    </ProviderPill>
                  ))}
                </div>
              </div>
            </article>
          </Reveal>

          <DownConnector />

          <div
            className={`rounded-2xl border p-4 sm:p-6 ${surfaceClass}`}
          >
            <Reveal delay={160}>
              <StageHeading number="03" light={light}>
                Digest Engine
              </StageHeading>
              <h3 className="text-lg font-semibold">Choose your digest</h3>
            </Reveal>
            <ForkConnector />
            <div className="grid grid-cols-2 items-stretch gap-3">
              <Reveal delay={220}>
                <article
                  className={`h-full rounded-xl border p-3 sm:p-5 ${
                    light
                      ? "border-[#55DD4A]/50 bg-gradient-to-br from-[#E9F8E7] to-white"
                      : "border-[#55DD4A]/35 bg-gradient-to-br from-[#0C594B] to-[#073B34]"
                  }`}
                >
                  <div
                    className={`font-mono text-[10px] font-semibold uppercase tracking-wide ${
                      light ? "text-[#287D28]" : "text-[#9AF293]"
                    }`}
                  >
                    Path A · BYOK
                  </div>
                  <p className={`mt-2 text-xs leading-5 ${mutedTextClass}`}>
                    AI scores, ranks and summarizes. Raw key stays encrypted;
                    processing runs in memory.
                  </p>
                </article>
              </Reveal>
              <Reveal delay={280}>
                <article
                  className={`h-full rounded-xl border p-3 sm:p-5 ${
                    light
                      ? "border-[#00403A]/15 bg-white/70"
                      : "border-white/10 bg-[#073B34]/80"
                  }`}
                >
                  <div
                    className={`font-mono text-[10px] font-semibold uppercase tracking-wide ${
                      light ? "text-[#007B76]" : "text-cyan-200"
                    }`}
                  >
                    Path B · Free
                  </div>
                  <p className={`mt-2 text-xs leading-5 ${mutedTextClass}`}>
                    Full deduplicated feed. No key or setup required.
                  </p>
                </article>
              </Reveal>
            </div>
          </div>

          <MergeConnector />

          <Reveal delay={340}>
            <article
              className={`rounded-2xl border p-5 backdrop-blur-sm sm:p-6 ${surfaceClass}`}
            >
              <StageHeading number="04" light={light}>
                Daily Delivery
              </StageHeading>
              <h3 className="text-lg font-semibold">A digest every morning</h3>
              <p className={`mt-2 text-sm leading-6 ${mutedTextClass}`}>
                GitHub Actions sends it via Resend daily to your Mailbox.
              </p>
              <div className="mt-4 overflow-hidden rounded-xl border border-[#00403A]/10 bg-white text-[#173B35] shadow-sm">
                <div className="flex items-center justify-between border-b border-[#173B35]/10 px-3 py-2.5">
                  <span className="font-brand text-xs font-semibold">
                    RoleRadar Daily Digest
                  </span>
                  <span className="font-mono text-[9px] text-[#173B35]/50">
                    7:00 AM
                  </span>
                </div>
                <div className="space-y-2 p-3">
                  <div className="rounded-lg border border-[#173B35]/10 px-3 py-2">
                    <div className="text-xs font-semibold">Product Engineer</div>
                    <div className="mt-1 text-[10px] text-[#173B35]/55">
                      Acme · Remote · New today
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#173B35]/10 px-3 py-2">
                    <div className="text-xs font-semibold">Frontend Developer</div>
                    <div className="mt-1 text-[10px] text-[#173B35]/55">
                      Northstar · Remote · New today
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
