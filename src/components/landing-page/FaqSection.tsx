"use client";

import { useId, useState } from "react";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "How does Role-Radar find and deliver jobs?",
    answer:
      "Role-Radar runs automated daily scraping pipelines across Greenhouse, Lever, Ashby, Workable, and curated tech career boards. New listings are deduplicated, then the newest roles are sent to every signed-up user in a capped daily digest.",
  },
  {
    question: "Do I need an AI API key to use Role-Radar?",
    answer:
      "No — without an API key, Role-Radar sends a standard list of new jobs. Adding your own API key lets your chosen AI provider rank and summarize those jobs in the digest.",
  },
  {
    question:
      "How is my Bring Your Own Key (BYOK) API key stored and protected?",
    answer:
      "Your API key is encrypted server-side with AES-256-GCM before being saved to Neon PostgreSQL. The raw key is never exposed back to the browser and is decrypted strictly in server memory during your scheduled digest run.",
  },
  {
    question: "Which AI providers are supported for BYOK?",
    answer:
      "Role-Radar currently supports OpenRouter, Google Gemini, OpenAI, and DeepSeek. Each key is validated with a lightweight 1-token test ping when you save it in your dashboard.",
  },
  {
    question: "What happens if my API key runs out of credits or fails?",
    answer:
      "If your provider returns an invalid-key, rate-limit, or exhausted-credit error, Role-Radar catches it cleanly and falls back to sending the standard list of new jobs.",
  },
  {
    question: "When are daily job digests sent?",
    answer:
      "Automated pipelines scan career boards throughout the day and dispatch one consolidated digest email of new jobs straight to your inbox via Resend.",
  },
  {
    question: "Is Role-Radar free to use?",
    answer:
      "Yes — you can receive the standard job digest at no AI-provider cost, or connect your own free-tier or pay-as-you-go API key from providers like Google Gemini or OpenRouter for AI ranking and summaries.",
  },
];

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const baseId = useId();

  return (
    <section
      id="faq"
      aria-labelledby={`${baseId}-heading`}
      className="relative scroll-mt-24 bg-[#F3EDE4] py-16 text-[#00403A] sm:py-24"
    >
      <div className="relative mx-auto max-w-4xl px-6">
        <div className="mb-12 text-center">
          <span className="inline-flex items-center rounded-full border border-[#00403A]/20 bg-[#00403A]/5 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-[#00403A]">
            FAQ
          </span>
          <h2
            id={`${baseId}-heading`}
            className="mt-4 text-3xl font-black tracking-tight text-[#00403A] [-webkit-text-stroke:0.75px_currentColor] sm:text-4xl"
          >
            FREQUENTLY ASKED QUESTIONS
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#00403A]/70 sm:text-base">
            Everything you need to know about automated job scraping, BYOK AI
            ranking, and daily email digests.
          </p>
        </div>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item, index) => {
            const isOpen = openIndex === index;
            const buttonId = `${baseId}-trigger-${index}`;
            const panelId = `${baseId}-panel-${index}`;

            return (
              <div
                key={item.question}
                className={`rounded-2xl border bg-white/50 transition-colors duration-200 ${
                  isOpen
                    ? "border-[#00403A]/40 shadow-lg shadow-[#00403A]/10"
                    : "border-[#00403A]/15 hover:border-[#00403A]/30"
                }`}
              >
                <button
                  type="button"
                  id={buttonId}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIndex(isOpen ? null : index)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-5 text-left focus-visible:rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00403A]"
                >
                  <span className="text-base font-semibold text-[#00403A] sm:text-[17px]">
                    {item.question}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-all duration-300 ${
                      isOpen
                        ? "rotate-45 border-[#00403A]/30 bg-[#00403A]/10 text-[#00403A]"
                        : "border-[#00403A]/15 bg-[#00403A]/5 text-[#00403A]/60"
                    }`}
                  >
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 5v14M5 12h14"
                      />
                    </svg>
                  </span>
                </button>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                    isOpen
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="border-t border-[#00403A]/10 px-6 pb-5 pt-4 text-sm leading-relaxed text-[#00403A]/70 sm:text-[15px]">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
