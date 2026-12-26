import "server-only";

import { AiProvider, type Prisma } from "@prisma/client";
import {
  MAX_DIGEST_JOBS,
  matchJobsForUser,
  selectDigestJobs,
  type CandidateJob,
  type MatchedJob,
  type UserMatchCredentials,
} from "@/lib/ai-matcher";
import { prisma } from "@/lib/prisma";

const DEFAULT_WINDOW_MS = 24 * 60 * 60 * 1000;
const SNAPSHOT_TTL_MS = 6 * 60 * 60 * 1000;
export const REFRESH_COOLDOWN_MS = 2 * 60 * 1000;

export interface DigestUserProfile extends UserMatchCredentials {
  id: string;
  lastDigestSentAt: Date | null;
  preferredKeywords: string[];
  preferredLocations: string[];
}

export interface DigestJobEntry extends CandidateJob {
  aiSummary?: string;
  relevanceScore?: number;
  matchReason: string;
  matchedKeywords: string[];
  matchedLocations: string[];
}

export interface BuiltDigest {
  jobs: DigestJobEntry[];
  mode: "byok" | "standard";
  provider: AiProvider | null;
  windowStart: string;
  generatedAt: string;
  cached: boolean;
  warning?: string;
}

function normalizeList(items: string[]): string[] {
  return items.map((item) => item.trim().toLowerCase()).filter(Boolean);
}

export function getDigestWindowStart(lastDigestSentAt: Date | null): Date {
  return lastDigestSentAt ?? new Date(Date.now() - DEFAULT_WINDOW_MS);
}

function getJobPreferenceMatches(
  job: CandidateJob,
  user: Pick<DigestUserProfile, "preferredKeywords" | "preferredLocations">,
): {
  matches: boolean;
  matchedKeywords: string[];
  matchedLocations: string[];
} {
  const keywords = normalizeList(user.preferredKeywords);
  const locations = normalizeList(user.preferredLocations);

  const searchableText =
    `${job.title}\n${job.company}\n${job.description ?? ""}`.toLowerCase();
  const jobLocation = job.location?.toLowerCase() ?? "";

  const matchedKeywords = keywords.filter((keyword) =>
    searchableText.includes(keyword),
  );
  const matchedLocations = locations.filter((location) =>
    jobLocation.includes(location),
  );

  const matchesKeyword = keywords.length === 0 || matchedKeywords.length > 0;
  const matchesLocation = locations.length === 0 || matchedLocations.length > 0;

  return {
    matches: matchesKeyword && matchesLocation,
    matchedKeywords,
    matchedLocations,
  };
}

export function filterJobsForUser<T extends CandidateJob>(
  jobs: T[],
  user: Pick<DigestUserProfile, "preferredKeywords" | "preferredLocations">,
): T[] {
  return jobs.filter((job) => getJobPreferenceMatches(job, user).matches);
}

function buildMatchReason(
  job: MatchedJob<CandidateJob>,
  matchedKeywords: string[],
  matchedLocations: string[],
): string {
  if (job.aiSummary?.trim()) {
    return job.aiSummary.trim();
  }

  const parts: string[] = [];
  if (matchedKeywords.length > 0) {
    parts.push(`Matched: ${matchedKeywords.slice(0, 3).join(", ")}`);
  }
  if (matchedLocations.length > 0) {
    parts.push(`Location: ${matchedLocations.slice(0, 2).join(", ")}`);
  }

  return parts.length > 0 ? parts.join(" · ") : "Recent role in digest window";
}

export async function buildUserDigest(
  user: DigestUserProfile,
): Promise<BuiltDigest> {
  const windowStart = getDigestWindowStart(user.lastDigestSentAt);
  const freshJobs = await prisma.job.findMany({
    where: { createdAt: { gt: windowStart } },
    orderBy: { createdAt: "desc" },
  });

  const filtered = filterJobsForUser(freshJobs, user);
  const candidates = selectDigestJobs(filtered, MAX_DIGEST_JOBS);

  const matchResult = await matchJobsForUser({
    user,
    candidateJobs: candidates,
  });

  const entries: DigestJobEntry[] = matchResult.jobs.map((job) => {
    const { matchedKeywords, matchedLocations } = getJobPreferenceMatches(
      job,
      user,
    );
    return {
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      salary: job.salary,
      experienceRequired: job.experienceRequired,
      link: job.link,
      matchScore: job.matchScore,
      ...(job.aiSummary ? { aiSummary: job.aiSummary } : {}),
      ...(typeof job.relevanceScore === "number"
        ? { relevanceScore: job.relevanceScore }
        : {}),
      matchReason: buildMatchReason(job, matchedKeywords, matchedLocations),
      matchedKeywords,
      matchedLocations,
    };
  });

  return {
    jobs: entries,
    mode: matchResult.mode === "ai" ? "byok" : "standard",
    provider: matchResult.provider ?? null,
    windowStart: windowStart.toISOString(),
    generatedAt: new Date().toISOString(),
    cached: false,
    ...(matchResult.warning ? { warning: matchResult.warning } : {}),
  };
}

function parseSnapshotJobs(raw: Prisma.JsonValue): DigestJobEntry[] | null {
  if (!Array.isArray(raw)) return null;
  return raw as unknown as DigestJobEntry[];
}

export async function getOrBuildCachedDigest(
  user: DigestUserProfile,
  options: { forceRefresh?: boolean } = {},
): Promise<BuiltDigest & { cooldownRemainingSec?: number }> {
  const existing = await prisma.digestSnapshot.findUnique({
    where: { userId: user.id },
  });

  if (existing) {
    const ageMs = Date.now() - existing.generatedAt.getTime();
    const parsedJobs = parseSnapshotJobs(existing.jobsJson);

    if (parsedJobs) {
      if (!options.forceRefresh && ageMs < SNAPSHOT_TTL_MS) {
        return {
          jobs: parsedJobs,
          mode: existing.mode === "byok" ? "byok" : "standard",
          provider: existing.provider,
          windowStart: existing.windowStart.toISOString(),
          generatedAt: existing.generatedAt.toISOString(),
          cached: true,
        };
      }

      if (options.forceRefresh && ageMs < REFRESH_COOLDOWN_MS) {
        return {
          jobs: parsedJobs,
          mode: existing.mode === "byok" ? "byok" : "standard",
          provider: existing.provider,
          windowStart: existing.windowStart.toISOString(),
          generatedAt: existing.generatedAt.toISOString(),
          cached: true,
          cooldownRemainingSec: Math.ceil((REFRESH_COOLDOWN_MS - ageMs) / 1000),
        };
      }
    }
  }

  const built = await buildUserDigest(user);

  await prisma.digestSnapshot.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      mode: built.mode,
      provider: built.provider,
      windowStart: new Date(built.windowStart),
      jobsJson: built.jobs as unknown as Prisma.InputJsonValue,
      generatedAt: new Date(built.generatedAt),
    },
    update: {
      mode: built.mode,
      provider: built.provider,
      windowStart: new Date(built.windowStart),
      jobsJson: built.jobs as unknown as Prisma.InputJsonValue,
      generatedAt: new Date(built.generatedAt),
    },
  });

  return built;
}
