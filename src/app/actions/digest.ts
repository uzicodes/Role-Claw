"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import {
  getOrBuildCachedDigest,
  type BuiltDigest,
} from "@/lib/digest-builder";
import { syncCurrentUser } from "@/lib/currentUser";
import { prisma } from "@/lib/prisma";

type RefreshDigestResult =
  | {
      success: true;
      digest: BuiltDigest;
      cooldownRemainingSec?: number;
    }
  | { success: false; error: string };

type ToggleShortlistResult =
  | { success: true; jobId: string; shortlisted: boolean }
  | { success: false; error: string };

export async function refreshUserDigest(): Promise<RefreshDigestResult> {
  const { userId } = await auth();
  if (!userId) {
    return { success: false, error: "Sign in to refresh your digest." };
  }

  try {
    const user = await syncCurrentUser();
    if (!user || user.clerkUserId !== userId) {
      return { success: false, error: "Account not found." };
    }

    const profile = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        aiProvider: true,
        encryptedApiKey: true,
        iv: true,
        authTag: true,
        lastDigestSentAt: true,
        preferredKeywords: true,
        preferredLocations: true,
      },
    });
    if (!profile) {
      return { success: false, error: "User profile not found." };
    }

    const digest = await getOrBuildCachedDigest(profile, {
      forceRefresh: true,
    });

    revalidatePath("/dashboard");
    return {
      success: true,
      digest,
      ...(digest.cooldownRemainingSec
        ? { cooldownRemainingSec: digest.cooldownRemainingSec }
        : {}),
    };
  } catch (error) {
    console.error("[Digest Action] Failed to refresh digest:", error);
    return {
      success: false,
      error: "Unable to refresh digest right now. Please try again shortly.",
    };
  }
}

export async function toggleJobShortlist(
  jobId: string,
): Promise<ToggleShortlistResult> {
  const { userId } = await auth();
  if (!userId) {
    return { success: false, error: "Sign in to save jobs." };
  }

  const normalizedJobId = typeof jobId === "string" ? jobId.trim() : "";
  if (!normalizedJobId) {
    return { success: false, error: "Invalid job ID." };
  }

  try {
    const user = await syncCurrentUser();
    if (!user || user.clerkUserId !== userId) {
      return { success: false, error: "Account not found." };
    }

    const existing = await prisma.jobShortlist.findUnique({
      where: {
        userId_jobId: {
          userId: user.id,
          jobId: normalizedJobId,
        },
      },
    });

    if (existing) {
      await prisma.jobShortlist.delete({
        where: { id: existing.id },
      });
      revalidatePath("/dashboard");
      return { success: true, jobId: normalizedJobId, shortlisted: false };
    }

    await prisma.jobShortlist.create({
      data: {
        userId: user.id,
        jobId: normalizedJobId,
      },
    });

    revalidatePath("/dashboard");
    return { success: true, jobId: normalizedJobId, shortlisted: true };
  } catch (error) {
    console.error("[Digest Action] Failed to toggle shortlist:", error);
    return {
      success: false,
      error: "Unable to update shortlist right now.",
    };
  }
}
