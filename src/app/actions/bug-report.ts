"use server";

import { auth } from "@clerk/nextjs/server";
import { headers } from "next/headers";

export type BugReportRateLimitResult =
  | { success: true }
  | { success: false; error: string };

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const inMemoryRateLimit = new Map<string, number[]>();

async function getRequesterIdentifier(clerkUserId: string | null) {
  if (clerkUserId) {
    return `user:${clerkUserId}`;
  }

  try {
    const headerStore = await headers();
    const forwardedFor = headerStore.get("x-forwarded-for");
    const ip =
      forwardedFor?.split(",")[0]?.trim() ||
      headerStore.get("x-real-ip")?.trim() ||
      "anonymous";
    return `ip:${ip}`;
  } catch {
    return "ip:anonymous";
  }
}

async function isRateLimited(identifier: string) {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (upstashUrl && upstashToken) {
    try {
      const windowSeconds = Math.ceil(RATE_LIMIT_WINDOW_MS / 1000);
      const response = await fetch(`${upstashUrl}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", `ratelimit:bug_report:${identifier}`],
          ["EXPIRE", `ratelimit:bug_report:${identifier}`, windowSeconds, "NX"],
        ]),
        signal: AbortSignal.timeout(3000),
      });

      if (response.ok) {
        const result = (await response.json()) as Array<{
          result?: number;
        }>;
        const count = result?.[0]?.result;
        if (typeof count === "number") {
          return count > RATE_LIMIT_MAX_REQUESTS;
        }
      }
    } catch {
      // Fall back to in-memory rate limiting if Upstash is unreachable.
    }
  }

  const now = Date.now();
  const recent = (inMemoryRateLimit.get(identifier) ?? []).filter(
    (timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS,
  );

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    inMemoryRateLimit.set(identifier, recent);
    return true;
  }

  recent.push(now);
  inMemoryRateLimit.set(identifier, recent);
  return false;
}

export async function checkBugReportRateLimit(): Promise<BugReportRateLimitResult> {
  let clerkUserId: string | null = null;
  try {
    clerkUserId = (await auth()).userId ?? null;
  } catch {
    // Allow anonymous submissions if Clerk context is unavailable.
  }

  const identifier = await getRequesterIdentifier(clerkUserId);
  if (await isRateLimited(identifier)) {
    return {
      success: false,
      error:
        "You have submitted several bug reports recently. Please try again in a few minutes.",
    };
  }

  return { success: true };
}
