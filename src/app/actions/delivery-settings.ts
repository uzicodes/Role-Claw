"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { syncCurrentUser } from "@/lib/currentUser";
import { prisma } from "@/lib/prisma";

type UpdateDeliverySettingsResult =
  | {
      success: true;
      digestEmail: string | null;
      digestEmailVerified: boolean;
    }
  | { success: false; error: string };

type ClearCustomDigestEmailResult =
  | { success: true }
  | { success: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizePreferences(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > 30) return null;
  const normalized: string[] = [];

  for (const item of value) {
    if (typeof item !== "string" || item.trim().length > 60) return null;

    const preference = item.trim().toLowerCase();
    if (preference && !normalized.includes(preference)) {
      normalized.push(preference);
    }
  }

  return normalized;
}

function isValidEmail(value: string): boolean {
  return (
    value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  );
}

async function getAuthenticatedUser() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return {
        user: null,
        error: "Sign in before updating delivery settings.",
      };
    }

    const user = await syncCurrentUser();
    if (!user || user.clerkUserId !== userId) {
      return {
        user: null,
        error: "Your account could not be found. Please refresh and try again.",
      };
    }

    return { user, error: null };
  } catch {
    return {
      user: null,
      error: "Unable to load your account. Please try again.",
    };
  }
}

export async function updateDeliverySettings(
  input: unknown,
): Promise<UpdateDeliverySettingsResult> {
  if (
    !isRecord(input) ||
    typeof input.digestEnabled !== "boolean" ||
    typeof input.digestEmail !== "string"
  ) {
    return {
      success: false,
      error: "The delivery settings are invalid. Please review and try again.",
    };
  }

  const preferredKeywords = normalizePreferences(input.preferredKeywords);
  const preferredLocations = normalizePreferences(input.preferredLocations);
  if (!preferredKeywords || !preferredLocations) {
    return {
      success: false,
      error:
        "Use up to 30 keywords and locations, with each entry 60 characters or fewer.",
    };
  }

  const requestedEmail = input.digestEmail.trim().toLowerCase();
  if (requestedEmail && !isValidEmail(requestedEmail)) {
    return {
      success: false,
      error: "Enter a valid email address or leave the field blank.",
    };
  }

  const { user, error } = await getAuthenticatedUser();
  if (!user) {
    return { success: false, error: error ?? "Unable to load your account." };
  }

  const digestEmail =
    requestedEmail && requestedEmail !== user.email ? requestedEmail : null;
  const digestEmailChanged = digestEmail !== user.digestEmail;
  const digestEmailVerified =
    digestEmail !== null && !digestEmailChanged
      ? user.digestEmailVerified
      : false;

  try {
    await prisma.user.update({
      where: { clerkUserId: user.clerkUserId },
      data: {
        digestEnabled: input.digestEnabled,
        preferredKeywords,
        preferredLocations,
        digestEmail,
        digestEmailVerified,
      },
    });
  } catch {
    return {
      success: false,
      error: "Unable to save delivery settings. Please try again.",
    };
  }

  revalidatePath("/dashboard");
  return {
    success: true,
    digestEmail,
    digestEmailVerified,
  };
}

export async function clearCustomDigestEmail(): Promise<ClearCustomDigestEmailResult> {
  const { user, error } = await getAuthenticatedUser();
  if (!user) {
    return { success: false, error: error ?? "Unable to load your account." };
  }

  try {
    await prisma.user.update({
      where: { clerkUserId: user.clerkUserId },
      data: {
        digestEmail: null,
        digestEmailVerified: false,
      },
    });
  } catch {
    return {
      success: false,
      error: "Unable to reset the digest email. Please try again.",
    };
  }

  revalidatePath("/dashboard");
  return { success: true };
}
