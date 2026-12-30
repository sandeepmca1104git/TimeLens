import { useState, type FormEvent } from "react";
import { ArrowRight, Clock, ShieldCheck, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { Logo } from "./Logo";
import { ThemeSwitcher } from "./ThemeSwitcher";

function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function AuthView() {
  const { login, register, storageMode } = useAuth();
  const { theme } = useTheme();
  const [mode, setMode] = useState<"login" | "register">("register");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const timezone = detectBrowserTimezone();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "register") {
        await register({
          displayName: displayName.trim(),
          email: email.trim(),
          password,
          timezone,
          theme,
        });
      } else {
        await login({ email: email.trim(), password });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col px-4 py-6 sm:px-6">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
        <Logo />
        <ThemeSwitcher compact />
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center py-10">
        <div className="grid w-full items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/80 px-3 py-1 text-xs font-medium text-accent shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
              Phase 1 · Core Timer & Smart Capture
            </span>
            <h1 className="mt-5 text-3xl font-bold tracking-tight text-text sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              See where your hours go — without fighting a timer.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-text-muted sm:text-base">
              One tap to start. Optional quick capture when you stop. Built API-first so your
              focus history syncs seamlessly from Web to Android and iOS.
            </p>

            <div className="mt-8 space-y-3 text-sm text-text-muted">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Clock className="h-4 w-4" />
                </span>
                <span>Floating glass timer persists cleanly across tabs and reloads</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-success-soft text-success">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <span>Server-authoritative timestamps with single-active-timer sync</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 lg:justify-self-end lg:w-full lg:max-w-md">
            <div className="tl-glass rounded-3xl p-6 sm:p-7">
              <div className="mb-5 flex rounded-xl bg-surface-muted p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
                    mode === "register"
                      ? "bg-surface text-text shadow-sm"
                      : "text-text-muted hover:text-text"
                  }`}
                >
                  Create account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
                    mode === "login"
                      ? "bg-surface text-text shadow-sm"
                      : "text-text-muted hover:text-text"
                  }`}
                >
                  Sign in
                </button>
              </div>

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                {mode === "register" && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="mb-1.5 block text-xs font-medium text-text-muted"
                    >
                      Your name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Alex"
                      autoComplete="name"
                      className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-xs font-medium text-text-muted"
                  >
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1.5 block text-xs font-medium text-text-muted"
                  >
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={mode === "register" ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
                    autoComplete={mode === "register" ? "new-password" : "current-password"}
                    className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                </div>

                {error && (
                  <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-fg shadow-sm transition-all hover:bg-accent-hover disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? "Please wait..."
                      : mode === "register"
                        ? "Start tracking"
                        : "Sign in to TimeLens"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="mt-4 flex items-center justify-between text-[11px] text-text-muted">
                <span>Timezone: {timezone}</span>
                {storageMode === "dev-json" && (
                  <span className="rounded-full bg-surface-muted px-2 py-0.5 font-medium">
                    Local Dev Store
                  </span>
                )}
                {storageMode === "postgres" && (
                  <span className="rounded-full bg-success-soft px-2 py-0.5 font-medium text-success">
                    PostgreSQL
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
