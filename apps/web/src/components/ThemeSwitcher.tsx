import { motion } from "framer-motion";
import { THEME_META, THEMES, type ThemeId } from "@timelens/shared";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { BreathingDot } from "./BreathingDot";

export function ThemeSwitcher({
  compact = false,
  headerMode = false,
}: {
  compact?: boolean;
  headerMode?: boolean;
}) {
  const { theme } = useTheme();
  const { syncThemePreference } = useAuth();

  const handleSelect = (next: ThemeId) => {
    void syncThemePreference(next);
  };

  return (
    <div
      role="group"
      aria-label="Theme switcher"
      className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted/80 p-1 backdrop-blur-md"
    >
      {THEMES.map((id, idx) => {
        const meta = THEME_META[id];
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSelect(id)}
            title={`${meta.label} — ${meta.description}`}
            aria-pressed={active}
            className={`relative inline-flex items-center gap-1.5 rounded-full py-1 text-xs font-medium transition-colors ${
              headerMode ? "px-1.5" : "px-2.5"
            } ${
              active ? "text-text" : "text-text-muted hover:text-text"
            }`}
          >
            {active && (
              <motion.span
                layoutId="tl-theme-pill"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-surface shadow-sm ring-1 ring-border/70"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 flex items-center">
              {active ? (
                <BreathingDot color={meta.swatch[1]} size="sm" vivid staggerIndex={idx} />
              ) : (
                <span
                  className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15"
                  style={{
                    background: `linear-gradient(135deg, ${meta.swatch[0]} 45%, ${meta.swatch[1]} 45%)`,
                  }}
                  aria-hidden="true"
                />
              )}
            </span>
            <span
              className={`relative z-10 ${
                headerMode ? "hidden" : compact ? "hidden sm:inline" : "inline"
              }`}
            >
              {meta.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
