<<<<<<< HEAD
<div align="center">

# Role-Radar

**Automated job discovery, deduplication, and daily email digest platform.**

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io/)
[![Clerk](https://img.shields.io/badge/Auth-Clerk-6C47FF?style=flat-square&logo=clerk)](https://clerk.com/)
[![Resend](https://img.shields.io/badge/Email-Resend-000000?style=flat-square)](https://resend.com/)
[![GitHub Actions](https://img.shields.io/badge/Cron-GitHub_Actions-2088FF?style=flat-square&logo=github-actions&logoColor=white)](https://github.com/features/actions)

[Live Demo](#) · [Report Bug](https://github.com/uzicodes/role-radar/issues) · [Request Feature](https://github.com/uzicodes/role-radar/issues)

</div>

---

## Overview

**Role-Radar** eliminates the daily grind of manually checking multiple job boards. Automated background pipelines scrape and deduplicate new postings, then deliver a capped daily digest to every signed-up user.

### Key Capabilities
- **Automated Scraping Pipeline:** Scheduled GitHub Actions cron workflows trigger secure ingestion endpoints to fetch fresh postings across configured job sources.
- **Smart Deduplication:** Normalizes job URLs and company/title signatures in PostgreSQL so users never receive repeat alerts for reposted roles.
- **Daily Email Digests:** Clean, responsive HTML digests dispatched via **Resend** with the newest scraped jobs, optionally ranked and summarized using a user's encrypted BYOK AI key.
- **Protected Dashboard:** Session management powered by **Clerk** (`src/proxy.ts` route protection) with encrypted AI provider key settings.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | Next.js 16 (App Router) & React 19 | Full-stack web application, Server Actions, and API routes |
| **Language** | TypeScript | End-to-end type safety across UI, cron endpoints, and DB queries |
| **Styling** | Tailwind CSS | Responsive dark-mode UI and custom landing page animations |
| **Authentication** | Clerk | Modal sign-in/sign-up flows, session management, and route protection |
| **Database & ORM** | Neon PostgreSQL + Prisma | Relational persistence for users and scraped jobs |
| **Scheduling** | GitHub Actions | Automated daily cron triggers for scraping and email dispatch |
| **Transactional Email** | Resend | High-deliverability daily job digest emails |
| **Deployment** | Vercel | Edge/serverless hosting and preview deployments |

---

## System Architecture

```mermaid
flowchart LR
    A[GitHub Actions Cron] -->|Bearer CRON_SECRET| B[/api/cron/scrape]
    B --> C[Job Source Scrapers]
    C --> D[(Neon PostgreSQL\nvia Prisma)]
    D -->|Deduplicate & Match| E[/api/cron/digest]
    E -->|Render Digest| F[Resend API]
    F --> G[User Inbox]
    H[User Browser] -->|Clerk Auth| I[Next.js 16 Dashboard]
    I <--> D
```

---

## Project Structure

```text
role-radar/
├── .github/
│   └── workflows/
│       └── daily-radar.yml        # Scheduled cron workflow for scraping & digests
├── prisma/
│   └── schema.prisma              # Database models (User, Job, ScrapeRun)
├── public/                        # Static assets & SVGs
├── src/
│   ├── app/
│   │   ├── (dashboard)/
│   │   │   └── dashboard/         # Protected user dashboard and BYOK settings
│   │   ├── api/
│   │   │   ├── cron/              # Secured cron endpoints (scrape & digest dispatch)
│   │   │   └── webhooks/          # Clerk user sync webhooks
│   │   ├── layout.tsx             # Root layout with ClerkProvider & fonts
│   │   └── page.tsx               # Public landing page
│   ├── components/
│   │   ├── landing-page/          # Hero section, navbar, prompt composer, crowd canvas
│   │   └── ui/                    # Reusable UI primitives
│   ├── lib/
│   │   ├── prisma.ts              # Singleton Prisma client
│   │   ├── resend.ts              # Email client & digest templates
│   │   └── scrapers/              # Modular job source parsers & deduplicators
│   └── proxy.ts                   # Next.js 16 Clerk route protection middleware
├── .env.example                   # Environment variable template
├── next.config.ts                 # Next.js configuration
├── package.json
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
git clone https://github.com/uzicodes/role-radar.git
cd role-radar
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

```env
# Database (Neon PostgreSQL)
DATABASE_URL="postgresql://user:password@ep-host.region.aws.neon.tech/neondb?sslmode=require"

# Authentication (Clerk)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_CLERK_SIGN_IN_FORCE_REDIRECT_URL="/dashboard"
NEXT_PUBLIC_CLERK_SIGN_UP_FORCE_REDIRECT_URL="/dashboard"

# Email Delivery (Resend)
RESEND_API_KEY="re_..."
RESEND_FROM_EMAIL="RoleRadar <digest@yourdomain.com>"
# Optional legacy fallback; RESEND_FROM_EMAIL takes precedence.
EMAIL_FROM=""

# Bug Reports (Web3Forms)
NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY="your-web3forms-access-key"

# Optional BYOK model overrides
OPENROUTER_MODEL="openrouter/free"
GEMINI_MODEL="gemini-2.5-flash"
OPENAI_MODEL="gpt-4o-mini"
DEEPSEEK_MODEL="deepseek-chat"

# Cron Endpoint Security
CRON_SECRET="your-strong-random-secret-token"
APP_URL="http://localhost:3000"
```

### 4. Push Database Schema
Generate the Prisma client and sync the schema with your Neon PostgreSQL database:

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

## Automated Cron Pipeline

Role-Radar uses **GitHub Actions** to run scheduled scraping and email digest jobs without requiring paid serverless cron tiers.

1. Add `APP_URL` (your deployed Vercel URL) and `CRON_SECRET` to your GitHub repository under **Settings → Secrets and variables → Actions**.
2. The workflow in `.github/workflows/daily-radar.yml` triggers daily on schedule (or manually via `workflow_dispatch`) and calls your protected API routes:

```bash
curl -X POST "$APP_URL/api/cron/scrape" \
  -H "Authorization: Bearer $CRON_SECRET"
```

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

Contributions, issues, and feature requests are welcome:

1. Fork the repository.
2. Create a feature branch (`git checkout -b feature/new-job-source`).
3. Commit your changes (`git commit -m "feat: add remoteok job parser"`).
4. Push to the branch (`git push origin feature/new-job-source`).
5. Open a Pull Request against `main`.

---

## License

Distributed under the MIT License. See `LICENSE` for more information.
=======
This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Authentication

The dashboard uses Clerk authentication. Configure these environment variables before starting the application:

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your-publishable-key
CLERK_SECRET_KEY=your-secret-key
ADMIN_EMAIL=admin@example.com
```

`ADMIN_EMAIL` is optional; the matching Clerk user is assigned the `ADMIN` role, while other users receive `USER`. Sign-in and sign-up are available at `/sign-in` and `/sign-up`.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
>>>>>>> b65284de3a0eff0e1b2d7feb96c029cdb107be89
