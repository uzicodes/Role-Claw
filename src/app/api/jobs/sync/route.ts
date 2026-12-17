
import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { normalizeJobDescriptionUrl } from '@/lib/normalizeJobDescriptionUrl';

type IncomingJob = Record<string, unknown> & {
  title: string;
  company: string;
  link: string;
  description?: string | null;
  experienceRequired?: string | null;
  experience?: string | null;
};

interface ScrapeBoardResult {
  name: string;
  url: string;
  status: 'ok' | 'error';
  method: 'ats-json' | 'browser';
  jobsFound: number;
  error?: string;
}

interface IncomingScrapeStats {
  totalBoards: number;
  succeededBoards: number;
  failedBoards: number;
  newJobsFound: number;
  durationMs: number;
  boardResults: ScrapeBoardResult[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0
  );
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isOptionalString(
  value: unknown,
  maxLength: number,
): value is string | null | undefined {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.length <= maxLength)
  );
}

function isIncomingJob(job: unknown): job is IncomingJob {
  if (!isRecord(job)) return false;

  if (
    typeof job.title !== 'string' ||
    !job.title.trim() ||
    job.title.length > 300
  ) {
    return false;
  }

  if (
    typeof job.company !== 'string' ||
    !job.company.trim() ||
    job.company.length > 300
  ) {
    return false;
  }

  if (
    typeof job.link !== 'string' ||
    !job.link.trim() ||
    !isHttpUrl(job.link.trim())
  ) {
    return false;
  }

  if (!isOptionalString(job.description, 20000)) return false;
  if (!isOptionalString(job.experienceRequired, 200)) return false;
  if (!isOptionalString(job.experience, 200)) return false;
  if (!isOptionalString(job.location, 300)) return false;
  if (!isOptionalString(job.salary, 300)) return false;

  if (
    job.matchScore !== undefined &&
    job.matchScore !== null &&
    (
      typeof job.matchScore !== 'number' ||
      !Number.isFinite(job.matchScore) ||
      job.matchScore < 1 ||
      job.matchScore > 100
    )
  ) {
    return false;
  }

  return true;
}

function normalizeExperienceRequired(
  value: string | null | undefined,
): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  const normalized = value.trim();

  if (
    ['', 'n/a', 'not mentioned', 'none'].includes(
      normalized.toLowerCase(),
    )
  ) {
    return null;
  }

  return normalized;
}

function isScrapeBoardResult(value: unknown): value is ScrapeBoardResult {
  if (!isRecord(value)) return false;

  return (
    typeof value.name === 'string' &&
    typeof value.url === 'string' &&
    isHttpUrl(value.url) &&
    (value.status === 'ok' || value.status === 'error') &&
    (value.method === 'ats-json' || value.method === 'browser') &&
    isNonNegativeInteger(value.jobsFound) &&
    (value.error === undefined || typeof value.error === 'string')
  );
}

function isIncomingScrapeStats(
  value: unknown,
): value is IncomingScrapeStats {
  if (!isRecord(value) || !Array.isArray(value.boardResults)) {
    return false;
  }

  if (!value.boardResults.every(isScrapeBoardResult)) {
    return false;
  }

  const succeededBoards = value.boardResults.filter(
    (board) => board.status === 'ok',
  ).length;

  const failedBoards = value.boardResults.length - succeededBoards;

  const extractedJobs = value.boardResults.reduce(
    (total, board) => total + board.jobsFound,
    0,
  );

  return (
    isNonNegativeInteger(value.totalBoards) &&
    isNonNegativeInteger(value.succeededBoards) &&
    isNonNegativeInteger(value.failedBoards) &&
    isNonNegativeInteger(value.newJobsFound) &&
    isNonNegativeInteger(value.durationMs) &&
    value.totalBoards === value.boardResults.length &&
    value.succeededBoards === succeededBoards &&
    value.failedBoards === failedBoards &&
    value.newJobsFound === extractedJobs
  );
}

function getDhakaDate(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).formatToParts(new Date());

  const month = parts.find((part) => part.type === 'month')?.value ?? '';
  const day = parts.find((part) => part.type === 'day')?.value ?? '';
  const year = parts.find((part) => part.type === 'year')?.value ?? '';

  return `${month} ${day} ${year}`.trim();
}

export async function POST(req: Request) {
  try {
    // 1. Check server configuration and authenticate the scraper.
    const apiSecret = process.env.API_SECRET_KEY;

    if (!apiSecret) {
      console.error('API_SECRET_KEY is not configured.');
      return NextResponse.json(
        { error: 'Server authentication is not configured.' },
        { status: 500 },
      );
    }

    const authHeader = req.headers.get('authorization');

    if (authHeader !== `Bearer ${apiSecret}`) {
      return NextResponse.json(
        { error: 'Unauthorized scraper access.' },
        { status: 401 },
      );
    }

    // 2. Parse and validate the request body.
    let payload: unknown;

    try {
      payload = await req.json();
    } catch {
      return NextResponse.json(
        { error: 'Request body must contain valid JSON.' },
        { status: 400 },
      );
    }

    if (!isRecord(payload)) {
      return NextResponse.json(
        { error: 'Invalid payload.' },
        { status: 400 },
      );
    }

    const jobs = payload.jobs === undefined ? [] : payload.jobs;
    const scrapeStats =
      payload.scrapeStats === undefined
        ? undefined
        : payload.scrapeStats;

    if (!Array.isArray(jobs)) {
      return NextResponse.json(
        { error: 'Jobs must be an array.' },
        { status: 400 },
      );
    }

    if (jobs.length > 500) {
      return NextResponse.json(
        { error: 'A maximum of 500 jobs can be synced per request.' },
        { status: 400 },
      );
    }

    if (jobs.length === 0 && scrapeStats === undefined) {
      return NextResponse.json(
        { error: 'No jobs or scrape statistics found in payload.' },
        { status: 400 },
      );
    }

    if (!jobs.every(isIncomingJob)) {
      return NextResponse.json(
        {
          error:
            'Invalid job payload. Each job must include a valid title, company, HTTP(S) link, and valid optional fields.',
        },
        { status: 400 },
      );
    }

    if (
      scrapeStats !== undefined &&
      !isIncomingScrapeStats(scrapeStats)
    ) {
      return NextResponse.json(
        { error: 'Invalid scrapeStats payload.' },
        { status: 400 },
      );
    }

    // 3. Prepare records for Prisma.
    const currentDhakaDate = getDhakaDate();

    const newJobs = jobs.map((job: IncomingJob) => ({
      title: job.title.trim(),
      description:
        typeof job.description === 'string'
          ? job.description.trim().slice(0, 20000) || null
          : null,
      company: job.company.trim(),
      location:
        typeof job.location === 'string'
          ? job.location.trim() || null
          : null,
      salary:
        typeof job.salary === 'string'
          ? job.salary.trim() || null
          : null,
      experienceRequired: normalizeExperienceRequired(
        job.experienceRequired ?? job.experience,
      ),
      link: normalizeJobDescriptionUrl(job.link.trim()),
      matchScore:
        typeof job.matchScore === 'number'
          ? job.matchScore
          : null,
      scrapedDate: currentDhakaDate,
    }));

    // 4. Insert jobs. skipDuplicates relies on your database's unique
    // constraints; result.count reports the number actually inserted.
    let added = 0;

    if (newJobs.length > 0) {
      const result = await prisma.job.createMany({
        data: newJobs,
        skipDuplicates: true,
      });

      added = result.count;

      // Backfill experienceRequired on existing jobs if newly extracted
      const jobsWithExperience = newJobs.filter(
        (job): job is typeof job & { experienceRequired: string } =>
          job.experienceRequired !== null,
      );

      if (jobsWithExperience.length > 0) {
        await Promise.all(
          jobsWithExperience.map((job) =>
            prisma.job.updateMany({
              where: {
                link: job.link,
                experienceRequired: null,
              },
              data: {
                experienceRequired: job.experienceRequired,
              },
            }),
          ),
        );
      }
    }

    const duplicatesSkipped = newJobs.length - added;

    // 5. Save scrape health statistics separately from job insertion.
    if (scrapeStats !== undefined) {
      const boardResults: Prisma.InputJsonObject[] =
        scrapeStats.boardResults.map((board) => ({
          name: board.name,
          url: board.url,
          status: board.status,
          method: board.method,
          jobsFound: board.jobsFound,
          ...(board.error === undefined
            ? {}
            : { error: board.error }),
        }));

      const pruneBefore = new Date(
        Date.now() - 30 * 24 * 60 * 60 * 1000,
      );

      await prisma.$transaction([
        prisma.scrapeRun.create({
          data: {
            totalBoards: scrapeStats.totalBoards,
            succeededBoards: scrapeStats.succeededBoards,
            failedBoards: scrapeStats.failedBoards,
            newJobsFound: scrapeStats.newJobsFound,
            durationMs: scrapeStats.durationMs,
            boardResults,
          },
        }),

        prisma.scrapeRun.deleteMany({
          where: {
            createdAt: {
              lt: pruneBefore,
            },
          },
        }),
      ]);
    }

    // 6. Return insertion and duplicate information.
    return NextResponse.json({
      success: true,
      received: jobs.length,
      added,
      duplicatesSkipped,
      scrapeRunRecorded: scrapeStats !== undefined,
    });
  } catch (error) {
    console.error('Job Sync Error:', error);

    return NextResponse.json(
      { error: 'Internal server error during sync.' },
      { status: 500 },
    );
  }
}
