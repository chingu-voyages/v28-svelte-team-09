# DShift — Workforce Shift Scheduling & Labor Ops Board

**Live App:** [https://dshift.vercel.app](https://dshift.vercel.app)  
**Public Read-Only Staff Roster:** [https://dshift.vercel.app/published/polar-express-cafe](https://dshift.vercel.app/published/polar-express-cafe)

> *Better direct your company's shifts with peace of mind.*

Originally built during Chingu Voyage 28 (`v28-svelte-team-09`), **DShift** has been modernized from the ground up onto a forever-alive serverless stack (**Next.js 16**, **React 19**, **Tailwind CSS v4**, **Drizzle ORM**, and **Neon Serverless Postgres** deployed on **Vercel**).

## Key Features

- **Zero-Login Live Ops Workspace:** Opens directly into the live **Polar Express Café** weekly shift schedule (dynamically anchored to the current calendar week) alongside full workspace sign-up and sign-in (`jose` signed `HttpOnly` sessions + `bcryptjs` password hashing) to create isolated company schedules.
- **Interactive Weekly Staff × Day Matrix (`/schedule`):**
  - **Drag-and-Drop Reassignment & Rescheduling:** Drag any shift tile across days or staff rows—including dragging **Vacant / Open Shifts** onto team members to assign them—or move shifts back to the Open Shifts row.
  - **Full Click & Modal Parity:** Click any cell `+` to add a shift, click any tile to edit/duplicate/delete, or use quick-assign dropdowns directly on open shifts.
  - **Real-Time Labor Cost & Compliance KPI Bar:** Live `Scheduled Hours`, `Est. Labor Cost` vs. weekly labor budget progress bar, `Open Shifts`, and `Unpublished Drafts` (`tabular-nums`).
  - **Overtime & Conflict Detection:** Automatic `>40h` weekly **OT alert badges** per employee plus instant same-day **shift overlap conflict warnings**.
  - **Area Filtering:** Filter the matrix by color-coded work stations (*Espresso Bar*, *Kitchen Line*, *Floor Service*, *Delivery Dispatch*, or custom areas).
- **Draft → Publish Lifecycle & Shareable Public Roster (`/published/[companySlug]`):**
  - Unpublished draft shifts render with dashed amber borders and stay hidden from staff until published.
  - Publishing locks in the week's drafts and exposes a zero-auth, print-ready read-only roster with an **Employee Self-Filter** ("All Staff" or individual staff view).
- **People Directory (`/people`):** Full employee CRUD with hourly pay rates, weekly scheduled hours/estimated pay rollups, contact details, emergency contacts, live search, and sorting.
- **Work Areas & Color Coding (`/areas`):** Create, edit, recolor, and delete work stations with curated industrial daylight swatches, custom hex picker, and live shift tile previews.

## Tech Stack

- **Framework:** Next.js 16.5 (App Router) + React 19.3 + TypeScript 7.0
- **Styling:** Tailwind CSS 4.3 (`Outfit`, `Inter` tabular-nums, `JetBrains Mono`)
- **Database:** Neon Serverless Postgres + Drizzle ORM (`drizzle-orm/neon-http`)
- **Validation & Auth:** Zod v4, `jose` (HS256 signed cookies), `bcryptjs`
- **Hosting & CI/CD:** Vercel + GitHub Actions

## Local Development

```bash
# 1. Install dependencies
pnpm install

# 2. Configure environment variables (.env.local)
#    DATABASE_URL=...
#    DATABASE_URL_UNPOOLED=...
#    AUTH_SECRET=...

# 3. Push schema & run idempotent seed
pnpm db:push
pnpm db:seed

# 4. Run dev server
pnpm dev
```

## Scripts

- `pnpm dev` — Start local development server
- `pnpm typecheck` — Run TypeScript type checking (`tsc --noEmit`)
- `pnpm build` — Build production Next.js bundle (works without `DATABASE_URL` via lazy DB init)
- `pnpm db:push` — Push Drizzle schema to Neon Postgres
- `pnpm db:seed` — Idempotently seed the Polar Express Café demo workspace
