import { AiProvider } from "@prisma/client";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import {
  MAX_DIGEST_JOBS,
  matchJobsForUser,
  selectDigestJobs,
  type CandidateJob,
  type MatchedJob,
  type UserMatchCredentials,
} from "@/lib/ai-matcher";
import { getProviderLabel } from "@/lib/ai-provider";
import { normalizeJobDescriptionUrl } from "@/lib/normalizeJobDescriptionUrl";
import {
  categorizeJobRole,
  ROLE_CATEGORIES,
  type RoleCategory,
} from "@/lib/categorizeRole";
import { prisma } from "@/lib/prisma";
import {
  getResendFromAddress,
  getResendReplyTo,
  isResendSandboxSender,
} from "@/lib/resend";

interface DigestRecipient extends UserMatchCredentials {
  id: string;
  email: string;
  digestEmail: string | null;
  digestEmailVerified: boolean;
  lastDigestSentAt: Date | null;
  preferredKeywords: string[];
  preferredLocations: string[];
}

interface DigestSendOutcome {
  userId: string;
  timestampSaved: boolean;
}

interface PreparedDigest {
  recipient: DigestRecipient;
  targetEmail: string;
  jobs: CandidateJob[];
  mode: "byok" | "standard";
}

interface DigestPreview {
  userId: string;
  targetEmail: string;
  mode: "byok" | "standard";
  matchedJobCount: number;
  skippedReason?: string;
}

interface DigestSkipped {
  userId: string;
  reason: string;
}

interface DigestError {
  userId?: string;
  message: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getDhakaTodayString(): string {
  const dhakaParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dhaka",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).formatToParts(new Date());

  const month = dhakaParts.find((p) => p.type === "month")?.value || "";
  const day = dhakaParts.find((p) => p.type === "day")?.value || "";
  const year = dhakaParts.find((p) => p.type === "year")?.value || "";
  return `${month} ${day} ${year}`.trim();
}

function renderModeBadge(mode: "ai" | "keyword", provider?: AiProvider): string {
  if (mode === "ai" && provider) {
    const labelSafe = escapeHtml(getProviderLabel(provider));
    return `
      <span style="display: inline-block; background-color: rgba(16, 185, 129, 0.14); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.35); border-radius: 9999px; padding: 3px 10px; font-size: 11px; font-weight: 700;">
        Curated by ${labelSafe} AI
      </span>
    `;
  }

  return `
    <span style="display: inline-block; background-color: rgba(148, 163, 184, 0.14); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.3); border-radius: 9999px; padding: 3px 10px; font-size: 11px; font-weight: 700;">
      New Job Listings
    </span>
  `;
}

function buildDigestEmailHtml<T extends CandidateJob>({
  todayString,
  jobs,
  mode,
  provider,
}: {
  todayString: string;
  jobs: MatchedJob<T>[];
  mode: "ai" | "keyword";
  provider?: AiProvider;
}): string {
  const groupedJobs: Record<RoleCategory, MatchedJob<T>[]> = {
    All: [],
    "Full-Stack": [],
    Frontend: [],
    Backend: [],
    "AI / ML & Data": [],
    "DevOps & Cloud": [],
    "QA & Testing": [],
    "Other Roles": [],
  };

  for (const job of jobs) {
    groupedJobs[categorizeJobRole(job.title)].push(job);
  }

  const nonEmptyCategories = ROLE_CATEGORIES.filter(
    (category): category is Exclude<RoleCategory, "All"> =>
      category !== "All" && groupedJobs[category].length > 0,
  );
  const categorySummary = nonEmptyCategories
    .map((category) => `${category}: ${groupedJobs[category].length}`)
    .join(" &bull; ");

  const jobsListHtml =
    jobs.length > 0
      ? nonEmptyCategories
          .map((category) => {
            const categoryJobs = groupedJobs[category];
            const categoryJobsHtml = categoryJobs
              .map((job) => {
                const titleSafe = escapeHtml(job.title);
                const companySafe = escapeHtml(job.company);
                const locationSafe = job.location
                  ? escapeHtml(job.location)
                  : null;
                const experienceRequiredSafe = job.experienceRequired?.trim()
                  ? escapeHtml(job.experienceRequired.trim())
                  : null;
                const linkSafe = escapeHtml(normalizeJobDescriptionUrl(job.link));
                const aiSummarySafe = job.aiSummary
                  ? escapeHtml(job.aiSummary)
                  : null;

                const detailsHtml =
                  locationSafe || experienceRequiredSafe
                    ? `<div style="font-size: 12px; color: #cbd5e1;">${locationSafe ?? ""}${locationSafe && experienceRequiredSafe ? " &bull; " : ""}${experienceRequiredSafe ? `<span style="display: inline-block; background-color: rgba(56,189,248,0.12); color: #7dd3fc; border: 1px solid rgba(56,189,248,0.3); border-radius: 9999px; padding: 2px 7px; font-size: 11px;">${experienceRequiredSafe}</span>` : ""}</div>`
                    : "";

                const aiSummaryHtml = aiSummarySafe
                  ? `<p style="margin: 10px 0 0 0; padding: 9px 11px; background-color: rgba(15, 23, 42, 0.7); border-left: 3px solid #34d399; border-radius: 6px; font-size: 12px; color: #e2e8f0; line-height: 1.5;">${aiSummarySafe}</p>`
                  : "";

                const scoreBadgeHtml =
                  typeof job.relevanceScore === "number"
                    ? `<span style="display: inline-block; margin-left: 8px; background-color: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.35); border-radius: 9999px; padding: 1px 7px; font-size: 10px; font-weight: 700;">${job.relevanceScore}% Fit</span>`
                    : "";

                return `
                  <div style="background-color: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 18px; margin-bottom: 12px;">
                    <div style="margin-bottom: 12px;">
                      <div style="font-size: 11px; color: #38bdf8; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; margin-bottom: 6px;">
                        ${companySafe}${scoreBadgeHtml}
                      </div>
                      <h3 style="margin: 0 0 8px 0; font-size: 17px; line-height: 1.35;">
                        <a href="${linkSafe}" target="_blank" rel="noopener noreferrer" style="color: #ffffff; font-weight: 700; text-decoration: none;">
                          ${titleSafe}
                        </a>
                      </h3>
                      ${detailsHtml}
                      ${aiSummaryHtml}
                    </div>
                    <a href="${linkSafe}" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #38bdf8; color: #0f172a; padding: 8px 16px; border-radius: 7px; text-decoration: none; font-weight: 700; font-size: 12px;">
                      View Role &rarr;
                    </a>
                  </div>
                `;
              })
              .join("");

            return `
              <div style="margin: 18px 0 8px 0;">
                <div style="display: table; width: 100%; border-bottom: 1px solid #334155; padding-bottom: 8px; margin-bottom: 12px;">
                  <span style="display: table-cell; color: #38bdf8; font-size: 16px; font-weight: 800;">
                    ${category}
                  </span>
                  <span style="display: table-cell; width: 1%; text-align: right;">
                    <span style="display: inline-block; background-color: rgba(56,189,248,0.15); color: #38bdf8; border: 1px solid rgba(56,189,248,0.35); border-radius: 9999px; padding: 3px 9px; font-size: 11px; font-weight: 800;">
                      ${categoryJobs.length}
                    </span>
                  </span>
                </div>
                ${categoryJobsHtml}
              </div>
            `;
          })
          .join("")
      : `
        <div style="background-color: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 24px; margin-bottom: 14px; text-align: center;">
          <h2 style="margin: 0 0 10px 0; font-size: 20px; font-weight: 700; color: #ffffff; line-height: 1.35;">
            No new jobs found today
          </h2>
          <p style="margin: 0; font-size: 14px; color: #cbd5e1; line-height: 1.6;">
            All career boards were scanned successfully, and no new matching listings were posted for ${todayString}.
          </p>
        </div>
      `;

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>RoleClaw Daily Digest</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #38bdf8;">
        <div style="max-width: 620px; margin: 0 auto; padding: 28px 16px;">
          <div style="background-color: #1e293b; border: 1px solid #334155; border-radius: 16px; overflow: hidden; box-shadow: 0 12px 30px rgba(0,0,0,0.5);">
            
            <!-- Header Banner -->
            <div style="padding: 24px 28px; background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border-bottom: 1px solid #334155;">
              <div style="margin-bottom: 10px;">
                <span style="display: inline-block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #38bdf8; margin-right: 10px;">
                  Daily Intelligence Digest
                </span>
                ${jobs.length > 0 ? renderModeBadge(mode, provider) : ""}
              </div>
              <h1 style="margin: 0; font-size: 24px; font-weight: 800; color: #38bdf8; letter-spacing: -0.5px;">
                RoleClaw
              </h1>
              <p style="margin: 6px 0 0 0; font-size: 14px; color: #cbd5e1;">
                ${todayString} &bull; <strong style="color: #38bdf8;">${jobs.length}</strong> ${jobs.length === 1 ? "role" : "roles"} captured today
              </p>
              ${jobs.length > 0 ? `<p style="margin: 8px 0 0 0; font-size: 12px; color: #94a3b8; line-height: 1.6;">${categorySummary}</p>` : ""}
            </div>

            <!-- Digest Status -->
            <div style="padding: 22px 24px 10px 24px;">
              ${jobsListHtml}
            </div>

            <!-- Footer -->
            <div style="padding: 18px 24px; background-color: #0f172a; border-top: 1px solid #334155; text-align: center; color: #94a3b8; font-size: 11px; line-height: 1.6;">
              <p style="margin: 0 0 4px 0; font-weight: 600; color: #38bdf8;">RoleClaw &bull; Autonomous Career Crawler</p>
              <p style="margin: 0; color: #94a3b8;">Dispatched automatically once daily at 9:00 PM BST</p>
            </div>

          </div>
        </div>
      </body>
    </html>
  `;
}

function buildDigestEmailText<T extends CandidateJob>({
  todayString,
  jobs,
  mode,
  provider,
}: {
  todayString: string;
  jobs: MatchedJob<T>[];
  mode: "ai" | "keyword";
  provider?: AiProvider;
}): string {
  const modeLabel =
    mode === "ai" && provider
      ? `Curated by ${getProviderLabel(provider)} AI`
      : "Standard Keyword Match";

  const lines: string[] = [
    `RoleClaw Daily Digest - ${todayString}`,
    `${modeLabel} | ${jobs.length} ${jobs.length === 1 ? "role" : "roles"} captured today`,
    "",
  ];

  if (jobs.length === 0) {
    lines.push(
      `No new matching roles were posted for ${todayString}. All career boards were scanned successfully.`,
    );
  } else {
    for (const job of jobs) {
      const meta = [job.company, job.location, job.experienceRequired]
        .filter(Boolean)
        .join(" | ");
      lines.push(`- ${job.title}`);
      if (meta) lines.push(`  ${meta}`);
      if (job.aiSummary) lines.push(`  Summary: ${job.aiSummary}`);
      lines.push(`  Apply: ${job.link}`);
      lines.push("");
    }
  }

  lines.push("---");
  lines.push(
    "You are receiving this email because you have an account or alert configured on RoleClaw.",
  );
  return lines.join("\n");
}

function getTargetEmail(user: DigestRecipient): string {
  const customEmail = user.digestEmail?.trim();
  if (customEmail && user.digestEmailVerified === true) {
    return customEmail;
  }
  return user.email.trim();
}

function getDigestMode(user: DigestRecipient): "byok" | "standard" {
  return user.encryptedApiKey ? "byok" : "standard";
}

function filterJobsForUser(
  jobs: CandidateJob[],
  user: DigestRecipient,
): CandidateJob[] {
  const keywords = user.preferredKeywords
    .map((keyword) => keyword.trim().toLowerCase())
    .filter(Boolean);
  const locations = user.preferredLocations
    .map((location) => location.trim().toLowerCase())
    .filter(Boolean);

  return jobs.filter((job) => {
    const searchableText =
      `${job.title}\n${job.company}\n${job.description ?? ""}`.toLowerCase();
    const matchesKeyword =
      keywords.length === 0 ||
      keywords.some((keyword) => searchableText.includes(keyword));
    const jobLocation = job.location?.toLowerCase() ?? "";
    const matchesLocation =
      locations.length === 0 ||
      locations.some((location) => jobLocation.includes(location));

    return matchesKeyword && matchesLocation;
  });
}

async function prepareUserDigest(
  recipient: DigestRecipient,
): Promise<PreparedDigest> {
  const windowStart =
    recipient.lastDigestSentAt ??
    new Date(Date.now() - 24 * 60 * 60 * 1000);
  const freshJobs = await prisma.job.findMany({
    where: { createdAt: { gt: windowStart } },
    orderBy: { createdAt: "desc" },
  });

  return {
    recipient,
    targetEmail: getTargetEmail(recipient),
    jobs: filterJobsForUser(freshJobs, recipient),
    mode: getDigestMode(recipient),
  };
}

async function processUserDigest({
  prepared,
  todayString,
  resend,
  fromAddress,
  replyTo,
}: {
  prepared: PreparedDigest;
  todayString: string;
  resend: Resend;
  fromAddress: string;
  replyTo?: string;
}): Promise<DigestSendOutcome> {
  const candidateJobs = selectDigestJobs(prepared.jobs, MAX_DIGEST_JOBS);
  const matchResult = await matchJobsForUser({
    user: prepared.recipient,
    candidateJobs,
  });
  const matchedCount = matchResult.jobs.length;
  const subject = `RoleClaw Daily Digest - ${todayString} (${matchedCount} New Roles)`;

  const emailHtml = buildDigestEmailHtml({
    todayString,
    jobs: matchResult.jobs,
    mode: matchResult.mode,
    provider: matchResult.provider,
  });
  const emailText = buildDigestEmailText({
    todayString,
    jobs: matchResult.jobs,
    mode: matchResult.mode,
    provider: matchResult.provider,
  });

  const { error: resendError } = await resend.emails.send({
    from: fromAddress,
    to: prepared.targetEmail,
    ...(replyTo ? { replyTo } : {}),
    subject,
    html: emailHtml,
    text: emailText,
  });

  if (resendError) {
    throw new Error("Resend rejected digest delivery.");
  }

  let timestampSaved = true;
  try {
    await prisma.user.update({
      where: { id: prepared.recipient.id },
      data: { lastDigestSentAt: new Date() },
    });
  } catch {
    timestampSaved = false;
  }

  return {
    userId: prepared.recipient.id,
    timestampSaved,
  };
}

function buildOpsAlertHtml(failed: number, errors: DigestError[]): string {
  const items = errors
    .map((error) => `<li>${escapeHtml(error.message)}</li>`)
    .join("");

  return `<!doctype html>
    <html>
      <body style="font-family: Arial, sans-serif; color: #0f172a;">
        <h1>RoleClaw Digest Ops Alert</h1>
        <p>${failed} digest recipient(s) failed during the latest run.</p>
        <ul>${items}</ul>
      </body>
    </html>`;
}

function buildOpsAlertText(failed: number, errors: DigestError[]): string {
  return [
    "RoleClaw Digest Ops Alert",
    `${failed} digest recipient(s) failed during the latest run.`,
    "",
    ...errors.map((error) => `- ${error.message}`),
  ].join("\n");
}

async function sendOpsAlert({
  resend,
  fromAddress,
  alertEmail,
  failed,
  errors,
}: {
  resend: Resend;
  fromAddress: string;
  alertEmail: string | undefined;
  failed: number;
  errors: DigestError[];
}): Promise<boolean> {
  if (!alertEmail) {
    console.error("[Daily Digest] Ops alert not sent: ALERT_EMAIL is not configured.");
    return false;
  }

  try {
    const { error } = await resend.emails.send({
      from: fromAddress,
      to: alertEmail,
      subject: "RoleClaw Digest Ops Alert",
      html: buildOpsAlertHtml(failed, errors),
      text: buildOpsAlertText(failed, errors),
    });

    if (error) {
      console.error("[Daily Digest] Ops alert delivery failed.");
      return false;
    }

    return true;
  } catch {
    console.error("[Daily Digest] Ops alert delivery failed.");
    return false;
  }
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    console.error(
      "[Daily Digest] Server error: CRON_SECRET is not configured in environment variables.",
    );
    return NextResponse.json(
      { error: "Unauthorized: CRON_SECRET not configured" },
      { status: 401 },
    );
  }

  if (authHeader !== `Bearer ${cronSecret}`) {
    console.warn(
      "[Daily Digest] Unauthorized access attempt with invalid or missing token.",
    );
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isDryRun = new URL(request.url).searchParams.get("dryRun") === "true";
  let fromAddress = "";
  let replyTo: string | undefined;
  let alertEmail: string | undefined;
  let resendApiKey: string | undefined;
  let isSandbox = false;
  let todayString = "";
  const skipped: DigestSkipped[] = [];
  const errors: DigestError[] = [];
  const previews: DigestPreview[] = [];
  let sentCount = 0;
  let failedCount = 0;
  let adminAlertSent = false;
  let resend: Resend | undefined;

  try {
    fromAddress = getResendFromAddress();
    replyTo = getResendReplyTo();
    alertEmail = process.env.ALERT_EMAIL?.trim().toLowerCase() || undefined;
    resendApiKey = process.env.RESEND_API_KEY?.trim();
    isSandbox = isResendSandboxSender(fromAddress);
    todayString = getDhakaTodayString();

    const users = await prisma.user.findMany({
      where: { digestEnabled: true },
      select: {
        id: true,
        email: true,
        digestEmail: true,
        digestEmailVerified: true,
        lastDigestSentAt: true,
        preferredKeywords: true,
        preferredLocations: true,
        aiProvider: true,
        encryptedApiKey: true,
        iv: true,
        authTag: true,
      },
    });

    const preparationResults = await Promise.allSettled(
      users.map((user) => prepareUserDigest(user)),
    );
    const preparedDigests: PreparedDigest[] = [];

    for (const [index, result] of preparationResults.entries()) {
      const user = users[index];

      if (result.status === "rejected") {
        const reason = "Unable to evaluate matching jobs.";
        failedCount += 1;
        errors.push({ userId: user.id, message: reason });
        skipped.push({ userId: user.id, reason });
        previews.push({
          userId: user.id,
          targetEmail: getTargetEmail(user),
          mode: getDigestMode(user),
          matchedJobCount: 0,
          skippedReason: reason,
        });
        console.error("[Daily Digest] Failed to prepare a user digest.");
        continue;
      }

      const prepared = result.value;
      let skippedReason: string | undefined;

      if (!prepared.targetEmail) {
        skippedReason = "No primary or verified custom email address";
      } else if (
        isSandbox &&
        (!alertEmail ||
          prepared.targetEmail.toLowerCase() !== alertEmail)
      ) {
        skippedReason =
          "Resend sandbox only permits delivery to the account owner; recipient skipped.";
      } else if (prepared.jobs.length === 0) {
        skippedReason = "No new matching jobs";
      }

      previews.push({
        userId: prepared.recipient.id,
        targetEmail: prepared.targetEmail,
        mode: prepared.mode,
        matchedJobCount: prepared.jobs.length,
        ...(skippedReason ? { skippedReason } : {}),
      });

      if (skippedReason) {
        skipped.push({
          userId: prepared.recipient.id,
          reason: skippedReason,
        });
      } else {
        preparedDigests.push(prepared);
      }
    }

    if (isDryRun) {
      return NextResponse.json(
        {
          success: failedCount === 0,
          dryRun: true,
          sandbox: isSandbox,
          from: fromAddress,
          sent: 0,
          failed: failedCount,
          skipped,
          errors,
          adminAlertSent: false,
          previews,
        },
        { status: failedCount > 0 ? 500 : 200 },
      );
    }

    if (preparedDigests.length > 0 && !resendApiKey) {
      for (const prepared of preparedDigests) {
        failedCount += 1;
        errors.push({
          userId: prepared.recipient.id,
          message: "Email service is not configured.",
        });
      }
      console.error("[Daily Digest] Email service is not configured.");
    } else if (resendApiKey && preparedDigests.length > 0) {
      const resendClient = new Resend(resendApiKey);
      resend = resendClient;
      const results = await Promise.allSettled(
        preparedDigests.map((prepared) =>
          processUserDigest({
            prepared,
            todayString,
            resend: resendClient,
            fromAddress,
            replyTo,
          }),
        ),
      );

      for (const [index, result] of results.entries()) {
        if (result.status === "fulfilled") {
          sentCount += 1;
          if (!result.value.timestampSaved) {
            failedCount += 1;
            errors.push({
              userId: result.value.userId,
              message:
                "Digest sent, but duplicate-send protection could not be updated.",
            });
            console.error(
              "[Daily Digest] Sent digest timestamp could not be saved.",
            );
          }
          continue;
        }

        const recipient = preparedDigests[index].recipient;
        failedCount += 1;
        errors.push({
          userId: recipient.id,
          message: "Digest delivery failed.",
        });
        console.error("[Daily Digest] Failed to deliver a user digest.");
      }
    }

    if (failedCount > 0 && resendApiKey) {
      resend ??= new Resend(resendApiKey);
      adminAlertSent = await sendOpsAlert({
        resend,
        fromAddress,
        alertEmail,
        failed: failedCount,
        errors,
      });
    }

    console.log(
      `[Daily Digest] Run completed: sent=${sentCount}, failed=${failedCount}, skipped=${skipped.length}`,
    );

    return NextResponse.json(
      {
        success: failedCount === 0,
        sandbox: isSandbox,
        from: fromAddress,
        sent: sentCount,
        failed: failedCount,
        skipped,
        errors,
        adminAlertSent,
      },
      { status: failedCount > 0 ? 500 : 200 },
    );
  } catch {
    failedCount += 1;
    errors.push({ message: "Digest run failed unexpectedly." });
    console.error("[Daily Digest] Unhandled digest run error.");

    if (!isDryRun && resendApiKey) {
      try {
        resend ??= new Resend(resendApiKey);
        adminAlertSent = await sendOpsAlert({
          resend,
          fromAddress,
          alertEmail,
          failed: failedCount,
          errors,
        });
      } catch {
        console.error("[Daily Digest] Ops alert could not be initialized.");
      }
    }

    return NextResponse.json(
      {
        success: false,
        sandbox: isSandbox,
        from: fromAddress,
        sent: sentCount,
        failed: failedCount,
        skipped,
        errors,
        adminAlertSent,
        ...(isDryRun ? { dryRun: true, previews } : {}),
      },
      { status: 500 },
    );
  }
}