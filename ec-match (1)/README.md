# EC Match

Discover, evaluate, review, and track **1,142+ curated high school extracurricular opportunities** — internships, summer programs, competitions, and research experiences.

## Features

- **Landing Page & Waitlist** (`/`) — Launch countdown and waitlist signup saved to Firestore `waitlist`.
- **Discovery Feed** (`/discover`) — Searchable, filterable catalog (subject, type, cost, format, international eligibility, sort) overlaid with live Firestore ratings and newly scraped listings.
- **Reviews & Ratings** — 5-metric student reviews and rating breakdowns per opportunity.
- **Application Progress Dashboard** (`/dashboard`) — Kanban pipeline (`Saved` → `In Progress` → `Applied` → `Completed`), priority tags, hours logged, notes, and portfolio export.
- **Advisor / Personalization** (`/personalize`) — Conversational catalog matcher with per-user saved local chat history.
- **Profile, Settings & Legal Pages** (`/profile`, `/settings`, `/onboarding`, `/about`, `/privacy`, `/terms`, `/contact`).

## Local Development

**Prerequisites:** Node.js `>= 22` (required for `firebase-admin` optional Firestore dependency in scraper/seed scripts).

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint     # tsc --noEmit
npm run build    # production build in dist/
```

Copy `.env.example` to `.env.local` if you need to override Firebase web config, launch countdown (`VITE_LAUNCH_DATE`), AdSense env vars (`VITE_ADSENSE_*`), or server-side scraper credentials (`GROQ_API_KEY`, `FIREBASE_SERVICE_ACCOUNT`). Never prefix server secrets with `VITE_`.

## Deployment

Deployed on **Vercel** with root directory set to `ec-match (1)` and SPA rewrites configured in `vercel.json`.
