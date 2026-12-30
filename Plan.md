# TimeLens — Product & Delivery Roadmap

> API-first backend paired with a responsive Web frontend packaged later into native Android and iOS apps via Capacitor — **Web → Android → iOS** without rewriting the app three times.

## Recommended Tech Stack

| Layer | Recommended Choice | Why It Fits TimeLens |
| --- | --- | --- |
| **Web Frontend** | React (Vite) or Angular + TypeScript | Fast SPA experience; keeps the live timer running smoothly across routes. |
| **UI & Themes** | Tailwind CSS + Shadcn UI | Built-in support for 3 themes (**Crisp Focus**, **Deep Slate**, **Warm Paper**) and clean modals/charts. |
| **Charts** | Recharts (or Chart.js) | Lightweight, responsive bar/line charts for Top 10 and Time-Leak analytics. |
| **Backend API** | Spring Boot (Java) or Node.js (Express/NestJS) | Clean REST API that serves Web today and Android/iOS tomorrow with zero backend rewrite. |
| **Database** | PostgreSQL (Supabase or Neon) | Relational structure fits Users, Categories, Sessions, Streaks, and Reflections; generous free tier. |
| **Auth** | JWT + OAuth (or Supabase Auth) | Seamless login sync across Web, Android, and iOS. |
| **Email & Cron** | Resend (or AWS SES) + Scheduled Jobs | Free tier handles automated daily/weekly HTML email digests effortlessly. |
| **Mobile Bridge** | Capacitor | Wraps the completed Web app into native Android (`.aab`) and iOS (`.ipa`) apps with access to native notifications and haptics. |
| **Hosting** | Cloudflare Pages / Vercel (Web) + Render / Railway / AWS (API) | Low-cost, auto-deploying setup that scales cleanly. |

---

## Phased Roadmap: Web → Android → iOS

### 1. Level 1: Core Frictionless Timer & Smart Capture (MVP)
- **Platform:** Web (Priority 1)
- **Setup:** Initialize Web repo, Backend REST API, PostgreSQL schema, and Auth.
- **One-Tap Start / End:** Floating glass timer bar with optional activity name; live pulsing indicator; slide-up modal if name is blank on End.
- **Quick Check-in:** Optional 1-tap Focus Quality (1–5) and Energy/Mood tag on save.
- **Output:** Deployed Web MVP where you can log daily sessions with zero friction.

### 2. Level 2: Categories, Priorities, Planning & Time-Leaks
- **Platform:** Web (Priority 1)
- **Categories:** Default set (`Professional H/M/L`, `Health`, `Studies`, `Wisdom`, `New Learning`, `Earning`, `Side Hustle`) + `Time-Leak / Distraction` category + custom category CRUD.
- **Planning Queue:** "Plan Today" list with High/Medium/Low priority and target duration; one-click Start from any planned task.
- **Output:** Structured web planner that separates high-priority work from distractions.

### 3. Level 3: Calendar View, Focus Timers & Streaks
- **Platform:** Web (Priority 1)
- **Calendar View:** Monthly/weekly grid showing day-wise tracked time, total tracked time, and click-to-inspect daily logs.
- **Focus Timers:** Pomodoro timer (animated SVG progress ring + audio chime) and Activity countdown timer, both auto-logging to history.
- **Streaks:** Daily consistency streak counters for key habits with milestone micro-animations.
- **Output:** Complete daily execution hub on Web.

### 4. Level 4: Analytics & Self-Improvement Insights
- **Platform:** Web (Priority 1)
- **Top 10 Reports:** Top 10 Activities by Time and by Category.
- **Self-Improvement Charts:** Planned vs. Actual Gap, Focus Quality by Time of Day, Energizing vs. Draining breakdown, and weekly Time-Leak trend.
- **Filters:** Today, This Week, This Month, and Custom Range.
- **Output:** Full web analytics dashboard revealing where time compounds and where it leaks.

### 5. Level 5: Email Reports, Reflection & Polish
- **Platform:** Web (Priority 1 — Web v1.0 Complete)
- **Weekly 1-Line Reflection:** End-of-week journal prompt saved to history.
- **Email Engine:** Scheduled daily/weekly email digests (totals, Top 10s, Planned vs. Actual, streaks, reflection) + on-demand "Send Report Now" with CSV/PDF export.
- **Themes & PWA:** Full switcher for **Crisp Focus**, **Deep Slate**, and **Warm Paper**, plus PWA manifest so you can install it on your phone browser immediately.
- **Output:** Complete, production-ready TimeLens Web v1.0.

### 6. Level 6: Android App Rollout
- **Platform:** Android (Priority 2)
- **Capacitor Android Build:** Package the completed Web v1.0 UI into a native Android app connected to the same REST API.
- **Android-Native Enhancements:** Persistent notification-bar timer (see/stop the timer from the lock screen), native Pomodoro alarm notifications, haptic feedback on Start/End, and offline local caching with background sync.
- **Release:** Internal testing track → Google Play Store release.
- **Output:** Native TimeLens Android App synced in real time with Web.

### 7. Level 7: iOS App Rollout
- **Platform:** iOS (Priority 3)
- **Capacitor iOS Build:** Compile the same codebase for iOS using Xcode (requires a Mac + Apple Developer account).
- **iOS-Native Polish:** Safe-area layout tuning, iOS local notifications for Pomodoro cycles, subtle Apple Haptics, and optional Live Activities / Dynamic Island support for active timers.
- **Release:** TestFlight beta → Apple App Store release.
- **Output:** Complete cross-platform TimeLens ecosystem across Web, Android, and iOS.
