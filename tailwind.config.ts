import type { Config } from "tailwindcss";
export default {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--bg) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        surface2: "rgb(var(--surface2) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        fg: "rgb(var(--fg) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        brand: { DEFAULT: "#7c3aed", 50: "#f5f0ff", 100: "#ede4ff", 300: "#b794ff", 400: "#9b6bff", 500: "#7c3aed", 600: "#6a2bd6", 700: "#5521b0", 900: "#2a0f5c" },
        cyan: { 300: "#67e8f9", 400: "#22d3ee", 500: "#06b6d4" },
        navy: { 800: "#0d1330", 900: "#080c22", 950: "#04061a" },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "monospace"],
      },
      keyframes: {
        drift: { "0%,100%": { transform: "translate(0,0)" }, "50%": { transform: "translate(30px,-20px)" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
      },
      animation: { drift: "drift 18s ease-in-out infinite", shimmer: "shimmer 1.6s infinite" },
    },
  },
  plugins: [],
} satisfies Config;
