"use client";

import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useId, useState, useTransition, type FormEvent } from "react";
import {
  submitBugReport,
  type BugCategory,
} from "@/app/actions/bug-report";

const CATEGORIES: BugCategory[] = [
  "UI / Visual",
  "Scraper / Jobs",
  "AI Matching / BYOK",
  "Email Digest",
  "Other",
];

const fieldClass =
  "w-full rounded-xl border border-[#00403A]/15 bg-white/70 px-4 py-3 text-sm text-[#00403A] outline-none transition-colors placeholder:text-[#00403A]/40 focus:border-[#00403A]/60 focus:ring-2 focus:ring-[#00403A]/10 disabled:opacity-60";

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

  const titleId = `${baseId}-title`;
  const categoryId = `${baseId}-category`;
  const descriptionId = `${baseId}-description`;
  const emailId = `${baseId}-email`;
  const websiteId = `${baseId}-website`;
  const effectiveEmail = reporterEmail ?? signedInEmail;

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

    startTransition(async () => {
      const result = await submitBugReport({
        title: trimmedTitle,
        category,
        description: trimmedDescription,
        reporterEmail: effectiveEmail.trim() || undefined,
        pageUrl: window.location.href,
        website,
      });

      if (!result.success) {
        setErrorMessage(result.error);
        return;
      }

      setIsSubmitted(true);
    });
  }

  return (
    <section
      aria-labelledby={`${baseId}-heading`}
      className="bg-[#F3EDE4] px-6 py-16 text-[#00403A] sm:py-24"
    >
      <div className="mx-auto max-w-4xl">
        <header className="mb-10 text-center sm:mb-12">
          <span className="inline-flex items-center rounded-full border border-[#00403A]/20 bg-[#00403A]/5 px-3 py-1 text-xs font-semibold uppercase tracking-widest">
            Feedback
          </span>
          <h1
            id={`${baseId}-heading`}
            className="mt-4 text-3xl font-black tracking-tight [-webkit-text-stroke:0.75px_currentColor] sm:text-4xl"
          >
            REPORT YOUR BUG
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#00403A]/70 sm:text-base">
            Tell us what went wrong so we can fix it.
          </p>
        </header>

        <div className="mx-auto max-w-2xl rounded-2xl border border-[#00403A]/15 bg-white/50 p-5 shadow-sm shadow-[#00403A]/5 sm:p-8">
          {isSubmitted ? (
            <div className="py-8 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#55DD4A]/40 bg-[#55DD4A]/15 text-[#287D28]">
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
              <h2 className="text-xl font-bold">Report received</h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#00403A]/70">
                Thanks for helping improve RoleRadar.
              </p>
              <Link
                href="/"
                className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-[#00403A] px-5 text-sm font-semibold text-[#F3EDE4] transition-colors hover:bg-[#00574F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00403A]"
              >
                Back to RoleRadar
              </Link>
            </div>
          ) : (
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
                  className="rounded-xl border border-red-800/20 bg-red-100 px-4 py-3 text-sm text-red-900"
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
                    <option key={item} value={item}>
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
                  Email <span className="font-normal normal-case text-[#00403A]/55">(optional)</span>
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
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#00403A] px-5 text-sm font-semibold text-[#F3EDE4] transition-colors hover:bg-[#00574F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00403A] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isPending ? "Sending…" : "Submit report"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
