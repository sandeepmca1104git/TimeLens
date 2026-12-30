import { motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import {
  COLOR_TOKEN_META,
  PRIORITIES,
  PRIORITY_META,
  type CategoryDto,
  type Priority,
} from "@timelens/shared";
import { BreathingDot } from "./BreathingDot";

function getPriorityVar(priority: Priority): string {
  if (priority === "high") return "var(--tl-prio-high)";
  if (priority === "medium") return "var(--tl-prio-med)";
  return "var(--tl-prio-low)";
}

export function CategoryBadge({ category, index = 0 }: { category: CategoryDto; index?: number }) {
  const color = COLOR_TOKEN_META[category.colorToken]?.hex ?? "#64748b";
  const isLeak = category.kind === "leak";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm transition-colors ${
        isLeak
          ? "border border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-300"
          : "border border-border bg-surface-muted/80 text-text"
      }`}
    >
      {isLeak ? (
        <span className="inline-flex items-center gap-1">
          <BreathingDot color="#f43f5e" size="xs" vivid staggerIndex={index} />
          <AlertTriangle className="h-3 w-3 shrink-0 text-rose-500" />
        </span>
      ) : (
        <BreathingDot color={color} size="xs" staggerIndex={index} />
      )}
      <span className="max-w-[140px] truncate">{category.name}</span>
    </span>
  );
}

export function PriorityBadge({ priority, index = 0 }: { priority: Priority; index?: number }) {
  const toneClass =
    priority === "high"
      ? "tl-prio-high"
      : priority === "medium"
        ? "tl-prio-medium"
        : "tl-prio-low";
  return (
    <span
      title={`${PRIORITY_META[priority].label} priority`}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${toneClass}`}
    >
      <BreathingDot
        color={getPriorityVar(priority)}
        size="xs"
        vivid={priority === "high"}
        staggerIndex={index}
      />
      {PRIORITY_META[priority].label}
    </span>
  );
}

export function PriorityPicker({
  value,
  onChange,
  allowClear = false,
}: {
  value: Priority | null;
  onChange: (next: Priority | null) => void;
  allowClear?: boolean;
}) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1.5" role="group" aria-label="Priority">
      {PRIORITIES.map((p, idx) => {
        const active = value === p;
        const solidClass =
          p === "high"
            ? "tl-prio-solid-high"
            : p === "medium"
              ? "tl-prio-solid-medium"
              : "tl-prio-solid-low";
        return (
          <motion.button
            key={p}
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => onChange(active && allowClear ? null : p)}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all ${
              active
                ? `${solidClass} shadow-sm`
                : "border-border bg-surface-muted/60 text-text-muted hover:text-text"
            }`}
          >
            {active ? (
              <span className="h-2 w-2 rounded-full bg-current opacity-90" aria-hidden="true" />
            ) : (
              <BreathingDot
                color={getPriorityVar(p)}
                size="sm"
                vivid={p === "high"}
                staggerIndex={idx}
              />
            )}
            {PRIORITY_META[p].label}
          </motion.button>
        );
      })}
    </div>
  );
}

export function CategoryPicker({
  categories,
  value,
  onChange,
}: {
  categories: CategoryDto[];
  value: string | null;
  onChange: (next: string | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Category">
      {categories.map((cat, idx) => {
        const active = value === cat.id;
        const hex = COLOR_TOKEN_META[cat.colorToken]?.hex ?? "#64748b";
        const isLeak = cat.kind === "leak";
        return (
          <motion.button
            key={cat.id}
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => onChange(active ? null : cat.id)}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all ${
              active
                ? isLeak
                  ? "border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300"
                  : "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface-muted/60 text-text-muted hover:border-accent/40 hover:text-text"
            }`}
          >
            <BreathingDot
              color={isLeak ? "#f43f5e" : hex}
              size="sm"
              vivid={active || isLeak}
              staggerIndex={idx}
            />
            <span>{cat.name}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
