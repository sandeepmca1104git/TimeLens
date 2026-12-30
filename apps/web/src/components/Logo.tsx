import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

const TRANSITION_INTERVAL_MS = 10_000; // TEST: temporarily 10s (production: 5 * 60_000)
const FORTY_MIN_MS = 40 * 60_000;

const ICON_VARIANTS = [
  { rotate: [0, -14, 14, -6, 0], scale: [1, 1.18, 1.05, 1] },
  { y: [0, -7, 2, 0], scale: [1, 1.14, 1] },
  { rotate: [0, 360], scale: [1, 1.12, 1] },
  { scale: [1, 1.24, 0.9, 1.08, 1] },
];

const TEXT_VARIANTS = [
  { letterSpacing: ["0em", "0.1em", "0em"], y: [0, -2, 0], opacity: [1, 0.72, 1] },
  { y: [0, -5, 1, 0], scale: [1, 1.06, 1] },
  { x: [0, 7, -4, 0], opacity: [1, 0.78, 1] },
  { scale: [1, 1.1, 0.96, 1], color: ["var(--tl-text)", "var(--tl-accent)", "var(--tl-text)"] },
];

interface LogoProps {
  size?: number;
  isRunning?: boolean;
  elapsedMs?: number;
}

export function Logo({ size = 28, isRunning = false, elapsedMs = 0 }: LogoProps) {
  const isSweating = isRunning && elapsedMs >= FORTY_MIN_MS;
  const milestone = isRunning ? Math.floor(elapsedMs / TRANSITION_INTERVAL_MS) : 0;
  const [activeAnim, setActiveAnim] = useState<{ idx: number; seq: number } | null>(null);
  const lastMilestoneRef = useRef(0);

  useEffect(() => {
    if (!isRunning || milestone === 0) {
      lastMilestoneRef.current = 0;
      setActiveAnim(null);
      return;
    }
    if (milestone > lastMilestoneRef.current) {
      lastMilestoneRef.current = milestone;
      setActiveAnim((prev) => ({
        idx: milestone % ICON_VARIANTS.length,
        seq: (prev?.seq ?? 0) + 1,
      }));
    }
  }, [isRunning, milestone]);

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="relative inline-flex items-center justify-center">
        {/* 4-section clockwise rotating shadow halo (starts right -> bottom -> left -> top) */}
        <span
          aria-hidden="true"
          className={`tl-logo-quad-shadow pointer-events-none absolute -inset-2 rounded-full ${
            isRunning ? "tl-logo-quad-shadow-active" : ""
          }`}
        />

        {/* Breathing logo mark + milestone transition (no initial={false} bug!) */}
        <motion.span
          animate={activeAnim ? ICON_VARIANTS[activeAnim.idx] : { scale: 1, rotate: 0, y: 0 }}
          key={activeAnim ? `icon-anim-${activeAnim.seq}` : "icon-idle"}
          transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
          className={`tl-logo-breathe relative z-10 inline-flex items-center justify-center ${
            isRunning ? "tl-logo-breathe-active" : ""
          }`}
        >
          <svg
            width={size}
            height={size}
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="32" height="32" rx="9" fill="var(--tl-accent)" />
            <circle
              cx="16"
              cy="16"
              r="8.5"
              stroke="var(--tl-accent-fg)"
              strokeWidth="2.1"
              strokeOpacity="0.94"
            />
            <path
              d="M16 11.2V16L19.4 18.2"
              stroke="var(--tl-accent-fg)"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="21.8" cy="10.2" r="1.4" fill="var(--tl-accent-fg)" fillOpacity="0.75" />
          </svg>
        </motion.span>

        {/* Falling sweat droplets when session reaches 40+ minutes */}
        {isSweating && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 inset-x-0 z-20 h-5"
          >
            <span className="tl-droplet tl-droplet-delay-1 absolute left-[22%] top-0 h-2 w-1.5 rounded-full" />
            <span className="tl-droplet tl-droplet-delay-2 absolute right-[20%] top-0.5 h-2.5 w-1.5 rounded-full" />
            <span className="tl-droplet tl-droplet-delay-3 absolute left-[52%] top-0 h-1.5 w-1.5 rounded-full" />
          </span>
        )}
      </span>

      <motion.span
        key={activeAnim ? `text-anim-${activeAnim.seq}` : "text-idle"}
        animate={activeAnim ? TEXT_VARIANTS[activeAnim.idx] : { x: 0, y: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
        className="text-[17px] font-semibold tracking-tight text-text"
      >
        TimeLens
      </motion.span>
    </span>
  );
}
