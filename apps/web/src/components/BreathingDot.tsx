import type { CSSProperties } from "react";

interface BreathingDotProps {
  color: string;
  size?: "xs" | "sm" | "md" | "lg";
  vivid?: boolean;
  staggerIndex?: number;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BreathingDotProps["size"]>, string> = {
  xs: "h-2 w-2",
  sm: "h-2.5 w-2.5",
  md: "h-3 w-3",
  lg: "h-3.5 w-3.5",
};

/**
 * Crisp, clear category/priority dot.
 * Keeps static indicators calm with minimal glow; subtle breathing only when `vivid` (active/high).
 */
export function BreathingDot({
  color,
  size = "sm",
  vivid = false,
  staggerIndex = 0,
  className = "",
}: BreathingDotProps) {
  const offsetClass = `tl-breath-offset-${Math.abs(staggerIndex) % 4}`;
  const style = { "--tl-dot-color": color } as CSSProperties;

  return (
    <span
      aria-hidden="true"
      style={style}
      className={`tl-breath-dot shrink-0 ${SIZE_CLASSES[size]} ${
        vivid ? `tl-breath-dot-vivid ${offsetClass}` : ""
      } ${className}`}
    />
  );
}
