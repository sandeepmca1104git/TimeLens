import { ENERGY_MOOD_META, ENERGY_MOODS, type EnergyMood } from "@timelens/shared";

const FOCUS_LABELS: Record<number, string> = {
  1: "Foggy",
  2: "Low",
  3: "Steady",
  4: "Sharp",
  5: "Flow",
};

export function FocusQualityPicker({
  value,
  onChange,
  compact = false,
}: {
  value: number | null;
  onChange: (next: number | null) => void;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Focus quality">
      {[1, 2, 3, 4, 5].map((score) => {
        const active = value === score;
        return (
          <button
            key={score}
            type="button"
            onClick={() => onChange(active ? null : score)}
            aria-pressed={active}
            title={`Focus ${score}/5 — ${FOCUS_LABELS[score]}`}
            className={`inline-flex items-center justify-center rounded-lg border text-xs font-medium transition-all ${
              compact ? "h-7 min-w-[28px] px-2" : "h-9 min-w-[56px] flex-col px-2.5 leading-tight"
            } ${
              active
                ? "border-accent bg-accent text-accent-fg shadow-sm"
                : "border-border bg-surface-muted/60 text-text-muted hover:border-accent/40 hover:text-text"
            }`}
          >
            <span className="tabular-nums font-semibold">{score}</span>
            {!compact && <span className="text-[10px] opacity-85">{FOCUS_LABELS[score]}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function EnergyMoodPicker({
  value,
  onChange,
  compact = false,
}: {
  value: EnergyMood | null;
  onChange: (next: EnergyMood | null) => void;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Energy or mood">
      {ENERGY_MOODS.map((mood) => {
        const meta = ENERGY_MOOD_META[mood];
        const active = value === mood;
        const polarityDot =
          meta.polarity === "positive"
            ? "bg-success"
            : meta.polarity === "negative"
              ? "bg-danger"
              : "bg-warning";

        return (
          <button
            key={mood}
            type="button"
            onClick={() => onChange(active ? null : mood)}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 rounded-full border font-medium transition-all ${
              compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs"
            } ${
              active
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface-muted/60 text-text-muted hover:border-accent/40 hover:text-text"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${polarityDot}`} aria-hidden="true" />
            <span>{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}
