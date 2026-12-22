"use client";

import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { checkBugReportRateLimit } from "@/app/actions/bug-report";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";

const CATEGORIES = [
  "UI / Visual",
  "Scraper / Jobs",
  "AI Matching / BYOK",
  "Email Digest",
  "Other",
] as const;

type BugCategory = (typeof CATEGORIES)[number];

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-[#032F2A]/70 px-4 py-3 text-sm text-[#F3EDE4] outline-none transition-colors placeholder:text-white/40 focus:border-[#55DD4A]/60 focus:ring-2 focus:ring-[#55DD4A]/15 disabled:opacity-60";

export default function BugReportForm() {
  const { user } = useUser();
  const baseId = useId();
  const signedInEmail = user?.primaryEmailAddress?.emailAddress ?? "";

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<BugCategory>("UI / Visual");
  const [description, setDescription] = useState("");
  const [reporterEmail, setReporterEmail] = useState<string | null>(null);
  const [website, setWebsite] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isPending, startTransition] = useTransition();
  const successDialogRef = useRef<HTMLDialogElement>(null);
  const web3FormsAccessKey =
    process.env.NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY?.trim();

  const titleId = `${baseId}-title`;
  const categoryId = `${baseId}-category`;
  const descriptionId = `${baseId}-description`;
  const emailId = `${baseId}-email`;
  const websiteId = `${baseId}-website`;
  const effectiveEmail = reporterEmail ?? signedInEmail;

  useEffect(() => {
    const dialog = successDialogRef.current;
    if (isSubmitted && dialog && !dialog.open) {
      dialog.showModal();
    }
  }, [isSubmitted]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();

    if (trimmedTitle.length < 3) {
      setErrorMessage("Please enter a bug title (at least 3 characters).");
      return;
    }

    if (trimmedDescription.length < 10) {
      setErrorMessage(
        "Please describe the issue or steps to reproduce (at least 10 characters).",
      );
      return;
    }

    if (website.trim()) {
      setTitle("");
      setCategory("UI / Visual");
      setDescription("");
      setReporterEmail(null);
      setWebsite("");
      setIsSubmitted(true);
      return;
    }

    if (!web3FormsAccessKey) {
      setErrorMessage("Bug reporting is not configured right now.");
      return;
    }

    startTransition(async () => {
      let rateLimitResult: Awaited<
        ReturnType<typeof checkBugReportRateLimit>
      >;
      try {
        rateLimitResult = await checkBugReportRateLimit();
      } catch (error) {
        console.error("[Bug Report] Rate-limit check failed:", error);
        setErrorMessage("Unable to verify your submission right now.");
        return;
      }

      if (!rateLimitResult.success) {
        setErrorMessage(rateLimitResult.error);
        return;
      }

      try {
        const formData = new FormData();
        formData.set("access_key", web3FormsAccessKey);
        formData.set("name", "RoleClaw bug reporter");
        formData.set("from_name", "RoleClaw Bug Report");
        formData.set("subject", `[RoleClaw Bug] ${category}: ${trimmedTitle}`);
        formData.set(
          "message",
          [
            `Title: ${trimmedTitle}`,
            `Category: ${category}`,
            `Description:\n${trimmedDescription}`,
            `Reporter email: ${effectiveEmail.trim() || "Not provided"}`,
            `Page URL: ${window.location.href}`,
          ].join("\n\n"),
        );
        if (effectiveEmail.trim()) {
          formData.set("email", effectiveEmail.trim());
        }

        const response = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: { Accept: "application/json" },
          body: formData,
        });
        const responseBody = await response.text();
        let result: unknown;

        try {
          result = JSON.parse(responseBody);
        } catch {
          setErrorMessage(
            response.status === 403
              ? "Web3Forms rejected this domain (HTTP 403). Check your access key and allowed-domain settings."
              : `Web3Forms returned an unreadable response (HTTP ${response.status}).`,
          );
          return;
        }

        const serviceMessage =
          typeof result === "object" &&
          result !== null &&
          "message" in result &&
          typeof result.message === "string"
            ? result.message
            : null;

        if (
          !response.ok ||
          typeof result !== "object" ||
          result === null ||
          !("success" in result) ||
          result.success !== true
        ) {
          setErrorMessage(
            serviceMessage
              ? `Web3Forms: ${serviceMessage}`
              : `Web3Forms rejected the report (HTTP ${response.status}).`,
          );
          return;
        }

        setTitle("");
        setCategory("UI / Visual");
        setDescription("");
        setReporterEmail(null);
        setWebsite("");
        setIsSubmitted(true);
      } catch (error) {
        console.error("[Bug Report] Web3Forms request failed:", error);
        setErrorMessage(
          error instanceof Error
            ? `Unable to reach Web3Forms: ${error.message}`
            : "Unable to reach Web3Forms. Please try again.",
        );
      }
    });
  }

  return (
    <section
      aria-labelledby={`${baseId}-heading`}
      className="bg-[#00403A] px-6 py-16 text-[#F3EDE4] sm:py-24"
    >
      <div className="mx-auto max-w-4xl">
        <header className="mb-10 text-center sm:mb-12">
          <span className="inline-flex items-center rounded-full border border-[#55DD4A]/20 bg-[#55DD4A]/[0.07] px-3 py-1 text-xs font-semibold uppercase tracking-widest text-[#9AF293]">
            Feedback
          </span>
          <h1
            id={`${baseId}-heading`}
            className="mt-4 text-3xl font-black tracking-tight [-webkit-text-stroke:0.75px_currentColor] sm:text-4xl"
          >
            REPORT YOUR BUG
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-white/60 sm:text-base">
            Tell us what went wrong so we can fix it.
          </p>
        </header>

        <div className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-[#073B34]/80 p-5 shadow-[0_20px_60px_rgba(0,0,0,0.18)] sm:p-8">
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-[9999px] opacity-0"
            >
              <label htmlFor={websiteId}>Website</label>
              <input
                id={websiteId}
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
              />
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl border border-red-300/20 bg-red-950/40 px-4 py-3 text-sm text-red-200"
              >
                {errorMessage}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor={titleId}
                className="block text-xs font-semibold uppercase tracking-wide"
              >
                Bug title <span className="text-red-700">*</span>
              </label>
              <input
                id={titleId}
                type="text"
                required
                minLength={3}
                maxLength={200}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                disabled={isPending}
                placeholder="For example, the digest missed new roles"
                className={fieldClass}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={categoryId}
                className="block text-xs font-semibold uppercase tracking-wide"
              >
                Category
              </label>
              <select
                id={categoryId}
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as BugCategory)
                }
                disabled={isPending}
                className={fieldClass}
              >
                {CATEGORIES.map((item) => (
                  <option
                    key={item}
                    value={item}
                    className="bg-[#032F2A] text-[#F3EDE4]"
                  >
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={descriptionId}
                className="block text-xs font-semibold uppercase tracking-wide"
              >
                Description <span className="text-red-700">*</span>
              </label>
              <textarea
                id={descriptionId}
                required
                minLength={10}
                maxLength={5000}
                rows={5}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                disabled={isPending}
                placeholder="What happened, and what did you expect?"
                className={`${fieldClass} resize-y`}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={emailId}
                className="block text-xs font-semibold uppercase tracking-wide"
              >
                Email{" "}
                <span className="font-normal normal-case text-white/55">
                  (optional)
                </span>
              </label>
              <input
                id={emailId}
                type="email"
                value={effectiveEmail}
                onChange={(event) => setReporterEmail(event.target.value)}
                disabled={isPending}
                placeholder="you@example.com"
                className={fieldClass}
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isPending}
                className="floo-primary-button inline-flex h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold text-[#122315] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending ? "Sending…" : "Submit report"}
              </button>
            </div>
          </form>
        </div>
      </div>
      <dialog
        ref={successDialogRef}
        aria-labelledby={`${baseId}-success-heading`}
        onClose={() => setIsSubmitted(false)}
        className="fixed m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-white/10 bg-[#073B34] p-6 text-center text-[#F3EDE4] shadow-2xl backdrop:bg-black/60"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#55DD4A]/40 bg-[#55DD4A]/15 text-[#9AF293]">
          <svg
            aria-hidden="true"
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M5 13l4 4L19 7"
            />
          </svg>
        </div>
        <h2
          id={`${baseId}-success-heading`}
          className="text-xl font-bold"
        >
          Report received
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-white/60">
          Thanks for helping improve RoleClaw.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => successDialogRef.current?.close()}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-white/15 px-4 text-sm font-semibold text-[#F3EDE4] transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A]"
          >
            Close
          </button>
          <Link
            href="/"
            className="floo-primary-button inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold text-[#122315] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55DD4A]"
          >
            Back to RoleClaw
          </Link>
        </div>
      </dialog>
    </section>
  );
}
