# SixRush

SixRush is a free global dice luck game. Players enter a nickname, roll exactly 100 dice, and compete for the most sixes on the public leaderboard.

No registration, no real money, no betting, no crypto, and no monetary prizes.

## Tech Stack

- Next.js App Router (Next.js 16)
- TypeScript
- Tailwind CSS
- Supabase (PostgreSQL)
- Vercel-ready deployment
- Server-side dice roll generation through Next.js API routes

## Features

- One game mode: 100 dice
- Server-generated dice results and score
- Nickname validation with reserved-name blocking
- Global leaderboard with **Today** and **All Time** tabs
- **Top 10** leaderboard sorted by highest six count, then earliest created time
- Rarity labels from Normal to Mythic
- 4-second cooldown between successful leaderboard submissions
- Basic 10 rolls per minute rate limiting per hashed client IP
- Server-only Supabase service role usage (no browser database access)

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Complete [Supabase setup](#supabase-setup) below.

3. Copy the environment template:

```bash
cp .env.local.example .env.local
```

4. Fill in the required variables in `.env.local` (see [Environment Variables](#environment-variables)).

5. Start the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Supabase Setup

1. Create a Supabase project at [supabase.com](https://supabase.com).

2. Open **SQL Editor** in the Supabase dashboard and run the full script in [`supabase/schema.sql`](supabase/schema.sql).

3. Confirm the `scores` table exists with these columns:
   - `id`, `nickname`, `six_count`, `percentage`, `rarity`, `ip_hash`, `user_agent_hash`, `created_at`

4. Confirm security model:
   - Row Level Security (RLS) is enabled on `scores`
   - Direct `anon` / `authenticated` access is revoked
   - The app reads and writes **only** through server API routes (`/api/roll`, `/api/leaderboard`) using `SUPABASE_SERVICE_ROLE_KEY`
   - The frontend never imports Supabase or the service role key

## Environment Variables

### Required

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL (e.g. `https://xxxx.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key. **Server only.** Set in `.env.local` or Vercel — never expose in client code or commit to git. |

### Optional / currently unused

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key. Not used by the current app (all database access goes through API routes). Safe to omit unless you add a browser Supabase client later. |

Example `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
```

## Vercel Deployment

1. Push the project to a Git repository (GitHub, GitLab, or Bitbucket).

2. Go to [vercel.com](https://vercel.com) and **Import** the repository.

3. Vercel auto-detects Next.js. Confirm:
   - **Build Command:** `npm run build`
   - **Output Directory:** (default — leave empty for Next.js)
   - **Install Command:** `npm install`

4. In **Project Settings → Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL` — required for Production (and Preview if you test there)
   - `SUPABASE_SERVICE_ROLE_KEY` — required for Production (and Preview if you test there)

   Do **not** mark the service role key as a public variable.

5. Deploy. Vercel will run `npm run build` and serve the app.

6. After deploy, run the [Post-Deploy Smoke Test](#post-deploy-smoke-test) checklist.

### Production notes

- API routes use `runtime = "nodejs"` and `dynamic = "force-dynamic"`.
- Rate limiting and submission cooldown are in-memory per serverless instance. For strict global limits at high traffic, consider Redis, Upstash, or Vercel KV later.

## API Routes

### `POST /api/roll`

Request:

```json
{
  "nickname": "PlayerName"
}
```

Server behavior:

- Validates and trims the nickname
- Enforces 4-second cooldown and 10 rolls/minute per client
- Rolls exactly 100 dice on the server
- Counts dice that landed on 6
- Calculates percentage and rarity
- Hashes IP and user-agent when available
- Saves the score to Supabase
- Returns the saved public score and dice results

Example error responses:

```json
{ "error": "Wait 3 seconds before submitting another roll." }
```

```json
{ "error": "Slow down, dice master. Try again in a moment." }
```

```json
{ "error": "The dice rolled, but the leaderboard could not save the score." }
```

### `GET /api/leaderboard`

Query params:

- `period=today` — scores from the current UTC day
- `period=all_time` — all scores (default)

Returns the **top 10** scores sorted by:

1. Highest `six_count`
2. Earliest `created_at`

## Supabase Schema

The full SQL script is in [`supabase/schema.sql`](supabase/schema.sql).

Table: `scores`

| Column | Type | Notes |
|--------|------|-------|
| `id` | uuid | Primary key |
| `nickname` | text | Required, validated |
| `six_count` | integer | Required |
| `percentage` | numeric | Required |
| `rarity` | text | Required |
| `ip_hash` | text | Nullable |
| `user_agent_hash` | text | Nullable |
| `created_at` | timestamptz | Default `now()` |

## Post-Deploy Smoke Test

After deploying to Vercel (or locally with production env vars), verify:

- [ ] Enter a valid nickname and roll — dice animate and results appear
- [ ] Result card shows six count, percentage, and rarity
- [ ] Leaderboard updates with the new score
- [ ] Refresh the page — the score still appears on the leaderboard
- [ ] Open the site in another browser or device — the same leaderboard entry is visible
- [ ] Roll again immediately — cooldown message appears (~4 seconds)
- [ ] Resize to **375px** width (mobile) — no broken layout; dice grid remains readable and aligned

## Scripts

```bash
npm run dev       # Development server
npm run build     # Production build
npm run start     # Start production server
npm run lint      # ESLint
npm run typecheck # TypeScript check
```
