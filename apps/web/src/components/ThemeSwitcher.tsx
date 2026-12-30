import { THEME_META, THEMES, type ThemeId } from "@timelens/shared";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { theme } = useTheme();
  const { syncThemePreference } = useAuth();

  const handleSelect = (next: ThemeId) => {
    void syncThemePreference(next);
  };

  return (
    <div
      role="group"
      aria-label="Theme switcher"
      className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted/80 p-1"
    >
      {THEMES.map((id) => {
        const meta = THEME_META[id];
        const active = theme === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSelect(id)}
            title={`${meta.label} — ${meta.description}`}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all ${
              active
                ? "bg-surface text-text shadow-sm ring-1 ring-border"
                : "text-text-muted hover:text-text"
            }`}
          >
            <span
              className="h-3 w-3 rounded-full ring-1 ring-black/15"
              style={{
                background: `linear-gradient(135deg, ${meta.swatch[0]} 45%, ${meta.swatch[1]} 45%)`,
              }}
              aria-hidden="true"
            />
            <span className={compact ? "hidden sm:inline" : "inline"}>{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}
