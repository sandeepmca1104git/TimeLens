/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      colors: {
        bg: "var(--tl-bg)",
        surface: "var(--tl-surface)",
        "surface-elevated": "var(--tl-surface-elevated)",
        "surface-muted": "var(--tl-surface-muted)",
        border: "var(--tl-border)",
        text: "var(--tl-text)",
        "text-muted": "var(--tl-text-muted)",
        accent: "var(--tl-accent)",
        "accent-hover": "var(--tl-accent-hover)",
        "accent-soft": "var(--tl-accent-soft)",
        "accent-fg": "var(--tl-accent-fg)",
        danger: "var(--tl-danger)",
        "danger-soft": "var(--tl-danger-soft)",
        success: "var(--tl-success)",
        "success-soft": "var(--tl-success-soft)",
        warning: "var(--tl-warning)",
      },
      boxShadow: {
        glass: "var(--tl-shadow-glass)",
        card: "var(--tl-shadow-card)",
      },
    },
  },
  plugins: [],
};
