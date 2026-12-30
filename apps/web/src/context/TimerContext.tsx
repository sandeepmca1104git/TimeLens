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
  getLocalDateKey,
  type CategoryDto,
  type CreateCategoryInput,
  type CreatePlannedTaskInput,
  type EnergyMood,
  type PlannedTaskDto,
  type Priority,
  type StopSessionInput,
  type TimeSessionDto,
  type UpdateCategoryInput,
  type UpdatePlannedTaskInput,
  type UpdateSessionInput,
} from "@timelens/shared";
import { api, ApiError } from "../lib/api";
import { useAuth } from "./AuthContext";

const CHECK_INTERVAL_MS = 55 * 60_000;
const ACK_STORAGE_PREFIX = "timelens_active_ack_";

function readAckCount(sessionId: string): number {
  try {
    const raw = localStorage.getItem(`${ACK_STORAGE_PREFIX}${sessionId}`);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

function writeAckCount(sessionId: string, count: number): void {
  try {
    localStorage.setItem(`${ACK_STORAGE_PREFIX}${sessionId}`, String(count));
  } catch {
    // Ignore storage errors
  }
}

interface CaptureDraft {
  session: TimeSessionDto;
  endedAt: string;
}

interface TimerContextValue {
  activeSession: TimeSessionDto | null;
  sessions: TimeSessionDto[];
  categories: CategoryDto[];
  categoriesById: Map<string, CategoryDto>;
  plannedTasks: PlannedTaskDto[];
  todayDateKey: string;
  elapsedMs: number;
  activeCheckPrompt: { minuteMark: number } | null;
  acknowledgeActiveCheck: () => void;
  loading: boolean;
  busy: boolean;
  error: string | null;
  draftName: string;
  setDraftName: (value: string) => void;
  draftCategoryId: string | null;
  setDraftCategoryId: (value: string | null) => void;
  draftPriority: Priority | null;
  setDraftPriority: (value: Priority | null) => void;
  captureDraft: CaptureDraft | null;
  recentCheckInSession: TimeSessionDto | null;
  dismissCheckIn: () => void;
  clearError: () => void;
  startTimer: (
    activityName?: string,
    opts?: { categoryId?: string | null; priority?: Priority | null }
  ) => Promise<void>;
  startFromPlannedTask: (taskId: string) => Promise<void>;
  commitActiveName: (name: string) => Promise<void>;
  updateActiveMeta: (input: {
    categoryId?: string | null;
    priority?: Priority | null;
  }) => Promise<void>;
  requestEndTimer: () => Promise<void>;
  submitCaptureModal: (payload: {
    activityName: string;
    categoryId: string | null;
    priority: Priority | null;
    focusQuality: number | null;
    energyMood: EnergyMood | null;
    notes: string;
  }) => Promise<void>;
  cancelCaptureModal: () => void;
  discardActiveTimer: () => Promise<void>;
  updateSession: (sessionId: string, input: UpdateSessionInput) => Promise<TimeSessionDto>;
  deleteSession: (sessionId: string) => Promise<void>;
  // Phase 2 Categories
  createCategory: (input: CreateCategoryInput) => Promise<CategoryDto>;
  updateCategory: (categoryId: string, input: UpdateCategoryInput) => Promise<CategoryDto>;
  archiveCategory: (categoryId: string) => Promise<void>;
  // Phase 2 Planning Queue
  createPlannedTask: (input: CreatePlannedTaskInput) => Promise<PlannedTaskDto>;
  updatePlannedTask: (taskId: string, input: UpdatePlannedTaskInput) => Promise<PlannedTaskDto>;
  deletePlannedTask: (taskId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const TimerContext = createContext<TimerContextValue | null>(null);

export function TimerProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [activeSession, setActiveSession] = useState<TimeSessionDto | null>(null);
  const [sessions, setSessions] = useState<TimeSessionDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [plannedTasks, setPlannedTasks] = useState<PlannedTaskDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftCategoryId, setDraftCategoryId] = useState<string | null>(null);
  const [draftPriority, setDraftPriority] = useState<Priority | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [captureDraft, setCaptureDraft] = useState<CaptureDraft | null>(null);
  const [recentCheckInSession, setRecentCheckInSession] = useState<TimeSessionDto | null>(null);
  const [acknowledgedChecks, setAcknowledgedChecks] = useState(0);

  const todayDateKey = useMemo(
    () => getLocalDateKey(new Date().toISOString(), user?.timezone ?? "UTC"),
    [user?.timezone]
  );

  const categoriesById = useMemo(() => {
    const map = new Map<string, CategoryDto>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const dateKey = getLocalDateKey(new Date().toISOString(), user.timezone);
      const [activeRes, listRes, catRes, planRes] = await Promise.all([
        api.getActiveSession(),
        api.listSessions(100),
        api.listCategories(),
        api.listPlannedTasks(dateKey),
      ]);
      setActiveSession(activeRes.session);
      setDraftName(activeRes.session?.activityName ?? "");
      setDraftCategoryId(activeRes.session?.categoryId ?? null);
      setDraftPriority(activeRes.session?.priority ?? null);
      setSessions(listRes.sessions);
      setCategories(catRes.categories);
      setPlannedTasks(planRes.tasks);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load your workspace.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setActiveSession(null);
      setSessions([]);
      setCategories([]);
      setPlannedTasks([]);
      setDraftName("");
      setDraftCategoryId(null);
      setDraftPriority(null);
      setCaptureDraft(null);
      setRecentCheckInSession(null);
      return;
    }
    void refresh();
  }, [user, refresh]);

  useEffect(() => {
    if (!activeSession) {
      setAcknowledgedChecks(0);
      return;
    }
    setAcknowledgedChecks(readAckCount(activeSession.id));
  }, [activeSession]);

  // Monotonic wall-clock tick + IMMEDIATE browser tab title update while running
  useEffect(() => {
    if (!activeSession) {
      document.title = "TimeLens";
      return;
    }
    const updateClockAndTitle = () => {
      const current = Date.now();
      setNowMs(current);
      const clock = formatTimerClock(getElapsedMs(activeSession.startedAt, null, current));
      const label = (draftName || activeSession.activityName || "Focusing").trim();
      document.title = `● ${clock} · ${label} — TimeLens`;
    };
    updateClockAndTitle();
    const id = window.setInterval(updateClockAndTitle, 1000);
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

  const activeCheckPrompt = useMemo(() => {
    if (!activeSession || captureDraft) return null;
    const dueCount = Math.floor(elapsedMs / CHECK_INTERVAL_MS);
    if (dueCount > 0 && dueCount > acknowledgedChecks) {
      return { minuteMark: dueCount * 55 };
    }
    return null;
  }, [activeSession, captureDraft, elapsedMs, acknowledgedChecks]);

  const acknowledgeActiveCheck = useCallback(() => {
    if (!activeSession) return;
    const dueCount = Math.max(acknowledgedChecks + 1, Math.floor(elapsedMs / CHECK_INTERVAL_MS));
    setAcknowledgedChecks(dueCount);
    writeAckCount(activeSession.id, dueCount);
  }, [activeSession, elapsedMs, acknowledgedChecks]);

  const startTimer = useCallback(
    async (
      overrideName?: string,
      opts?: { categoryId?: string | null; priority?: Priority | null }
    ) => {
      if (!user || busy) return;
      const nameToUse = (overrideName !== undefined ? overrideName : draftName).trim();
      const catToUse = opts && "categoryId" in opts ? opts.categoryId ?? null : draftCategoryId;
      const prioToUse = opts && "priority" in opts ? opts.priority ?? null : draftPriority;
      setBusy(true);
      setError(null);
      setRecentCheckInSession(null);
      try {
        const { session } = await api.startSession({
          id: crypto.randomUUID(),
          activityName: nameToUse,
          categoryId: catToUse,
          priority: prioToUse,
          timezone: user.timezone,
          source: "web",
        });
        setActiveSession(session);
        setDraftName(session.activityName);
        setDraftCategoryId(session.categoryId);
        setDraftPriority(session.priority);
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
    [user, busy, draftName, draftCategoryId, draftPriority]
  );

  const startFromPlannedTask = useCallback(
    async (taskId: string) => {
      if (!user || busy) return;
      setBusy(true);
      setError(null);
      setRecentCheckInSession(null);
      try {
        const { task, session } = await api.startPlannedTask(taskId);
        setActiveSession(session);
        setDraftName(session.activityName);
        setDraftCategoryId(session.categoryId);
        setDraftPriority(session.priority);
        setPlannedTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
        setNowMs(Date.now());
      } catch (err) {
        if (err instanceof ApiError && err.code === "ACTIVE_SESSION_EXISTS") {
          const details = err.details as { activeSession?: TimeSessionDto } | undefined;
          if (details?.activeSession) {
            setActiveSession(details.activeSession);
            setDraftName(details.activeSession.activityName);
          }
        }
        setError(err instanceof Error ? err.message : "Could not start planned task.");
      } finally {
        setBusy(false);
      }
    },
    [user, busy]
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

  const updateActiveMeta = useCallback(
    async (input: { categoryId?: string | null; priority?: Priority | null }) => {
      if (!activeSession) return;
      try {
        const { session } = await api.updateActiveSession(input);
        setActiveSession(session);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not update active timer.");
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
        setDraftCategoryId(null);
        setDraftPriority(null);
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
      setCaptureDraft({ session: activeSession, endedAt });
      return;
    }
    await finalizeStop(
      activeSession.id,
      {
        activityName: effectiveName,
        categoryId: activeSession.categoryId,
        priority: activeSession.priority,
        endedAt,
      },
      true
    );
  }, [activeSession, busy, draftName, finalizeStop]);

  const submitCaptureModal = useCallback(
    async (payload: {
      activityName: string;
      categoryId: string | null;
      priority: Priority | null;
      focusQuality: number | null;
      energyMood: EnergyMood | null;
      notes: string;
    }) => {
      if (!captureDraft) return;
      await finalizeStop(
        captureDraft.session.id,
        {
          activityName: payload.activityName.trim() || "Untitled Session",
          categoryId: payload.categoryId,
          priority: payload.priority,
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
      setDraftCategoryId(null);
      setDraftPriority(null);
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

  // --- Categories CRUD ---
  const createCategory = useCallback(async (input: CreateCategoryInput) => {
    const { category } = await api.createCategory(input);
    setCategories((prev) => [...prev, category].sort((a, b) => a.sortOrder - b.sortOrder));
    return category;
  }, []);

  const updateCategory = useCallback(
    async (categoryId: string, input: UpdateCategoryInput) => {
      const { category } = await api.updateCategory(categoryId, input);
      setCategories((prev) =>
        prev
          .map((c) => (c.id === category.id ? category : c))
          .sort((a, b) => a.sortOrder - b.sortOrder)
      );
      return category;
    },
    []
  );

  const archiveCategory = useCallback(async (categoryId: string) => {
    await api.archiveCategory(categoryId);
    setCategories((prev) => prev.filter((c) => c.id !== categoryId));
  }, []);

  // --- Planning Queue CRUD ---
  const createPlannedTask = useCallback(
    async (input: CreatePlannedTaskInput) => {
      const { task } = await api.createPlannedTask({
        ...input,
        plannedDate: input.plannedDate ?? todayDateKey,
      });
      setPlannedTasks((prev) => [...prev, task]);
      return task;
    },
    [todayDateKey]
  );

  const updatePlannedTask = useCallback(
    async (taskId: string, input: UpdatePlannedTaskInput) => {
      const { task } = await api.updatePlannedTask(taskId, input);
      setPlannedTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
      return task;
    },
    []
  );

  const deletePlannedTask = useCallback(async (taskId: string) => {
    await api.deletePlannedTask(taskId);
    setPlannedTasks((prev) => prev.filter((t) => t.id !== taskId));
  }, []);

  return (
    <TimerContext.Provider
      value={{
        activeSession,
        sessions,
        categories,
        categoriesById,
        plannedTasks,
        todayDateKey,
        elapsedMs,
        activeCheckPrompt,
        acknowledgeActiveCheck,
        loading,
        busy,
        error,
        draftName,
        setDraftName,
        draftCategoryId,
        setDraftCategoryId,
        draftPriority,
        setDraftPriority,
        captureDraft,
        recentCheckInSession,
        dismissCheckIn: () => setRecentCheckInSession(null),
        clearError: () => setError(null),
        startTimer,
        startFromPlannedTask,
        commitActiveName,
        updateActiveMeta,
        requestEndTimer,
        submitCaptureModal,
        cancelCaptureModal,
        discardActiveTimer,
        updateSession,
        deleteSession,
        createCategory,
        updateCategory,
        archiveCategory,
        createPlannedTask,
        updatePlannedTask,
        deletePlannedTask,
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
