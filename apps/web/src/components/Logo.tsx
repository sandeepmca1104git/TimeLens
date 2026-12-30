export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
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
          strokeOpacity="0.92"
        />
        <path
          d="M16 11.2V16L19.4 18.2"
          stroke="var(--tl-accent-fg)"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="21.8" cy="10.2" r="1.4" fill="var(--tl-accent-fg)" fillOpacity="0.7" />
      </svg>
      <span className="text-[17px] font-semibold tracking-tight text-text">TimeLens</span>
    </span>
  );
}
