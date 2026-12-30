# TimeLens — Developer Guide Phase 3 (`Dev_phase3.md`)

> Technical reference for **Level 3 (Calendar View, Focus Timers & Streaks)**, including packages, install commands, local run steps, and a full **Phase 2 → Phase 3 delta comparison**.

- **Roadmap:** [Plan.md](./Plan.md)
- **Principal Architecture Review:** [PriincipalDesign.md](./PriincipalDesign.md)
- **Previous Phase Guides:** [Dev.md](./Dev.md) · [Dev_phase2.md](./Dev_phase2.md)
- **Current Phase:** **Level 3 — Calendar View, Focus Timers & Streaks**

---

## 1. What Was Added in Phase 3 (Compared to Phase 2)

| Area | Phase 2 | Phase 3 (Added / Changed) |
| --- | --- | --- |
| **Day Aggregation** | Simple start-day bucketing | **Midnight-split local day aggregation** in `@timelens/shared` ([analytics.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/packages/shared/src/analytics.ts)) using DST-safe `Intl` offsets — a `23:30–00:45` session credits `30m` to Day 1 and `45m` to Day 2 |
| **Calendar View** | None | New **Calendar** tab with **Month / Week** toggle, theme-aware intensity shading, period total & active days count, and **click-to-inspect daily logs** with Edit/Delete/Restart |
| **Focus Timers** | Stopwatch bar only | New **Timers** tab with **wall-clock Pomodoro timer** (`25/5`, `50/10`, `15/3`, cycle counter, animated SVG progress ring, **Web Audio API harmonic bell chime**, mute toggle) and **Activity Countdown timer** (`10/15/30/45/60m`), both **auto-logging** to history via `source: 'pomodoro' \| 'countdown'` |
| **Streaks** | None | New **Consistency Streak** card on both **Focus** and **Calendar** views: overall streak (`≥15m/day`, yesterday-grace rule), longest streak, milestone badges (`3d`, `7d`, `14d`, `30d`), last-7-days strip, and top **category habit streaks** |
| **Logo & Tab Polish** | `10s` test interval | Added **4-section clockwise rotating logo shadow**, fixed `Logo` milestone transition bug (`initial={false}`), restored production **`5m` transition interval**, stabilized tab layout (`scrollbar-gutter: stable` + opacity crossfade), and added **55-minute active check-in popup** |

---

## 2. Packages & Install Commands

**No new npm packages were added in Phase 3.** SVG progress rings, Web Audio API chimes, calendar math, and streak calculations are all built cleanly using native browser APIs + existing packages (`framer-motion`, `lucide-react`, `zod`, `react`).

```powershell
# Fresh clone install (from repo root)
npm install
```

See [Dev_phase2.md](./Dev_phase2.md) for the complete per-workspace dependency table (including `framer-motion`).

---

## 3. New & Updated Files in Phase 3

### Shared (`packages/shared`)
- [analytics.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/packages/shared/src/analytics.ts): `addDaysToDateKey`, `splitSessionByLocalDay`, `aggregateDailyTotals`, `computeStreak`.
- [analytics.test.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/packages/shared/src/analytics.test.ts): Unit tests for month/year boundary math, midnight-splitting, and streak grace logic.
- [index.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/packages/shared/src/index.ts): Re-exports Phase 3 analytics helpers.

### Web (`apps/web`)
- [sound.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/lib/sound.ts): Zero-asset Web Audio API harmonic chime + gesture unlock.
- [StreakStrip.tsx](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/components/StreakStrip.tsx): Overall & category habit streak cards with 7-day strip and milestone badge.
- [CalendarView.tsx](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/components/CalendarView.tsx): Month/Week calendar grid + click-to-inspect daily session list.
- [FocusTimersView.tsx](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/components/FocusTimersView.tsx): Wall-clock Pomodoro & Countdown timers with animated SVG progress ring and auto-logging.
- [App.tsx](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/App.tsx): Added **Timers** & **Calendar** tabs + `StreakStrip` on Focus view.
- [Logo.tsx](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/components/Logo.tsx): Restored `TRANSITION_INTERVAL_MS = 5 * 60_000`.

### API (`apps/api`)
- **No schema migration required** — `time_sessions.source` already allows `'pomodoro'` and `'countdown'` from Phase 1's `0001_init.sql`!

---

## 4. Step-by-Step: Run Phase 3 Locally

```powershell
# 1. Build all workspaces (required so @timelens/shared emits Phase 3 analytics exports)
npm run build

# 2. Verify tests pass
npm test

# 3. Terminal 1 — Start API (http://127.0.0.1:4000)
npm run dev:api

# 4. Terminal 2 — Start Web (http://localhost:5173)
npm run dev:web
```

Open `http://localhost:5173`:
- **Focus** — shows your **Consistency Streak** strip alongside Today / Sessions / Avg Focus / Time-Leak KPIs.
- **Timers** — try a Pomodoro (`25/5`, `50/10`, `15/3`) or Countdown (`10m`–`60m`) block with audio chime & auto-log.
- **Calendar** — toggle **Month / Week**, inspect any highlighted day's sessions, and view habit streaks.

---

## 5. Next Up (Phase 4)

- **Level 4 — Analytics & Self-Improvement Insights:**
  - Install `recharts` in `@timelens/web`
  - Top 10 Activities by Time & by Category
  - Planned vs. Actual Gap, Focus Quality by Time of Day, Energizing vs. Draining breakdown, and weekly Time-Leak trend
  - Date range filters (`Today`, `This Week`, `This Month`, `Custom Range`)
