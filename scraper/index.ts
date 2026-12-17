
import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import Groq from 'groq-sdk';

import {
  tryFetchAtsJobs,
  type RawScrapedJob,
} from './atsAdapter';

import { TARGET_URLS } from './targets';

import { normalizeJobDescriptionUrl } from '../src/lib/normalizeJobDescriptionUrl';
import { extractExperienceFallback } from './extractExperience';

import type {
  Browser,
  BrowserContext,
  Page,
} from 'patchright';

// --------------------------------------------------
// INITIALIZATION
// --------------------------------------------------

const __dirname = path.dirname(fileURLToPath(import.meta.url));

if (
  !process.env.PLAYWRIGHT_BROWSERS_PATH &&
  process.platform === 'win32'
) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(
    __dirname,
    '.pw-browsers',
  );
}

const { chromium } = await import('patchright');

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const CONFIG = {
  syncApiUrl:
    process.env.SYNC_API_URL ||
    'http://localhost:3000/api/jobs/sync',

  apiSecretKey: (process.env.API_SECRET_KEY || '')
    .trim()
    .replace(/^["']|["']$/g, ''),

  groqApiKey: (process.env.GROQ_API_KEY || '')
    .trim()
    .replace(/^["']|["']$/g, ''),

  groqModel:
    process.env.GROQ_MODEL ||
    'openai/gpt-oss-120b',

  // Groq retry settings
  groqMaxAttempts: 4,
  groqBaseRetryMs: 5000,
  groqMaxRetryMs: 60000,

  // API sync settings
  syncMaxAttempts: 3,
  syncRetryMs: 3000,

  // Browser settings
  navigationTimeoutMs: 60000,
  pageSettleMs: 3000,

  // AI input limit
  maxContentCharacters: 12000,

  // Prevent excessively large requests
  maxJobsPerBoard: 200,
};

// --------------------------------------------------
// TYPES
// --------------------------------------------------

interface ScrapedJob {
  title: string;
  description?: string | null;
  company: string;
  location?: string | null;
  salary?: string | null;
  experienceRequired: string | null;
  link: string;
  matchScore?: number | null;
}

type BoardScrapeResult = {
  name: string;
  url: string;
  status: 'ok' | 'error';
  method: 'ats-json' | 'browser';
  jobsFound: number;
  error?: string;
};

interface ScrapeStats {
  totalBoards: number;
  succeededBoards: number;
  failedBoards: number;
  newJobsFound: number;
  durationMs: number;
  boardResults: BoardScrapeResult[];
}

// --------------------------------------------------
// CUSTOM ERRORS
// --------------------------------------------------

class GroqDailyQuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GroqDailyQuotaError';
  }
}

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error);
}

function getErrorStatus(error: unknown): number | undefined {
  if (!isRecord(error)) return undefined;

  return typeof error.status === 'number'
    ? error.status
    : undefined;
}

function getErrorHeader(
  error: unknown,
  headerName: string,
): string | null {
  if (!isRecord(error)) return null;

  const headers = error.headers;

  if (!headers || typeof headers !== 'object') {
    return null;
  }

  const headerObject = headers as {
    get?: (name: string) => string | null;
    [key: string]: unknown;
  };

  if (typeof headerObject.get === 'function') {
    return headerObject.get(headerName);
  }

  const value =
    headerObject[headerName] ??
    headerObject[headerName.toLowerCase()];

  return typeof value === 'string'
    ? value
    : null;
}

function isDailyQuotaError(error: unknown): boolean {
  const message = getErrorMessage(error).toLowerCase();

  return (
    getErrorStatus(error) === 429 &&
    /tokens per day|token per day|daily token|daily limit|daily quota|\btpd\b|per-day limit/.test(
      message,
    )
  );
}

function isRetryableGroqError(error: unknown): boolean {
  const status = getErrorStatus(error);

  return (
    status === 408 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  );
}

function getRetryDelay(
  error: unknown,
  attempt: number,
  baseMs: number,
  maxMs: number,
): number {
  const retryAfter = getErrorHeader(error, 'retry-after');

  if (retryAfter) {
    const seconds = Number(retryAfter);

    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, maxMs);
    }

    const retryDate = Date.parse(retryAfter);

    if (Number.isFinite(retryDate)) {
      return Math.min(
        Math.max(retryDate - Date.now(), 0),
        maxMs,
      );
    }
  }

  const retryAfterMs = getErrorHeader(
    error,
    'retry-after-ms',
  );

  if (retryAfterMs) {
    const milliseconds = Number(retryAfterMs);

    if (
      Number.isFinite(milliseconds) &&
      milliseconds >= 0
    ) {
      return Math.min(milliseconds, maxMs);
    }
  }

  // Exponential backoff with a small random jitter.
  const exponentialDelay = Math.min(
    baseMs * 2 ** (attempt - 1),
    maxMs,
  );

  return Math.min(
    exponentialDelay + Math.floor(Math.random() * 1000),
    maxMs,
  );
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);

    return (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:'
    );
  } catch {
    return false;
  }
}

function getBoardName(url: string): string {
  const parsedUrl = new URL(url);

  const atsHosts = new Set([
    'boards.greenhouse.io',
    'job-boards.greenhouse.io',
    'jobs.lever.co',
    'jobs.ashbyhq.com',
    'apply.workable.com',
  ]);

  if (atsHosts.has(parsedUrl.hostname.toLowerCase())) {
    const slug = parsedUrl.pathname
      .split('/')
      .filter(Boolean)[0];

    if (slug) {
      return decodeURIComponent(slug);
    }
  }

  return parsedUrl.hostname.replace(/^www\./i, '');
}

function isApplicationActionLabel(text: string): boolean {
  return /^(?:apply\b.*|submit\b.*|start application\b.*|continue application\b.*)$/i.test(
    text.replace(/\s+/g, ' ').trim(),
  );
}

// --------------------------------------------------
// ATS CONTENT FORMATTING
// --------------------------------------------------

function formatAtsJobs(
  jobs: RawScrapedJob[],
): string {
  return jobs
    .map((job, index) => {
      const lines = [
        `Job ${index + 1}: ${job.title} [LINK: ${job.link}]`,
        `Company: ${job.company}`,
        job.location
          ? `Location: ${job.location}`
          : null,
        job.department
          ? `Department: ${job.department}`
          : null,
        job.workType
          ? `Work type: ${job.workType}`
          : null,
        job.description
          ? `Description:\n${job.description}`
          : null,
      ];

      return lines
        .filter(
          (line): line is string => line !== null,
        )
        .join('\n');
    })
    .join('\n\n');
}

// --------------------------------------------------
// AI RESPONSE VALIDATION
// --------------------------------------------------

function normalizeExtractedJobs(
  value: unknown,
): ScrapedJob[] {
  if (!isRecord(value) || !Array.isArray(value.jobs)) {
    throw new Error(
      'AI response did not contain a valid jobs array.',
    );
  }

  const normalizedJobs: ScrapedJob[] = [];

  for (const item of value.jobs) {
    if (!isRecord(item)) continue;

    const title =
      typeof item.title === 'string'
        ? item.title.trim()
        : '';

    const company =
      typeof item.company === 'string'
        ? item.company.trim()
        : '';

    const rawLink =
      typeof item.link === 'string'
        ? item.link.trim()
        : '';

    if (
      !title ||
      !company ||
      !rawLink ||
      !isValidHttpUrl(rawLink)
    ) {
      console.warn(
        '⚠️ Skipping incomplete job record:',
        {
          title: Boolean(title),
          company: Boolean(company),
          link: Boolean(
            rawLink && isValidHttpUrl(rawLink),
          ),
        },
      );

      continue;
    }

    const description =
      typeof item.description === 'string'
        ? item.description.slice(0, 20000)
        : null;

    const rawExperience =
      typeof item.experienceRequired === 'string'
        ? item.experienceRequired.trim() || null
        : typeof item.experience === 'string'
          ? item.experience.trim() || null
          : null;

    const experienceRequired =
      rawExperience ??
      extractExperienceFallback({
        title,
        description,
      });

    const location =
      typeof item.location === 'string'
        ? item.location.trim() || null
        : null;

    const salary =
      typeof item.salary === 'string'
        ? item.salary.trim() || null
        : null;

    const matchScore =
      typeof item.matchScore === 'number' &&
      Number.isFinite(item.matchScore) &&
      item.matchScore >= 1 &&
      item.matchScore <= 100
        ? item.matchScore
        : null;

    normalizedJobs.push({
      title,
      company,
      description,
      location,
      salary,
      experienceRequired,
      link: normalizeJobDescriptionUrl(rawLink),
      matchScore,
    });

    if (normalizedJobs.length >= CONFIG.maxJobsPerBoard) {
      console.warn(
        `⚠️ Reached maximum of ${CONFIG.maxJobsPerBoard} jobs for this board.`,
      );
      break;
    }
  }

  return normalizedJobs;
}

// --------------------------------------------------
// GROQ AI EXTRACTION
// --------------------------------------------------

async function extractJobsWithGroq(
  groq: Groq,
  url: string,
  content: string,
): Promise<ScrapedJob[]> {
  const systemPrompt = `
You are an expert IT recruiter.

Extract ALL technology and software-related job postings
from the provided careers page.

INCLUDE:
- Software Engineering
- Frontend Development
- Backend Development
- Full Stack Development
- Web Development
- Mobile Development
- DevOps and Cloud Engineering
- QA and Software Testing
- Data Science
- Artificial Intelligence and Machine Learning
- UI/UX Design
- IT Support
- IT Infrastructure
- Cybersecurity

IGNORE:
- HR
- Finance
- Sales
- Marketing
- Administrative roles unrelated to technology

OUTPUT REQUIREMENTS:

Return ONLY one valid JSON object containing a "jobs" array.

Every job must follow this structure:

{
  "jobs": [
    {
      "title": "Software Engineer",
      "description": "Role description or null",
      "company": "Company name",
      "location": "Dhaka, Bangladesh or null",
      "salary": "Salary range or null",
      "experienceRequired": "0-2 yrs | 2-4 yrs | 3+ yrs | 5+ yrs | Entry Level | Mid Level | Senior | Intern | null",
      "link": "https://example.com/job-details",
      "matchScore": 85
    }
  ]
}

STRICT RULES:

1. Never invent job postings.
2. Extract only jobs actually present on the page.
3. Preserve the exact job title.
4. Infer the company name from page context or domain.
5. Return null if salary is unavailable.
6. Return null if location is unavailable.
7. For experienceRequired, extract exact concise values when present (e.g., "0-2 yrs", "2-4 yrs", "3+ yrs", "5+ yrs", "Entry Level", "Mid Level", "Senior", "Intern"), or infer from obvious seniority titles when explicit years are absent; return null only when genuinely unknown.
9. Prefer individual job detail URLs.
10. Never use an application form URL.
11. Never use Apply or Submit button URLs.
12. If no individual detail URL exists, use the target page URL.
13. Return matchScore between 1 and 100.
14. Return an empty jobs array when no relevant jobs exist.
15. Do not include Markdown code fences.
16. Do not include explanations outside JSON.

Return JSON only.
`;

  for (
    let attempt = 1;
    attempt <= CONFIG.groqMaxAttempts;
    attempt++
  ) {
    try {
      const completion =
        await groq.chat.completions.create({
          messages: [
            {
              role: 'system',
              content: systemPrompt,
            },
            {
              role: 'user',
              content:
                `Target URL: ${url}\n\n` +
                `Page content:\n${content}`,
            },
          ],

          model: CONFIG.groqModel,

          response_format: {
            type: 'json_object',
          },
        });

      const rawResponse =
        completion.choices?.[0]?.message?.content;

      if (!rawResponse) {
        throw new Error(
          'Groq returned an empty response.',
        );
      }

      let parsed: unknown;

      try {
        parsed = JSON.parse(rawResponse);
      } catch {
        throw new Error(
          'Groq returned invalid JSON.',
        );
      }

      return normalizeExtractedJobs(parsed);
    } catch (error) {
      // Daily quota exhaustion cannot be solved by
      // repeatedly retrying the same request.
      if (isDailyQuotaError(error)) {
        throw new GroqDailyQuotaError(
          `Groq daily token quota exhausted: ${getErrorMessage(error)}`,
        );
      }

      if (
        !isRetryableGroqError(error) ||
        attempt === CONFIG.groqMaxAttempts
      ) {
        throw error;
      }

      const delay = getRetryDelay(
        error,
        attempt,
        CONFIG.groqBaseRetryMs,
        CONFIG.groqMaxRetryMs,
      );

      console.warn(
        `⚠️ Groq error (${getErrorStatus(error) ?? 'unknown'}). ` +
          `Retry ${attempt}/${CONFIG.groqMaxAttempts - 1} ` +
          `in ${Math.ceil(delay / 1000)} seconds.`,
      );

      await sleep(delay);
    }
  }

  throw new Error(
    'Groq extraction failed after all retry attempts.',
  );
}

// --------------------------------------------------
// JOB SYNC
// --------------------------------------------------

async function syncJobs(
  syncUrl: string,
  apiSecretKey: string,
  jobs: ScrapedJob[],
): Promise<void> {
  for (
    let attempt = 1;
    attempt <= CONFIG.syncMaxAttempts;
    attempt++
  ) {
    let response: Response;

    try {
      response = await fetch(syncUrl, {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiSecretKey}`,
        },

        body: JSON.stringify({
          jobs,
        }),
      });
    } catch (error) {
      if (attempt === CONFIG.syncMaxAttempts) {
        throw error;
      }

      console.warn(
        `⚠️ Sync connection error. ` +
          `Retry ${attempt}/${CONFIG.syncMaxAttempts}.`,
      );

      await sleep(CONFIG.syncRetryMs);
      continue;
    }

    const retryableStatuses = [
      408,
      429,
      500,
      502,
      503,
      504,
    ];

    if (
      !response.ok &&
      retryableStatuses.includes(response.status) &&
      attempt < CONFIG.syncMaxAttempts
    ) {
      const retryAfter =
        response.headers.get('retry-after');

      const retrySeconds = retryAfter
        ? Number(retryAfter)
        : NaN;

      const delay = Number.isFinite(retrySeconds)
        ? Math.min(retrySeconds * 1000, 30000)
        : CONFIG.syncRetryMs * attempt;

      console.warn(
        `⚠️ Sync API returned ${response.status}. ` +
          `Retrying in ${Math.ceil(delay / 1000)} seconds.`,
      );

      await response.body?.cancel();

      await sleep(delay);
      continue;
    }

    const responseText = await response.text();

    let result: unknown;

    try {
      result = JSON.parse(responseText);
    } catch {
      result = responseText;
    }

    if (!response.ok) {
      throw new Error(
        `Sync API returned ${response.status}: ${responseText}`,
      );
    }

    if (isRecord(result)) {
      console.log(
        `📥 Sync result: ` +
          `received=${String(result.received ?? 'N/A')}, ` +
          `inserted=${String(result.added ?? 'N/A')}, ` +
          `duplicates=${String(result.duplicatesSkipped ?? 'N/A')}`,
      );
    } else {
      console.log('📥 Sync response:', result);
    }

    return;
  }

  throw new Error(
    'Job sync failed after all retry attempts.',
  );
}

// --------------------------------------------------
// SCRAPE STATISTICS REPORTING
// --------------------------------------------------

async function reportScrapeStats(
  syncUrl: string,
  apiSecretKey: string,
  scrapeStats: ScrapeStats,
): Promise<void> {
  for (
    let attempt = 1;
    attempt <= CONFIG.syncMaxAttempts;
    attempt++
  ) {
    let response: Response;

    try {
      response = await fetch(syncUrl, {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiSecretKey}`,
        },

        body: JSON.stringify({
          jobs: [],
          scrapeStats,
        }),
      });
    } catch (error) {
      if (attempt === CONFIG.syncMaxAttempts) {
        throw error;
      }

      console.warn(
        `⚠️ Statistics connection failed. Retry ${attempt}.`,
      );

      await sleep(CONFIG.syncRetryMs);
      continue;
    }

    if (response.ok) {
      console.log('📈 Scrape health report saved.');
      return;
    }

    const responseText = await response.text();

    const retryableStatuses = [
      408,
      429,
      500,
      502,
      503,
      504,
    ];

    if (
      !retryableStatuses.includes(response.status) ||
      attempt === CONFIG.syncMaxAttempts
    ) {
      throw new Error(
        `Failed to report scrape health. ` +
          `HTTP ${response.status}: ${responseText}`,
      );
    }

    console.warn(
      `⚠️ Statistics API returned ${response.status}. Retrying.`,
    );

    await sleep(CONFIG.syncRetryMs * attempt);
  }
}

// --------------------------------------------------
// MAIN SCRAPER
// --------------------------------------------------

async function runScraper(): Promise<void> {
  const runStartedAt = Date.now();

  console.log('='.repeat(60));
  console.log('🚀 RoleRadar Job Scraper starting up...');
  console.log(
    `📋 Total Job Boards Queued: ${TARGET_URLS.length}`,
  );
  console.log('='.repeat(60));

  // -----------------------------------------------
  // ENVIRONMENT VALIDATION
  // -----------------------------------------------

  if (
    !CONFIG.groqApiKey ||
    CONFIG.groqApiKey === 'your_key_here'
  ) {
    console.error(
      '❌ Missing or default GROQ_API_KEY.',
    );
    process.exitCode = 1;
    return;
  }

  if (!CONFIG.apiSecretKey) {
    console.error(
      '❌ Missing API_SECRET_KEY.',
    );
    process.exitCode = 1;
    return;
  }

  // -----------------------------------------------
  // SYNC URL NORMALIZATION
  // -----------------------------------------------

  const normalizedSyncUrl = (() => {
    const trimmed = CONFIG.syncApiUrl
      .trim()
      .replace(/\/+$/, '');

    return trimmed.endsWith('/api/jobs/sync')
      ? trimmed
      : `${trimmed}/api/jobs/sync`;
  })();

  console.log(
    `📡 Sync Endpoint: ${normalizedSyncUrl}`,
  );

  console.log(
    `🤖 AI Engine: Groq (${CONFIG.groqModel})\n`,
  );

  // -----------------------------------------------
  // SCRAPER STATE
  // -----------------------------------------------

  let browser: Browser | undefined;
  let context: BrowserContext | undefined;

  let completedCount = 0;
  let failedCount = 0;

  let groqQuotaExhausted = false;

  const boardResults: BoardScrapeResult[] = [];

  try {
    const groq = new Groq({
      apiKey: CONFIG.groqApiKey,

      // Disable SDK automatic retries so our own
      // retry and quota handling remains predictable.
      maxRetries: 0,
    });

    // ---------------------------------------------
    // PROCESS JOB BOARDS SEQUENTIALLY
    // ---------------------------------------------

    for (
      let index = 0;
      index < TARGET_URLS.length;
      index++
    ) {
      const url = TARGET_URLS[index];

      const board = {
        name: getBoardName(url),
        url,
      };

      console.log('\n' + '-'.repeat(60));

      console.log(
        `🎯 Processing Job Board [${index + 1}/${TARGET_URLS.length}]: ${url}`,
      );

      console.log('-'.repeat(60));

      // -------------------------------------------
      // STOP AFTER DAILY QUOTA EXHAUSTION
      // -------------------------------------------

      if (groqQuotaExhausted) {
        const message =
          'Skipped because Groq daily token quota was exhausted earlier in this run.';

        boardResults.push({
          ...board,
          status: 'error',
          method: 'browser',
          jobsFound: 0,
          error: message,
        });

        failedCount++;

        console.warn(
          `⏭️ ${board.name}: ${message}`,
        );

        continue;
      }

      let method: BoardScrapeResult['method'] = 'browser';
      let jobsFound = 0;

      let page: Page | undefined;

      try {
        // -----------------------------------------
        // TRY ATS JSON FIRST
        // -----------------------------------------

        const atsResult = await tryFetchAtsJobs(board);

        let extractedContent: string;

        if (atsResult.handled) {
          method = 'ats-json';

          console.log(
            `⚡ [ATS JSON] ${board.name}: fetched ${atsResult.jobs.length} postings.`,
          );

          if (atsResult.jobs.length === 0) {
            console.log(
              `ℹ️ No postings found on ${url}.`,
            );

            boardResults.push({
              ...board,
              status: 'ok',
              method,
              jobsFound: 0,
            });

            completedCount++;
            continue;
          }

          extractedContent = formatAtsJobs(
            atsResult.jobs,
          );
        } else {
          // ---------------------------------------
          // BROWSER INITIALIZATION
          // ---------------------------------------

          if (!browser) {
            console.log(
              '🌐 Launching headless Chromium via Patchright...',
            );

            browser = await chromium.launch({
              headless: true,

              args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
              ],
            });

            context = await browser.newContext({
              viewport: {
                width: 1280,
                height: 800,
              },

              userAgent:
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            });
          }

          if (!context) {
            throw new Error(
              'Patchright browser context was not initialized.',
            );
          }

          page = await context.newPage();

          // ---------------------------------------
          // NAVIGATION
          // ---------------------------------------

          console.log(`⏳ Navigating to ${url}...`);

          const response = await page.goto(url, {
            waitUntil: 'domcontentloaded',
            timeout: CONFIG.navigationTimeoutMs,
          });

          if (!response) {
            throw new Error(
              'Navigation failed: no HTTP response received.',
            );
          }

          const httpStatus = response.status();

          console.log(
            `📄 HTTP response status: ${httpStatus}`,
          );

          if (httpStatus >= 400) {
            throw new Error(
              `HTTP ${httpStatus} returned by ${url}`,
            );
          }

          // ---------------------------------------
          // WAIT FOR DYNAMIC CONTENT
          // ---------------------------------------

          await page.waitForTimeout(
            CONFIG.pageSettleMs,
          );

          await page.waitForSelector('body', {
            timeout: 15000,
          });

          // ---------------------------------------
          // EXTRACT PAGE CONTENT
          // ---------------------------------------

          console.log(
            '🔍 Extracting page content and job links...',
          );

          const pageContent = await page.evaluate(() => {
            document
              .querySelectorAll(
                'header, footer, script, style, noscript, iframe',
              )
              .forEach((element) => element.remove());

            const pageLinks: {
              id: number;
              text: string;
              href: string;
            }[] = [];

            const anchors =
              document.querySelectorAll('a');

            anchors.forEach((anchor, id) => {
              const href = anchor.href;

              const text =
                anchor.textContent?.trim() || '';

              if (href && text) {
                pageLinks.push({
                  id,
                  text,
                  href,
                });

                anchor.textContent =
                  `${text} [LINK_REF:${id}]`;
              }
            });

            return {
              content:
                document.body?.innerText || '',
              links: pageLinks,
            };
          });

          const linksById = new Map(
            pageContent.links.map((link) => [
              link.id,
              link,
            ]),
          );

          extractedContent =
            pageContent.content.replace(
              /\[LINK_REF:(\d+)\]/g,
              (_marker, id: string) => {
                const link = linksById.get(
                  Number(id),
                );

                if (
                  !link ||
                  isApplicationActionLabel(link.text)
                ) {
                  return '';
                }

                return (
                  `[LINK: ${normalizeJobDescriptionUrl(link.href)}]`
                );
              },
            );
        }

        // -----------------------------------------
        // VALIDATE EXTRACTED CONTENT
        // -----------------------------------------

        console.log(
          `📊 Extracted ${extractedContent.length} characters from page.`,
        );

        if (!extractedContent.trim()) {
          throw new Error(
            'Page body is empty or could not be extracted.',
          );
        }

        const safeContent =
          extractedContent.slice(
            0,
            CONFIG.maxContentCharacters,
          );

        if (
          extractedContent.length >
          CONFIG.maxContentCharacters
        ) {
          console.warn(
            `⚠️ Content truncated from ${extractedContent.length} to ${CONFIG.maxContentCharacters} characters.`,
          );
        }

        // -----------------------------------------
        // GROQ EXTRACTION
        // -----------------------------------------

        console.log(
          `🧠 Sending content to Groq (${CONFIG.groqModel})...`,
        );

        const jobs = await extractJobsWithGroq(
          groq,
          url,
          safeContent,
        );

        jobsFound = jobs.length;

        console.log(
          `✅ Extracted ${jobsFound} valid job(s) from ${url}.`,
        );

        // -----------------------------------------
        // DATABASE SYNC
        // -----------------------------------------

        if (jobs.length > 0) {
          console.log('\n--- Jobs Sample ---');

          jobs.slice(0, 3).forEach((job, idx) => {
            console.log(
              `[${idx + 1}] ${job.title} | ${job.company} (${job.location || 'N/A'})`,
            );

            console.log(
              `    Link: ${job.link}`,
            );

            if (job.salary) {
              console.log(
                `    Salary: ${job.salary}`,
              );
            }

            if (job.matchScore) {
              console.log(
                `    Match Score: ${job.matchScore}`,
              );
            }
          });

          if (jobs.length > 3) {
            console.log(
              `... and ${jobs.length - 3} more.`,
            );
          }

          console.log('-------------------\n');

          console.log(
            `📤 Sending ${jobs.length} job(s) to ${normalizedSyncUrl}...`,
          );

          await syncJobs(
            normalizedSyncUrl,
            CONFIG.apiSecretKey,
            jobs,
          );

          console.log(
            `🎉 Sync completed for ${board.name}.`,
          );
        } else {
          console.log(
            `ℹ️ No relevant job postings found on ${url}.`,
          );
        }

        // -----------------------------------------
        // MARK BOARD SUCCESSFUL
        // -----------------------------------------

        boardResults.push({
          ...board,
          status: 'ok',
          method,
          jobsFound,
        });

        completedCount++;
      } catch (error) {
        const message = getErrorMessage(error);

        // -----------------------------------------
        // DAILY QUOTA HANDLING
        // -----------------------------------------

        if (error instanceof GroqDailyQuotaError) {
          groqQuotaExhausted = true;

          console.error(
            `🛑 ${message}`,
          );

          console.error(
            '🛑 Remaining boards will be recorded as skipped.',
          );
        } else {
          console.error(
            `❌ Error scraping ${url}: ${message}`,
          );
        }

        // -----------------------------------------
        // MARK BOARD FAILED
        // -----------------------------------------

        boardResults.push({
          ...board,
          status: 'error',
          method,
          jobsFound,
          error: message,
        });

        failedCount++;
      } finally {
        // -----------------------------------------
        // CLEAN UP PAGE
        // -----------------------------------------

        if (page) {
          try {
            await page.close();
          } catch {
            // Ignore page cleanup errors.
          }
        }
      }
    }

    // ---------------------------------------------
    // FINAL SCRAPE STATISTICS
    // ---------------------------------------------

    const scrapeStats: ScrapeStats = {
      totalBoards: TARGET_URLS.length,

      succeededBoards: completedCount,

      failedBoards: failedCount,

      // Number of extracted jobs, not database inserts.
      newJobsFound: boardResults.reduce(
        (total, result) =>
          total + result.jobsFound,
        0,
      ),

      durationMs: Date.now() - runStartedAt,

      boardResults,
    };

    // ---------------------------------------------
    // REPORT SCRAPE HEALTH
    // ---------------------------------------------

    console.log(
      '\n📈 Reporting final scrape statistics...',
    );

    await reportScrapeStats(
      normalizedSyncUrl,
      CONFIG.apiSecretKey,
      scrapeStats,
    );

    // ---------------------------------------------
    // FINAL SUMMARY
    // ---------------------------------------------

    console.log('\n' + '='.repeat(60));

    console.log('✨ RoleRadar Scraper Run Summary:');

    console.log(
      `   - Total boards:       ${TARGET_URLS.length}`,
    );

    console.log(
      `   - Successful boards:  ${completedCount}`,
    );

    console.log(
      `   - Failed/skipped:     ${failedCount}`,
    );

    console.log(
      `   - Jobs extracted:     ${scrapeStats.newJobsFound}`,
    );

    console.log(
      `   - Duration:           ${(scrapeStats.durationMs / 1000).toFixed(1)} seconds`,
    );

    if (groqQuotaExhausted) {
      console.log(
        '   - Groq daily quota:   EXHAUSTED',
      );
    }

    console.log('='.repeat(60));
  } catch (error) {
    console.error(
      '\n❌ Scraper encountered an unhandled fatal error:',
    );

    console.error(
      getErrorMessage(error),
    );

    if (
      error instanceof Error &&
      error.stack
    ) {
      console.error(error.stack);
    }

    process.exitCode = 1;
  } finally {
    // ---------------------------------------------
    // CLOSE BROWSER
    // ---------------------------------------------

    if (browser) {
      console.log(
        '🔒 Closing browser session...',
      );

      try {
        await browser.close();
      } catch (error) {
        console.warn(
          '⚠️ Browser cleanup failed:',
          getErrorMessage(error),
        );
      }
    }
  }
}

// --------------------------------------------------
// EXECUTE SCRAPER
// --------------------------------------------------

await runScraper();
