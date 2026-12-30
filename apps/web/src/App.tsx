import { useMemo, useState } from "react";
import { AlertCircle, History, LogOut, Play, Search, Timer, X } from "lucide-react";
import {
  formatDurationCompact,
  formatLocalTime,
  formatTimerClock,
  getElapsedMs,
  getLocalDateKey,
  type TimeSessionDto,
} from "@timelens/shared";
import { AuthView } from "./components/AuthView";
import { CaptureModal } from "./components/CaptureModal";
import { GlassTimerBar } from "./components/GlassTimerBar";
import { Logo } from "./components/Logo";
import { QuickCheckInToast } from "./components/QuickCheckInToast";
import { SessionList } from "./components/SessionList";
import { ThemeSwitcher } from "./components/ThemeSwitcher";
import { useAuth } from "./context/AuthContext";
import { useTimer } from "./context/TimerContext";

type TabId = "focus" | "history";

export function App() {
  const { user, loading: authLoading, storageMode, logout } = useAuth();
  const {
    activeSession,
    sessions,
    elapsedMs,
    loading: sessionsLoading,
    busy,
    error,
    clearError,
    captureDraft,
    draftName,
    startTimer,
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

  const avgFocus = useMemo(() => {
    const rated = todaySessions.filter((s) => s.focusQuality !== null);
    if (rated.length === 0) return null;
    const sum = rated.reduce((acc, s) => acc + (s.focusQuality ?? 0), 0);
    return (sum / rated.length).toFixed(1);
  }, [todaySessions]);

  // Distinct recent activity names for 1-tap restart
  const quickActivities = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const s of sessions) {
      const name = s.activityName.trim();
      if (!name || name === "Untitled Session") continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(name);
      if (list.length >= 6) break;
    }
    return list;
  }, [sessions]);

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.activityName.toLowerCase().includes(q) ||
        s.notes.toLowerCase().includes(q) ||
        (s.energyMood ?? "").toLowerCase().includes(q)
    );
  }, [sessions, search]);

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

  const handleRestart = (activityName: string) => {
    if (activeSession) {
      setTab("focus");
      return;
    }
    void startTimer(activityName);
  };

  return (
    <div className="min-h-screen pb-32">
      {/* Top navigation shell */}
      <header className="sticky top-0 z-20 border-b border-border/80 bg-bg/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-5">
            <Logo size={28} />
            <nav
              aria-label="Primary"
              className="flex items-center gap-1 rounded-xl bg-surface-muted/80 p-1"
            >
              <button
                type="button"
                onClick={() => setTab("focus")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  tab === "focus"
                    ? "bg-surface text-text shadow-sm"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <Timer className="h-3.5 w-3.5" />
                <span>Focus</span>
              </button>
              <button
                type="button"
                onClick={() => setTab("history")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  tab === "history"
                    ? "bg-surface text-text shadow-sm"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <History className="h-3.5 w-3.5" />
                <span>History</span>
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeSwitcher compact />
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
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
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

        {tab === "focus" ? (
          <div className="space-y-6">
            {/* Greeting + storage badge */}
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

            {/* Live active spotlight card */}
            {activeSession && (
              <section className="relative overflow-hidden rounded-3xl border border-accent/25 bg-surface p-5 shadow-card sm:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-danger">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="tl-pulse-ring absolute inset-0 rounded-full bg-danger" />
                        <span className="relative h-2.5 w-2.5 rounded-full bg-danger" />
                      </span>
                      Live session
                    </div>
                    <h2 className="mt-1.5 truncate text-xl font-semibold tracking-tight text-text">
                      {draftName.trim() || activeSession.activityName || "Untitled focus block"}
                    </h2>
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

            {/* Today summary KPI cards */}
            <section className="grid grid-cols-3 gap-3 sm:gap-4">
              <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
                <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  Today
                </p>
                <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-text sm:text-2xl">
                  {formatDurationCompact(todayCompletedMs + (activeSession ? elapsedMs : 0))}
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
                <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  Sessions
                </p>
                <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-text sm:text-2xl">
                  {todaySessions.length}
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
                <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  Avg Focus
                </p>
                <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-text sm:text-2xl">
                  {avgFocus ? `${avgFocus}/5` : "—"}
                </p>
              </div>
            </section>

            {/* Quick restart chips */}
            {!activeSession && quickActivities.length > 0 && (
              <section>
                <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  Quick restart
                </h2>
                <div className="flex flex-wrap gap-2">
                  {quickActivities.map((name) => (
                    <button
                      key={name}
                      type="button"
                      disabled={busy}
                      onClick={() => handleRestart(name)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-text shadow-sm transition-all hover:border-accent/45 hover:bg-accent-soft hover:text-accent disabled:opacity-50"
                    >
                      <Play className="h-3 w-3 fill-current opacity-80" />
                      <span className="max-w-[200px] truncate">{name}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Today's timeline */}
            {sessionsLoading ? (
              <div className="rounded-2xl border border-border bg-surface/60 p-8 text-center text-xs text-text-muted">
                Syncing your sessions...
              </div>
            ) : (
              <SessionList
                sessions={todaySessions}
                timezone={timezone}
                grouped={false}
                emptyTitle="Ready for a clean slate"
                emptySubtitle="Tap Start in the floating glass timer bar below — you can name the activity now or after you finish."
                onEdit={setEditingSession}
                onDelete={(s) => void deleteSession(s.id)}
                onRestart={handleRestart}
              />
            )}
          </div>
        ) : (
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
                  placeholder="Search activities, notes, mood..."
                  className="w-full rounded-xl border border-border bg-surface py-2 pl-9 pr-3 text-sm text-text placeholder:text-text-muted/65 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
            </div>

            <SessionList
              sessions={filteredHistory}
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
      </main>

      {/* Optional quick check-in toast when ending a pre-named session */}
      <QuickCheckInToast />

      {/* Persistent floating glass timer bar */}
      <GlassTimerBar />

      {/* Slide-up modal when activity name is blank on End */}
      {captureDraft && (
        <CaptureModal
          mode="stop"
          session={captureDraft.session}
          endedAtOverride={captureDraft.endedAt}
          busy={busy}
          onSave={submitCaptureModal}
          onClose={cancelCaptureModal}
          onDiscard={discardActiveTimer}
        />
      )}

      {/* Edit completed session modal */}
      {editingSession && (
        <CaptureModal
          mode="edit"
          session={editingSession}
          onSave={async (payload) => {
            await updateSession(editingSession.id, payload);
            setEditingSession(null);
          }}
          onClose={() => setEditingSession(null)}
        />
      )}
    </div>
  );
}
