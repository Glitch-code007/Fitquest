# FITQUEST — Level Up Your Fitness

FITQUEST is a **gamified fitness tracker** built as a modern web app. Plan workouts,
log every set, set goals, and earn **XP, levels, points, streaks and achievements**
as you train — then redeem your points in a rewards shop. It has a premium,
high-contrast **black-and-white gaming aesthetic** and works entirely in the browser.

> There is deliberately **no leaderboard**. FITQUEST is about competing with your
> past self, not other people.

---

## ✨ Features

- **Dashboard** — level ring, XP progress, streak, points, today's workout checklist,
  weekly XP chart, daily quests preview, next achievements and active goals.
- **Workout Plan** — week / month / year planning views. Create, edit, duplicate,
  move and delete sessions; tick exercises off; apply ready-made split templates
  (Bodybuilder, Push/Pull/Legs, Upper/Lower, Full Body) onto any date.
- **Exercise Library** — 60+ exercises with instructions, muscle groups, equipment
  and difficulty. Powerful search + filters. Create your own custom exercises and
  drop any exercise onto a specific day.
- **Goals** — weekly frequency, strength, body-weight, cardio duration/distance,
  consistency or custom goals with progress tracking and completion.
- **Progress & Statistics** — XP over time, daily volume, body-weight trend vs goal,
  muscle-focus distribution, lifetime totals and a full achievement grid.
- **Challenges** — rotating daily quests and weekly missions with claimable XP
  rewards, a streak tracker with milestones, and the complete achievement gallery.
- **Rewards Shop** — convert points into real rewards (rest day, cheat meal, gear,
  experiences) with redemption history, or create your own custom rewards.
- **Settings** — profile, fully configurable scoring rules, gamification options
  and data management (export / import / reset).

Every change is saved instantly. A **demo account** is included and clearly flagged
so its sample data can be removed in one click.

---

## 🧱 Tech Stack

| Layer         | Choice                                             |
| ------------- | -------------------------------------------------- |
| Framework     | [Next.js 16](https://nextjs.org) (App Router)      |
| Language      | TypeScript                                         |
| UI            | React 19                                            |
| Styling       | Tailwind CSS + shadcn/ui (Radix primitives)        |
| State         | [Zustand](https://github.com/pmndrs/zustand)       |
| Charts        | Recharts                                            |
| Dates         | date-fns                                            |
| Notifications | sonner                                             |
| Persistence   | localStorage (default) · Supabase (optional)       |

---

## 🚀 Getting Started

```bash
# install dependencies
npm install

# run the dev server (http://localhost:3000)
npm run dev
```

Open http://localhost:3000. You'll land on the login screen.

### Demo account

Click **“Explore the demo account”** on the login page, or sign in manually with:

```
Email:    demo@fitquest.app
Password: demo1234
```

The demo workspace is pre-filled with 8 weeks of history. You can remove it anytime
from **Settings → Data → Remove demo sample data**. Creating your own account gives
you a clean slate.

---

## 📜 Scripts

| Command              | Description                          |
| -------------------- | ------------------------------------ |
| `npm run dev`        | Start the development server         |
| `npm run build`      | Create a production build            |
| `npm run start`      | Run the production server            |
| `npm run lint`       | Lint with ESLint                     |
| `npm run typecheck`  | Type-check with `tsc --noEmit`       |

---

## 🎮 How Gamification Works

The whole system is driven by an **activity ledger**. Each action writes one entry
with a unique `dedupeKey`, so XP can never be awarded twice for the same thing.

| Action                     | Reward                 |
| -------------------------- | ---------------------- |
| Check off an exercise      | `exerciseXp` (default 5) |
| Complete a workout         | `workoutXp` (default 50) |
| Finish all of a day's work | `dailyGoalsXp` (25)    |
| Claim a daily quest        | `dailyQuestXp` (25)    |
| Claim a weekly mission     | `weeklyMissionXp` (100) |
| Unlock an achievement      | per-achievement bonus  |

- **Points** are derived from XP using `pointsPerXp` (default 1:1).
- **Levels** use a rising curve: level *n → n+1* needs `100 + (n-1)*50` XP.
- **Streaks** count consecutive days with a completed workout.
- **Achievements** (14 of them, across bronze/silver/gold/legendary tiers) are
  evaluated whenever your data changes and pop a toast when unlocked.
- **All rules are editable** in **Settings → Gamification**.

---

## 🗂️ Project Structure

```
src/
├── app/
│   ├── (app)/                 # authenticated area (shares the app shell)
│   │   ├── dashboard/         # overview
│   │   ├── plan/              # workout planner (week / month / year)
│   │   ├── library/           # exercise library
│   │   ├── goals/             # goals
│   │   ├── progress/          # charts & statistics
│   │   ├── challenges/        # quests, missions, achievements
│   │   ├── rewards/           # rewards shop
│   │   └── settings/          # profile, scoring, data
│   ├── login/ · register/     # auth
│   ├── layout.tsx · page.tsx  # root layout + entry redirect
│   └── globals.css            # black-and-white theme
├── components/
│   ├── ui/                    # shadcn/ui primitives
│   ├── plan/                  # session card, editor, picker, templates
│   ├── app-shell.tsx          # sidebar + topbar layout
│   ├── providers.tsx          # theme, hydration, toasts, progress watcher
│   ├── common.tsx             # shared building blocks
│   └── brand.tsx · auth-layout.tsx
├── data/                      # exercises, achievements, quests, rewards,
│                              # templates, defaults (incl. sample workspace)
├── hooks/use-auth.ts          # hydration + route guard
├── lib/                       # gamification, date, auth, utils, nav
├── store/useFitQuest.ts       # Zustand store — the heart of the app
└── types/index.ts             # domain model
supabase/schema.sql            # optional server-side schema (RLS included)
```

---

## 💾 Data & Persistence

By default everything is stored **locally in your browser** (localStorage) via
Zustand's `persist` middleware. There is no backend to run and no account is
required to explore.

- Auth is local: passwords are salted + hashed before storage and never leave the
  device. This is intentionally lightweight and **not** a substitute for a real
  auth provider.
- You can **export** a JSON backup and **import** it again from the Settings page.

### Database Setup (optional — Supabase)

If you want multi-device, server-side storage:

1. Create a project at [supabase.com](https://supabase.com).
2. **Fresh project:** run the SQL in [`supabase/schema.sql`](./supabase/schema.sql) in
   the SQL editor. It creates all tables (with canonical text IDs and `updated_at`
   timestamps), CHECK constraints, `user_id` indexes, server-maintained `updated_at`
   triggers, idempotent Row Level Security policies and a trigger that provisions a
   profile + settings row on sign-up.
   **Existing project (created with an older `schema.sql`):** either re-run
   `supabase/schema.sql` (idempotent and non-destructive) or apply
   `supabase/migrations/20261231000000_lww_constraints_and_rls.sql` so `updated_at`
   columns/triggers, constraints and policies are added without dropping data.
   Apply future incremental changes from `supabase/migrations/` in filename order.
3. Copy `.env.example` to `.env.local` and fill in:

   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```

The schema mirrors the local data model 1:1 (`profiles`, `sessions`,
`session_exercises`, `goals`, `weight_log`, `achievements`, `redemptions`,
`quest_claims`, `activity`, plus custom exercises/rewards). Wiring the UI to
Supabase is a documented extension point — the current UI reads and writes through
the local store.

---

## 🎨 Design Notes

- **Monochrome by design** — the palette is black, white and greys. Dark mode is
  forced so the gaming/sci-fi feel is consistent everywhere.
- Typography uses a system font stack (no network font fetch at build time).
- Animations respect `prefers-reduced-motion`.

---

## 📦 Deployment

The app builds to a fully static export of routes and runs anywhere Next.js runs:

```bash
npm run build
npm run start
```

Deploy to Vercel, Netlify, or any Node host. Because default persistence is
client-side, no server configuration is required.

---

## 📄 License

Provided as-is for personal and educational use.
