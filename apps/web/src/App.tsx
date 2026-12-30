import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  History,
  Hourglass,
  ListTodo,
  LogOut,
  Play,
  Search,
  Tags,
  Timer,
  X,
} from "lucide-react";
import {
  formatDurationCompact,
  formatLocalTime,
  formatTargetMinutes,
  formatTimerClock,
  getElapsedMs,
  getLocalDateKey,
  PRIORITY_META,
  type TimeSessionDto,
} from "@timelens/shared";
import { ActiveCheckModal } from "./components/ActiveCheckModal";
import { AuthView } from "./components/AuthView";
import { CalendarView } from "./components/CalendarView";
import { CaptureModal } from "./components/CaptureModal";
import { CategoriesView } from "./components/CategoriesView";
import { CategoryBadge, PriorityBadge } from "./components/CategoryControls";
import { FocusTimersView } from "./components/FocusTimersView";
import { GlassTimerBar } from "./components/GlassTimerBar";
import { Logo } from "./components/Logo";
import { PlanView } from "./components/PlanView";
import { QuickCheckInToast } from "./components/QuickCheckInToast";
import { SessionList } from "./components/SessionList";
import { StreakStrip } from "./components/StreakStrip";
import { ThemeSwitcher } from "./components/ThemeSwitcher";
import { useAuth } from "./context/AuthContext";
import { useTimer } from "./context/TimerContext";

type TabId = "focus" | "plan" | "timers" | "calendar" | "history" | "categories";

export function App() {
  const { user, loading: authLoading, storageMode, logout } = useAuth();
  const {
    activeSession,
    sessions,
    categories,
    categoriesById,
    plannedTasks,
    elapsedMs,
    activeCheckPrompt,
    acknowledgeActiveCheck,
    loading: sessionsLoading,
    busy,
    error,
    clearError,
    captureDraft,
    draftName,
    startTimer,
    startFromPlannedTask,
    requestEndTimer,
    submitCaptureModal,
    cancelCaptureModal,
    discardActiveTimer,
    updateSession,
    deleteSession,
  } = useTimer();

  const [tab, setTab] = useState<TabId>("focus");
  const [search, setSearch] = useState("");
  const [editingSession, setEditingSession] = useState<TimeSessionDto | null>(null);

  const timezone = user?.timezone ?? "UTC";
  const todayKey = useMemo(() => getLocalDateKey(new Date().toISOString(), timezone), [timezone]);

  const todaySessions = useMemo(
    () => sessions.filter((s) => getLocalDateKey(s.startedAt, timezone) === todayKey),
    [sessions, timezone, todayKey]
  );

  const todayCompletedMs = useMemo(
    () => todaySessions.reduce((acc, s) => acc + getElapsedMs(s.startedAt, s.endedAt), 0),
    [todaySessions]
  );

  const todayLeakMs = useMemo(() => {
    let total = 0;
    for (const s of todaySessions) {
      if (!s.categoryId) continue;
      const cat = categoriesById.get(s.categoryId);
      if (cat?.kind === "leak") {
        total += getElapsedMs(s.startedAt, s.endedAt);
      }
    }
    if (activeSession?.categoryId) {
      const cat = categoriesById.get(activeSession.categoryId);
      if (cat?.kind === "leak") total += elapsedMs;
    }
    return total;
  }, [todaySessions, categoriesById, activeSession, elapsedMs]);

  const avgFocus = useMemo(() => {
    const rated = todaySessions.filter((s) => s.focusQuality !== null);
    if (rated.length === 0) return null;
    const sum = rated.reduce((acc, s) => acc + (s.focusQuality ?? 0), 0);
    return (sum / rated.length).toFixed(1);
  }, [todaySessions]);

  const topPendingTasks = useMemo(
    () =>
      plannedTasks
        .filter((t) => t.status !== "done" && t.status !== "skipped")
        .sort((a, b) => PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank)
        .slice(0, 3),
    [plannedTasks]
  );

  const quickActivities = useMemo(() => {
    const seen = new Set<string>();
    const list: TimeSessionDto[] = [];
    for (const s of sessions) {
      const name = s.activityName.trim();
      if (!name || name === "Untitled Session") continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(s);
      if (list.length >= 6) break;
    }
    return list;
  }, [sessions]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => {
      const catName = s.categoryId ? categoriesById.get(s.categoryId)?.name ?? "" : "";
      return (
        s.activityName.toLowerCase().includes(q) ||
        s.notes.toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q) ||
        (s.energyMood ?? "").toLowerCase().includes(q) ||
        (s.priority ?? "").toLowerCase().includes(q)
      );
    });
  }, [sessions, search, categoriesById]);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-text-muted">
          <Logo size={34} />
          <p className="text-xs font-medium">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthView />;
  }

  const handleRestart = (session: TimeSessionDto) => {
    if (activeSession) {
      setTab("focus");
      return;
    }
    void startTimer(session.activityName, {
      categoryId: session.categoryId,
      priority: session.priority,
    });
  };

  const activeCategory = activeSession?.categoryId
    ? categoriesById.get(activeSession.categoryId) ?? null
    : null;

  const navItems: Array<{ id: TabId; label: string; icon: typeof Timer }> = [
    { id: "focus", label: "Focus", icon: Timer },
    { id: "plan", label: "Plan", icon: ListTodo },
    { id: "timers", label: "Timers", icon: Hourglass },
    { id: "calendar", label: "Calendar", icon: CalendarDays },
    { id: "history", label: "History", icon: History },
    { id: "categories", label: "Categories", icon: Tags },
  ];

  return (
    <div className="min-h-screen pb-40">
      {/* Top navigation shell */}
      <header className="sticky top-0 z-20 border-b border-border/80 bg-bg/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-2.5 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            <button
              type="button"
              onClick={() => {
                setTab("focus");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              title="Go to Focus"
              aria-label="TimeLens — Go to Focus home"
              className="shrink-0 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              <Logo size={26} isRunning={Boolean(activeSession)} elapsedMs={elapsedMs} />
            </button>
            <nav
              aria-label="Primary"
              className="tl-no-scrollbar flex items-center gap-0.5 rounded-xl bg-surface-muted/80 p-1"
            >
              {navItems.map(({ id, label, icon: Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`relative inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors sm:px-2.5 sm:text-xs ${
                      active ? "text-text" : "text-text-muted hover:text-text"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="tl-active-nav-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-surface shadow-sm ring-1 ring-border/70"
                        aria-hidden="true"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10 hidden sm:inline">{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <ThemeSwitcher headerMode />
            <button
              type="button"
              onClick={() => void logout()}
              title={`Sign out (${user.email})`}
              aria-label="Sign out"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface/70 text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto min-h-[calc(100vh-14rem)] max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        {error && (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-xs font-medium text-danger"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </span>
            <button
              type="button"
              onClick={clearError}
              className="rounded-lg p-1 hover:bg-danger/10"
              aria-label="Dismiss error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
          >
        {tab === "focus" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-text-muted">
                  {new Intl.DateTimeFormat(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    timeZone: timezone,
                  }).format(new Date())}
                </p>
                <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-text sm:text-3xl">
                  Welcome back, {user.displayName}
                </h1>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-medium text-text-muted">
                <span className="rounded-full border border-border bg-surface/75 px-2.5 py-1">
                  {timezone}
                </span>
                {storageMode === "dev-json" && (
                  <span className="rounded-full border border-border bg-surface-muted px-2.5 py-1">
                    Local Dev Store
                  </span>
                )}
              </div>
            </div>

            {/* Live active spotlight card with ambient breathing aura */}
            {activeSession && (
              <section className="tl-card relative overflow-hidden rounded-3xl !border-accent/30 p-5 sm:p-6">
                <div
                  aria-hidden="true"
                  className="tl-ambient-aura pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full blur-3xl"
                  style={{ backgroundColor: "var(--tl-accent-soft)" }}
                />
                <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-danger">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="tl-pulse-ring absolute inset-0 rounded-full bg-danger" />
                        <span className="relative h-2.5 w-2.5 rounded-full bg-danger" />
                      </span>
                      Live session
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-xl font-semibold tracking-tight text-text">
                        {draftName.trim() || activeSession.activityName || "Untitled focus block"}
                      </h2>
                      {activeCategory && <CategoryBadge category={activeCategory} />}
                      {activeSession.priority && <PriorityBadge priority={activeSession.priority} />}
                    </div>
                    <p className="mt-1 text-xs text-text-muted">
                      Started at {formatLocalTime(activeSession.startedAt, timezone)} · Tap End
                      below when ready
                    </p>
                  </div>
                  <div className="font-mono text-3xl font-bold tabular-nums tracking-tight text-text sm:text-4xl">
                    {formatTimerClock(elapsedMs)}
                  </div>
                </div>
              </section>
            )}

            {/* Today summary KPI cards (includes Time-Leak!) */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              <div className="tl-card tl-card-hover rounded-2xl p-4">
                <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  Today
                </p>
                <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-text sm:text-2xl">
                  {formatDurationCompact(todayCompletedMs + (activeSession ? elapsedMs : 0))}
                </p>
              </div>

              <div className="tl-card tl-card-hover rounded-2xl p-4">
                <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  Sessions
                </p>
                <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-text sm:text-2xl">
                  {todaySessions.length}
                </p>
              </div>

              <div className="tl-card tl-card-hover rounded-2xl p-4">
                <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  Avg Focus
                </p>
                <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-text sm:text-2xl">
                  {avgFocus ? `${avgFocus}/5` : "—"}
                </p>
              </div>

              <div
                className={`tl-card tl-card-hover rounded-2xl p-4 ${
                  todayLeakMs > 0 ? "!border-rose-500/35 bg-rose-500/5" : ""
                }`}
              >
                <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  Time-Leak
                </p>
                <p
                  className={`mt-1.5 font-mono text-xl font-bold tabular-nums sm:text-2xl ${
                    todayLeakMs > 0 ? "text-rose-500" : "text-text"
                  }`}
                >
                  {formatDurationCompact(todayLeakMs)}
                </p>
              </div>
            </section>

            {/* Compact Plan Today preview card */}
            {topPendingTasks.length > 0 && (
              <section className="rounded-2xl border border-border bg-surface p-4 shadow-card">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    Up next in today's plan
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab("plan")}
                    className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                  >
                    <span>Open Plan</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="space-y-2">
                  {topPendingTasks.map((task) => {
                    const cat = task.categoryId ? categoriesById.get(task.categoryId) ?? null : null;
                    return (
                      <div
                        key={task.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted/50 px-3 py-2"
                      >
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-medium text-text">{task.title}</span>
                          <PriorityBadge priority={task.priority} />
                          {cat && <CategoryBadge category={cat} />}
                          {task.targetMinutes !== null && (
                            <span className="text-[11px] tabular-nums text-text-muted">
                              {formatTargetMinutes(task.targetMinutes)}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={busy || Boolean(activeSession)}
                          onClick={() => void startFromPlannedTask(task.id)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-fg disabled:opacity-45"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>Start</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Quick restart chips */}
            {!activeSession && quickActivities.length > 0 && (
              <section>
                <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Quick restart
                </h2>
                <div className="flex flex-wrap gap-2">
                  {quickActivities.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      disabled={busy}
                      onClick={() => handleRestart(s)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-text shadow-sm transition-all hover:border-accent/45 hover:bg-accent-soft hover:text-accent disabled:opacity-50"
                    >
                      <Play className="h-3 w-3 fill-current opacity-80" />
                      <span className="max-w-[200px] truncate">{s.activityName}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Consistency Streak card */}
            <StreakStrip
              sessions={sessions}
              categories={categories}
              timezone={timezone}
              todayKey={todayKey}
            />

            {/* Today's timeline */}
            {sessionsLoading ? (
              <div className="rounded-2xl border border-border bg-surface/60 p-8 text-center text-xs text-text-muted">
                Syncing your sessions...
              </div>
            ) : (
              <SessionList
                sessions={todaySessions}
                categoriesById={categoriesById}
                timezone={timezone}
                grouped={false}
                emptyTitle="Ready for a clean slate"
                emptySubtitle="Tap Start in the floating glass timer bar below — or start a planned task from the Plan tab."
                onEdit={setEditingSession}
                onDelete={(s) => void deleteSession(s.id)}
                onRestart={handleRestart}
              />
            )}
          </div>
        )}

        {tab === "plan" && <PlanView />}

        {tab === "timers" && <FocusTimersView />}

        {tab === "calendar" && (
          <CalendarView
            timezone={timezone}
            onEditSession={setEditingSession}
            onRestartSession={handleRestart}
          />
        )}

        {tab === "categories" && <CategoriesView />}

        {tab === "history" && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-text">History</h1>
                <p className="text-xs text-text-muted">
                  {sessions.length} completed session{sessions.length === 1 ? "" : "s"} synced
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search activities, categories, mood..."
                  className="w-full rounded-xl border border-border bg-surface py-2 pl-9 pr-3 text-sm text-text placeholder:text-text-muted/65 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
            </div>

            <SessionList
              sessions={filteredHistory}
              categoriesById={categoriesById}
              timezone={timezone}
              grouped
              emptyTitle={search.trim() ? "No matching sessions" : "Your history is empty"}
              emptySubtitle={
                search.trim()
                  ? "Try a different keyword."
                  : "Completed sessions will show up here grouped by day."
              }
              onEdit={setEditingSession}
              onDelete={(s) => void deleteSession(s.id)}
              onRestart={handleRestart}
            />
          </div>
        )}
          </motion.div>
        </AnimatePresence>
      </main>

      <QuickCheckInToast />
      <GlassTimerBar />

      {captureDraft && (
        <CaptureModal
          mode="stop"
          session={captureDraft.session}
          categories={categories}
          endedAtOverride={captureDraft.endedAt}
          busy={busy}
          onSave={submitCaptureModal}
          onClose={cancelCaptureModal}
          onDiscard={discardActiveTimer}
        />
      )}

      {editingSession && (
        <CaptureModal
          mode="edit"
          session={editingSession}
          categories={categories}
          onSave={async (payload) => {
            await updateSession(editingSession.id, payload);
            setEditingSession(null);
          }}
          onClose={() => setEditingSession(null)}
        />
      )}

      {activeSession && activeCheckPrompt && (
        <ActiveCheckModal
          activityName={draftName || activeSession.activityName}
          elapsedMs={elapsedMs}
          checkMinuteMark={activeCheckPrompt.minuteMark}
          busy={busy}
          onContinue={acknowledgeActiveCheck}
          onEnd={() => {
            acknowledgeActiveCheck();
            void requestEndTimer();
          }}
        />
      )}
    </div>
  );
}
