"use client";

import { useState, useTransition } from "react";
import { refreshUserDigest, toggleJobShortlist } from "@/app/actions/digest";
import { categorizeJobRole } from "@/lib/categorizeRole";
import type { BuiltDigest, DigestJobEntry } from "@/lib/digest-builder";

interface ShortlistedJobItem {
  id: string;
  title: string;
  company: string;
  location: string | null;
  salary: string | null;
  experienceRequired: string | null;
  link: string;
}

interface DigestFeedPanelProps {
  initialDigest: BuiltDigest;
  initialShortlistedJobs: ShortlistedJobItem[];
}

function formatTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function toMarkdown(digest: BuiltDigest): string {
  const header = `# RoleClaw Digest (${digest.mode === "byok" ? `BYOK ${digest.provider ?? ""}`.trim() : "Standard Fallback"})`;
  const meta = `Generated: ${formatTimestamp(digest.generatedAt)} · Window start: ${formatTimestamp(digest.windowStart)}`;
  const rows = digest.jobs.map((job) => {
    const tags = [job.company, job.location, job.experienceRequired]
      .filter(Boolean)
      .join(" | ");
    return `- **[${job.title}](${job.link})** (${tags})\n  - ${job.matchReason}`;
  });
  return [header, meta, "", ...rows].join("\n");
}

export default function DigestFeedPanel({
  initialDigest,
  initialShortlistedJobs,
}: DigestFeedPanelProps) {
  const [digest, setDigest] = useState<BuiltDigest>(initialDigest);
  const [activeTab, setActiveTab] = useState<"digest" | "shortlist">("digest");
  const [shortlistedJobs, setShortlistedJobs] = useState<ShortlistedJobItem[]>(
    initialShortlistedJobs,
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isRefreshing, startRefresh] = useTransition();
  const [pendingJobId, setPendingJobId] = useState<string | null>(null);

  const shortlistedIds = new Set(shortlistedJobs.map((item) => item.id));

  function handleRefresh() {
    setFeedback(null);
    startRefresh(async () => {
      const result = await refreshUserDigest();
      if (!result.success) {
        setFeedback(result.error);
        return;
      }
      setDigest(result.digest);
      if (result.cooldownRemainingSec) {
        setFeedback(
          `Using cached snapshot. Refresh again in ${result.cooldownRemainingSec}s.`,
        );
      } else {
        setFeedback("Digest refreshed.");
      }
    });
  }

  async function handleToggleShortlist(job: ShortlistedJobItem) {
    setPendingJobId(job.id);
    setFeedback(null);
    try {
      const result = await toggleJobShortlist(job.id);
      if (!result.success) {
        setFeedback(result.error);
        return;
      }

      if (result.shortlisted) {
        setShortlistedJobs((prev) =>
          prev.some((item) => item.id === job.id) ? prev : [job, ...prev],
        );
      } else {
        setShortlistedJobs((prev) => prev.filter((item) => item.id !== job.id));
      }
    } finally {
      setPendingJobId(null);
    }
  }

  async function handleCopyMarkdown() {
    try {
      await navigator.clipboard.writeText(toMarkdown(digest));
      setFeedback("Copied digest as Markdown.");
    } catch {
      setFeedback("Could not copy to clipboard.");
    }
  }

  function handleDownloadJson() {
    const blob = new Blob([JSON.stringify(digest, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `roleclaw-digest-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setFeedback("Downloaded digest JSON.");
  }

  const visibleJobs: Array<DigestJobEntry | ShortlistedJobItem> =
    activeTab === "digest" ? digest.jobs : shortlistedJobs;

  return (
    <section className="rounded-2xl border border-[#00574f]/80 bg-[#00332e]/70 p-6 text-[#A4F002] shadow-lg shadow-black/20 backdrop-blur-md space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold">In-App Digest Feed</h2>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-mono font-semibold uppercase tracking-wide ${
                digest.mode === "byok"
                  ? "border-[#A4F002]/50 bg-[#A4F002]/15 text-[#A4F002]"
                  : "border-[#00574f] bg-[#002824] text-[#A4F002]/80"
              }`}
            >
              {digest.mode === "byok"
                ? `BYOK${digest.provider ? ` · ${digest.provider}` : ""}`
                : "Standard Fallback"}
            </span>
          </div>
          <p className="text-xs text-[#A4F002]/65 font-mono">
            Window since {formatTimestamp(digest.windowStart)} · Updated{" "}
            {formatTimestamp(digest.generatedAt)}
            {digest.cached ? " (cached)" : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center justify-center rounded-lg bg-[#A4F002] px-3.5 py-1.5 text-xs font-extrabold text-[#00403A] transition-colors hover:bg-[#b7ff1f] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRefreshing ? "Refreshing..." : "Refresh Digest"}
          </button>
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex items-center justify-center rounded-lg border border-[#00574f] bg-[#002824] px-3 py-1.5 text-xs font-semibold text-[#A4F002] transition-colors hover:bg-[#004d45]"
          >
            Copy Markdown
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center justify-center rounded-lg border border-[#00574f] bg-[#002824] px-3 py-1.5 text-xs font-semibold text-[#A4F002] transition-colors hover:bg-[#004d45]"
          >
            Download JSON
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
        Email delivery remains in Resend sandbox/ops-alert mode until a custom
        domain is verified. Use this in-app feed to browse, shortlist, and
        export your digest immediately.
      </div>

      <div className="flex items-center gap-2 border-b border-[#00574f]/70 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("digest")}
          className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
            activeTab === "digest"
              ? "bg-[#A4F002] text-[#00403A]"
              : "bg-[#002824] text-[#A4F002]/80 hover:text-[#A4F002]"
          }`}
        >
          Today&apos;s Digest ({digest.jobs.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("shortlist")}
          className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
            activeTab === "shortlist"
              ? "bg-[#A4F002] text-[#00403A]"
              : "bg-[#002824] text-[#A4F002]/80 hover:text-[#A4F002]"
          }`}
        >
          Shortlisted ({shortlistedJobs.length})
        </button>
        {feedback && (
          <span className="ml-auto text-xs text-[#A4F002]/80" aria-live="polite">
            {feedback}
          </span>
        )}
      </div>

      {visibleJobs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#00574f] bg-[#002824]/60 p-8 text-center text-sm text-[#A4F002]/70">
          {activeTab === "digest"
            ? "No roles matched your current digest window. Try refreshing later."
            : "No shortlisted roles yet. Save roles from your digest to track them here."}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleJobs.map((job) => {
            const isShortlisted = shortlistedIds.has(job.id);
            const matchReason =
              "matchReason" in job ? job.matchReason : undefined;
            const relevanceScore =
              "relevanceScore" in job ? job.relevanceScore : undefined;

            return (
              <article
                key={job.id}
                className="flex flex-col justify-between rounded-xl border border-[#00574f]/80 bg-[#002824]/80 p-4 space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#A4F002]/85 truncate">
                      {job.company}
                    </span>
                    {typeof relevanceScore === "number" && (
                      <span className="shrink-0 rounded-full border border-[#A4F002]/40 bg-[#A4F002]/15 px-2 py-0.5 text-[10px] font-mono font-bold text-[#A4F002]">
                        {relevanceScore}% Fit
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-bold text-white line-clamp-2 leading-snug">
                    {job.title}
                  </h3>

                  <div className="flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center rounded-full border border-[#00574f] bg-[#00332e] px-2 py-0.5 text-[10px] font-bold text-[#A4F002]/90">
                      {categorizeJobRole(job.title)}
                    </span>
                    {job.experienceRequired?.trim() && (
                      <span className="inline-flex items-center rounded-full border border-sky-400/30 bg-sky-400/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                        {job.experienceRequired.trim()}
                      </span>
                    )}
                    {job.location && (
                      <span className="inline-flex items-center rounded-full border border-[#00574f] bg-[#00332e] px-2 py-0.5 text-[10px] text-[#A4F002]/75 truncate max-w-[160px]">
                        {job.location}
                      </span>
                    )}
                  </div>

                  {matchReason && (
                    <p className="text-xs leading-relaxed text-[#A4F002]/75">
                      {matchReason}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#00574f]/50">
                  <button
                    type="button"
                    disabled={pendingJobId === job.id}
                    onClick={() =>
                      handleToggleShortlist({
                        id: job.id,
                        title: job.title,
                        company: job.company,
                        location: job.location,
                        salary: job.salary,
                        experienceRequired: job.experienceRequired,
                        link: job.link,
                      })
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-60 ${
                      isShortlisted
                        ? "border-[#A4F002]/60 bg-[#A4F002]/15 text-[#A4F002]"
                        : "border-[#00574f] bg-[#00332e] text-[#A4F002]/80 hover:text-[#A4F002]"
                    }`}
                  >
                    {isShortlisted ? "Saved" : "Save"}
                  </button>

                  <a
                    href={job.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center rounded-lg bg-[#A4F002] px-3 py-1 text-[11px] font-extrabold text-[#00403A] transition-colors hover:bg-[#b7ff1f]"
                  >
                    View Role
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
