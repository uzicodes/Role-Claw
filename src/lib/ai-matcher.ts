import "server-only";

import { AiProvider } from "@prisma/client";
import { generateProviderCompletion } from "@/lib/ai-provider";
import { decryptApiKey } from "@/lib/crypto";

export const MAX_DIGEST_JOBS = 15;

export interface CandidateJob {
  id: string;
  title: string;
  description?: string | null;
  company: string;
  location: string | null;
  salary: string | null;
  experienceRequired: string | null;
  link: string;
  matchScore: number | null;
}

export type MatchedJob<T extends CandidateJob = CandidateJob> = T & {
  aiSummary?: string;
  relevanceScore?: number;
};

export interface UserMatchCredentials {
  id?: string;
  aiProvider: AiProvider | null;
  encryptedApiKey: string | null;
  iv: string | null;
  authTag: string | null;
}

export interface JobMatchResult<T extends CandidateJob = CandidateJob> {
  jobs: MatchedJob<T>[];
  mode: "ai" | "keyword";
  provider?: AiProvider;
  warning?: string;
}

interface RawAiMatchItem {
  id: unknown;
  relevanceScore?: unknown;
  summary?: unknown;
}

/**
 * Caps the newest jobs to keep digest size and BYOK token usage bounded.
 */
export function selectDigestJobs<T extends CandidateJob>(
  jobs: T[],
  limit = MAX_DIGEST_JOBS,
): T[] {
  return jobs.slice(0, Math.max(0, limit));
}

function buildPrompts(
  candidateJobs: CandidateJob[],
): { systemPrompt: string; userPrompt: string } {
  const systemPrompt = [
    "You are an expert technical career assistant.",
    "Rank every provided job by general technical/software career relevance across engineering, full-stack, frontend, backend, mobile, DevOps, QA, data, and AI/ML roles.",
    "Respond ONLY with valid JSON (no markdown fences or commentary) matching:",
    '{"matches":[{"id":"<job id>","relevanceScore":<integer 0-100>,"summary":"<1-2 sentence fit summary>"}]}',
    "Include every provided job exactly once, ranked from highest relevanceScore to lowest.",
  ].join(" ");

  const compactJobs = candidateJobs.map((job) => ({
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    salary: job.salary,
    experienceRequired: job.experienceRequired,
  }));

  const userPrompt = JSON.stringify({ candidateJobs: compactJobs });

  return { systemPrompt, userPrompt };
}

function stripMarkdownFences(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  return trimmed;
}

function parseAiMatcherResponse<T extends CandidateJob>(
  rawText: string,
  candidateJobs: T[],
): MatchedJob<T>[] {
  const cleaned = stripMarkdownFences(rawText);
  const parsed: unknown = JSON.parse(cleaned);

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !Array.isArray((parsed as { matches?: unknown }).matches)
  ) {
    throw new Error("AI response JSON did not contain a matches array.");
  }

  const jobsById = new Map(candidateJobs.map((job) => [job.id, job]));
  const seenIds = new Set<string>();
  const matchedJobs: MatchedJob<T>[] = [];

  for (const item of (parsed as { matches: RawAiMatchItem[] }).matches) {
    if (!item || typeof item.id !== "string") continue;
    const job = jobsById.get(item.id);
    if (!job || seenIds.has(item.id)) continue;

    seenIds.add(item.id);
    const rawScore = Number(item.relevanceScore);
    const relevanceScore = Number.isFinite(rawScore)
      ? Math.max(0, Math.min(100, Math.round(rawScore)))
      : undefined;
    const aiSummary =
      typeof item.summary === "string" && item.summary.trim()
        ? item.summary.trim()
        : undefined;

    matchedJobs.push({
      ...job,
      ...(relevanceScore === undefined ? {} : { relevanceScore }),
      ...(aiSummary === undefined ? {} : { aiSummary }),
    });
  }

  matchedJobs.sort(
    (a, b) => (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0),
  );

  if (seenIds.size === 0) {
    throw new Error("AI matcher returned zero valid candidate IDs.");
  }

  for (const job of candidateJobs) {
    if (!seenIds.has(job.id)) {
      matchedJobs.push(job);
    }
  }

  return matchedJobs;
}

/**
 * Matches and summarizes candidate jobs for a user using their decrypted BYOK
 * AI provider key, gracefully falling back to standard keyword matching on any error.
 */
export async function matchJobsForUser<T extends CandidateJob>({
  user,
  candidateJobs,
}: {
  user: UserMatchCredentials;
  candidateJobs: T[];
}): Promise<JobMatchResult<T>> {
  const cappedCandidates = selectDigestJobs(candidateJobs);

  if (cappedCandidates.length === 0) {
    return { jobs: [], mode: "keyword" };
  }

  if (!user.encryptedApiKey) {
    return { jobs: cappedCandidates, mode: "keyword" };
  }

  if (!user.aiProvider || !user.iv || !user.authTag) {
    console.warn(
      `[AI Matcher] Incomplete BYOK credentials for user ${user.id ?? "unknown"}; using standard matching.`,
    );
    return {
      jobs: cappedCandidates,
      mode: "keyword",
      warning: "BYOK credentials are incomplete.",
    };
  }

  try {
    const apiKey = decryptApiKey({
      encryptedApiKey: user.encryptedApiKey,
      iv: user.iv,
      authTag: user.authTag,
    });

    const { systemPrompt, userPrompt } = buildPrompts(cappedCandidates);

    const rawCompletion = await generateProviderCompletion({
      provider: user.aiProvider,
      apiKey,
      systemPrompt,
      userPrompt,
    });

    const matchedJobs = parseAiMatcherResponse(rawCompletion, cappedCandidates);
    if (matchedJobs.length === 0) {
      throw new Error("AI matcher returned zero valid candidate IDs.");
    }

    return {
      jobs: matchedJobs,
      mode: "ai",
      provider: user.aiProvider,
    };
  } catch {
    console.warn(
      `[AI Matcher] BYOK matching failed for user ${user.id ?? "unknown"} (${user.aiProvider}); using standard matching.`,
    );

    return {
      jobs: cappedCandidates,
      mode: "keyword",
      warning: "BYOK matching failed.",
    };
  }
}