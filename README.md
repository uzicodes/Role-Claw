<div align="center">

# RoleClaw

**Multi-user BYOK job discovery, deduplication, and daily digest platform.**

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io/)
[![Clerk](https://img.shields.io/badge/Auth-Clerk-6C47FF?style=flat-square&logo=clerk)](https://clerk.com/)
[![Resend](https://img.shields.io/badge/Email-Resend-000000?style=flat-square)](https://resend.com/)
[![GitHub Actions](https://img.shields.io/badge/Cron-GitHub_Actions-2088FF?style=flat-square&logo=github-actions&logoColor=white)](https://github.com/features/actions)

[Live App](https://roleclaw.vercel.app) · [Report Bug](https://github.com/uzicodes/roleclaw/issues) · [Request Feature](https://github.com/uzicodes/roleclaw/issues)

</div>

---

## Overview

**RoleClaw** (rebranded from Role-Radar) aggregates and deduplicates job postings into PostgreSQL, then delivers personalized daily digests to signed-in users using a **Bring Your Own Key (BYOK)** architecture.

### Key Capabilities
- **Multi-User BYOK Ranking & Fallback:** Decrypts a user's AES-256-GCM-encrypted provider key in memory during digest runs to rank and summarize matching jobs; automatically falls back to deterministic keyword/location filtering if no key is set or a key fails.
- **Per-User Delivery Settings:** Stores `digestEmail`, `digestEmailVerified`, `digestEnabled`, `preferredKeywords`, `preferredLocations`, and `lastDigestSentAt` on the Prisma `User` model so digests route to each user rather than hijacking `ALERT_EMAIL`.
- **Ops-Only Error Alerts:** Reserves `ALERT_EMAIL` strictly for admin/ops failure alerts (`failed > 0` or unhandled cron errors) and supports `?dryRun=true` previews on `/api/jobs/daily-digest`.
- **Resend Sandbox Guard:** Detects sandbox senders (such as `onboarding@resend.dev`) and explicitly skips non-owner recipients until a verified sending domain is attached.
- **Automated Scraping Pipeline:** Scheduled GitHub Actions cron workflows (`.github/workflows/scraper.yml`) trigger ingestion and digest endpoints without multiplying scraper costs per user.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | Next.js 16 (App Router) & React 19 | Full-stack web application, Server Actions, and API routes |
| **Language** | TypeScript | End-to-end type safety across UI, cron routes, and DB queries |
| **Styling** | Tailwind CSS | Responsive dark-mode UI and custom landing page animations |
| **Authentication** | Clerk | Modal sign-in/sign-up (`/sign-in`, `/sign-up`), session management, and route protection |
| **Database & ORM** | Neon PostgreSQL + Prisma | Relational persistence for `User` BYOK/delivery preferences and scraped jobs |
| **Scheduling** | GitHub Actions | Scheduled scraping runs and daily digest triggers |
| **Transactional Email** | Resend | Digest delivery with sandbox detection and ops error alerts |
| **Deployment** | Vercel | Production hosting at `https://roleclaw.vercel.app` |

---

## System Architecture

```mermaid
flowchart LR
    A[GitHub Actions Cron\nscraper.yml] -->|Bearer CRON_SECRET| B[Scraper / Sync]
    B --> C[(Neon PostgreSQL\nvia Prisma)]
    A -->|Bearer CRON_SECRET| D[/api/jobs/daily-digest]
    C -->|Per-User Filters & lastDigestSentAt| D
    D -->|In-Memory BYOK or Fallback| E[Resend API]
    D -->|On Failures Only| F[ALERT_EMAIL Ops Alert]
    E --> G[User Inbox / Sandbox Skip]
    H[User Browser] -->|Clerk Auth| I[Dashboard BYOK & Delivery Card]
    I <--> C
```

---

## Project Structure

```text
roleclaw/
├── .github/
│   └── workflows/
│       └── scraper.yml            # Scheduled cron workflow for scraping & daily digest
├── prisma/
│   └── schema.prisma              # Database models (User with BYOK & delivery fields, Job)
├── scraper/                       # Scraper package (roleclaw-scraper) & local env template
├── src/
│   ├── app/
│   │   ├── (dashboard)/
│   │   │   └── dashboard/         # Protected dashboard, BYOK card, and Delivery Settings UI
│   │   ├── api/
│   │   │   ├── jobs/
│   │   │   │   ├── daily-digest/  # Per-user digest routing, dryRun, sandbox & ops alerts
│   │   │   │   └── sync/          # Job ingestion endpoint
│   │   │   └── webhooks/          # Clerk user sync webhooks
│   │   ├── sign-in/ & sign-up/    # Clerk auth routes
│   │   ├── layout.tsx             # Root layout with ClerkProvider & fonts
│   │   └── page.tsx               # Public landing page
│   ├── components/                # Landing page, dashboard cards, and UI primitives
│   └── lib/
│       ├── crypto.ts              # AES-256-GCM BYOK encryption/decryption helpers
│       ├── prisma.ts              # Singleton Prisma client
│       └── resend.ts              # Resend client & sandbox sender guard
├── .env.example                   # Environment variable template
├── package.json                   # Package name: roleclaw
└── tsconfig.json
```

---

## Getting Started

### Prerequisites
- **Node.js** `20.x` or later
- **npm** / **pnpm** / **bun**
- Accounts for [Neon](https://neon.tech/), [Clerk](https://clerk.com/), and [Resend](https://resend.com/)

### 1. Clone the Repository
```bash
git clone https://github.com/uzicodes/roleclaw.git
cd roleclaw
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and keep existing env var keys intact:

```bash
cp .env.example .env.local
```

```env
# Database (Neon PostgreSQL)
DATABASE_URL="postgresql://user:password@ep-host.region.aws.neon.tech/neondb?sslmode=require"
DIRECT_URL="postgresql://user:password@ep-host.region.aws.neon.tech/neondb?sslmode=require"

# Authentication (Clerk)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL="/dashboard"
NEXT_PUBLIC_CLERK_SIGN_UP_FORCE_REDIRECT_URL="/dashboard"
ADMIN_EMAIL="admin@example.com"

# BYOK Encryption (32-byte key)
ENCRYPTION_SECRET="your-32-byte-secret"

# Email Delivery (Resend)
RESEND_API_KEY="re_..."
RESEND_FROM_EMAIL="RoleClaw <onboarding@resend.dev>"
ALERT_EMAIL="ops@example.com"

# Optional BYOK model overrides
OPENROUTER_MODEL="openrouter/free"
GEMINI_MODEL="gemini-2.5-flash"
OPENAI_MODEL="gpt-4o-mini"
DEEPSEEK_MODEL="deepseek-chat"

# Cron & Ingestion Security
CRON_SECRET="your-strong-random-secret-token"
API_SECRET_KEY="your-ingestion-api-secret"
APP_URL="https://roleclaw.vercel.app"
```

### 4. Push Database Schema
```bash
npx prisma generate
npx prisma db push
```

### 5. Run the Development Server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Automated Cron & Digest Verification

RoleClaw uses `.github/workflows/scraper.yml` to run scheduled scrapes and trigger `/api/jobs/daily-digest` with `Authorization: Bearer $CRON_SECRET`.

Preview per-user routing without sending emails or advancing `lastDigestSentAt`:

```powershell
curl.exe -i -X GET "https://roleclaw.vercel.app/api/jobs/daily-digest?dryRun=true" `
  -H "Authorization: Bearer $env:CRON_SECRET"
```

### Resend Sandbox vs. Custom Domain
- **Sandbox mode (`onboarding@resend.dev`):** Resend only permits live delivery to the Resend account owner; RoleClaw logs non-owner users in `skipped` with `sandbox: true` and keeps `ALERT_EMAIL` for ops errors.
- **Custom domain mode:** Once you control and verify a domain in Resend DNS, set `RESEND_FROM_EMAIL` in Vercel Production to a verified address on that domain and redeploy without build cache.

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Next.js development server on port `3000` |
| `npm run build` | Generates Prisma client and builds the production bundle |
| `npm run start` | Runs the compiled production server |
| `npm run lint` | Runs ESLint across the codebase |
| `npx prisma studio` | Opens Prisma Studio to inspect database records locally |
| `npx tsc --noEmit` | Runs strict TypeScript type checking without emitting files |

---

## Contributing

1. Fork the repository.
2. Create a feature branch (`git checkout -b feature/new-job-source`).
3. Commit your changes (`git commit -m "feat: add remoteok job parser"`).
4. Push to the branch (`git push origin feature/new-job-source`).
5. Open a Pull Request against `main`.

---

## License

Distributed under the MIT License. See `LICENSE` for more information.