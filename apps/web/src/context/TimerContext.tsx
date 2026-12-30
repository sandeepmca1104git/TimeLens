import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  formatTimerClock,
  getElapsedMs,
  type EnergyMood,
  type StopSessionInput,
  type TimeSessionDto,
  type UpdateSessionInput,
} from "@timelens/shared";
import { api, ApiError } from "../lib/api";
import { useAuth } from "./AuthContext";

interface CaptureDraft {
  session: TimeSessionDto;
  endedAt: string;
}

interface TimerContextValue {
  activeSession: TimeSessionDto | null;
  sessions: TimeSessionDto[];
  elapsedMs: number;
  loading: boolean;
  busy: boolean;
  error: string | null;
  draftName: string;
  setDraftName: (value: string) => void;
  captureDraft: CaptureDraft | null;
  recentCheckInSession: TimeSessionDto | null;
  dismissCheckIn: () => void;
  clearError: () => void;
  startTimer: (activityName?: string) => Promise<void>;
  commitActiveName: (name: string) => Promise<void>;
  requestEndTimer: () => Promise<void>;
  submitCaptureModal: (payload: {
    activityName: string;
    focusQuality: number | null;
    energyMood: EnergyMood | null;
    notes: string;
  }) => Promise<void>;
  cancelCaptureModal: () => void;
  discardActiveTimer: () => Promise<void>;
  updateSession: (sessionId: string, input: UpdateSessionInput) => Promise<TimeSessionDto>;
  deleteSession: (sessionId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const TimerContext = createContext<TimerContextValue | null>(null);

export function TimerProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [activeSession, setActiveSession] = useState<TimeSessionDto | null>(null);
  const [sessions, setSessions] = useState<TimeSessionDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [captureDraft, setCaptureDraft] = useState<CaptureDraft | null>(null);
  const [recentCheckInSession, setRecentCheckInSession] = useState<TimeSessionDto | null>(null);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [activeRes, listRes] = await Promise.all([
        api.getActiveSession(),
        api.listSessions(100),
      ]);
      setActiveSession(activeRes.session);
      setDraftName(activeRes.session?.activityName ?? "");
      setSessions(listRes.sessions);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load your sessions.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setActiveSession(null);
      setSessions([]);
      setDraftName("");
      setCaptureDraft(null);
      setRecentCheckInSession(null);
      return;
    }
    void refresh();
  }, [user, refresh]);

  // Monotonic wall-clock tick while a session is running
  useEffect(() => {
    if (!activeSession) {
      document.title = "TimeLens";
      return;
    }
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      const clock = formatTimerClock(getElapsedMs(activeSession.startedAt, null, current));
      const label = (draftName || activeSession.activityName || "Focusing").trim();
      document.title = `● ${clock} — ${label} | TimeLens`;
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSession, draftName]);

  // Auto-dismiss non-blocking quick check-in toast after 14s
  useEffect(() => {
    if (!recentCheckInSession) return;
    const timeout = window.setTimeout(() => setRecentCheckInSession(null), 14_000);
    return () => window.clearTimeout(timeout);
  }, [recentCheckInSession]);

  const elapsedMs = useMemo(() => {
    if (!activeSession) return 0;
    return getElapsedMs(activeSession.startedAt, captureDraft?.endedAt ?? null, nowMs);
  }, [activeSession, captureDraft, nowMs]);

  const startTimer = useCallback(
    async (overrideName?: string) => {
      if (!user || busy) return;
      const nameToUse = (overrideName !== undefined ? overrideName : draftName).trim();
      setBusy(true);
      setError(null);
      setRecentCheckInSession(null);
      try {
        const { session } = await api.startSession({
          id: crypto.randomUUID(),
          activityName: nameToUse,
          timezone: user.timezone,
          source: "web",
        });
        setActiveSession(session);
        setDraftName(session.activityName);
        setNowMs(Date.now());
      } catch (err) {
        if (err instanceof ApiError && err.code === "ACTIVE_SESSION_EXISTS") {
          const details = err.details as { activeSession?: TimeSessionDto } | undefined;
          if (details?.activeSession) {
            setActiveSession(details.activeSession);
            setDraftName(details.activeSession.activityName);
          }
        }
        setError(err instanceof Error ? err.message : "Could not start timer.");
      } finally {
        setBusy(false);
      }
    },
    [user, busy, draftName]
  );

  const commitActiveName = useCallback(
    async (name: string) => {
      if (!activeSession) return;
      const trimmed = name.trim();
      if (trimmed === activeSession.activityName) return;
      try {
        const { session } = await api.updateActiveSession({ activityName: trimmed });
        setActiveSession(session);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not rename active timer.");
      }
    },
    [activeSession]
  );

  const finalizeStop = useCallback(
    async (sessionId: string, payload: StopSessionInput, openToast: boolean) => {
      setBusy(true);
      setError(null);
      try {
        const { session } = await api.stopSession(sessionId, payload);
        setActiveSession(null);
        setCaptureDraft(null);
        setDraftName("");
        setSessions((prev) => [session, ...prev.filter((s) => s.id !== session.id)]);
        if (openToast) {
          setRecentCheckInSession(session);
        }
        document.title = "TimeLens";
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not stop timer.");
      } finally {
        setBusy(false);
      }
    },
    []
  );

  const requestEndTimer = useCallback(async () => {
    if (!activeSession || busy) return;
    const effectiveName = draftName.trim();
    const endedAt = new Date().toISOString();
    if (!effectiveName) {
      // Slide-up Smart Capture Modal when activity name is blank on End
      setCaptureDraft({ session: activeSession, endedAt });
      return;
    }
    await finalizeStop(activeSession.id, { activityName: effectiveName, endedAt }, true);
  }, [activeSession, busy, draftName, finalizeStop]);

  const submitCaptureModal = useCallback(
    async (payload: {
      activityName: string;
      focusQuality: number | null;
      energyMood: EnergyMood | null;
      notes: string;
    }) => {
      if (!captureDraft) return;
      await finalizeStop(
        captureDraft.session.id,
        {
          activityName: payload.activityName.trim() || "Untitled Session",
          focusQuality: payload.focusQuality,
          energyMood: payload.energyMood,
          notes: payload.notes.trim(),
          endedAt: captureDraft.endedAt,
        },
        false
      );
    },
    [captureDraft, finalizeStop]
  );

  const cancelCaptureModal = useCallback(() => {
    setCaptureDraft(null);
  }, []);

  const discardActiveTimer = useCallback(async () => {
    if (!activeSession || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.deleteSession(activeSession.id);
      setActiveSession(null);
      setCaptureDraft(null);
      setDraftName("");
      document.title = "TimeLens";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not discard timer.");
    } finally {
      setBusy(false);
    }
  }, [activeSession, busy]);

  const updateSession = useCallback(async (sessionId: string, input: UpdateSessionInput) => {
    const { session } = await api.updateSession(sessionId, input);
    setSessions((prev) => prev.map((s) => (s.id === session.id ? session : s)));
    setRecentCheckInSession((prev) => (prev && prev.id === session.id ? session : prev));
    return session;
  }, []);

  const deleteSession = useCallback(async (sessionId: string) => {
    await api.deleteSession(sessionId);
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    setRecentCheckInSession((prev) => (prev && prev.id === sessionId ? null : prev));
  }, []);

  return (
    <TimerContext.Provider
      value={{
        activeSession,
        sessions,
        elapsedMs,
        loading,
        busy,
        error,
        draftName,
        setDraftName,
        captureDraft,
        recentCheckInSession,
        dismissCheckIn: () => setRecentCheckInSession(null),
        clearError: () => setError(null),
        startTimer,
        commitActiveName,
        requestEndTimer,
        submitCaptureModal,
        cancelCaptureModal,
        discardActiveTimer,
        updateSession,
        deleteSession,
        refresh,
      }}
    >
      {children}
    </TimerContext.Provider>
  );
}

export function useTimer(): TimerContextValue {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error("useTimer must be used inside TimerProvider");
  return ctx;
}
