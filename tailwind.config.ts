import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Core surfaces
        ink: {
          DEFAULT: "#0B0E1A", // deep navy — dark sections, hero
          900: "#070911",
          800: "#0B0E1A",
          700: "#121628",
          600: "#1B2036",
        },
        // Primary purple system
        // Brand purple from the DOMNINE mark. One solid accent, never a gradient.
        violet: {
          50: "#F3F1FE",
          100: "#E6E2FC",
          200: "#CFC8F8",
          300: "#ADA2F2",
          400: "#8B7DEB",
          500: "#6352DE", // primary action (white text 5.6:1)
          600: "#5141C4", // hover, links on white
          700: "#40339C",
          800: "#30276F",
        },
        // Live / vote accent
        pulse: {
          DEFAULT: "#22D3A5",
          soft: "#D6FBF0",
        },
        // Neutral ramp tinted very slightly toward the navy in the logo.
        slate: {
          50: "#F6F7F9",
          100: "#ECEEF2",
          200: "#DFE2E8",
          300: "#C5CAD4",
          400: "#8D94A3",
          500: "#646B7A",
          600: "#4B5261",
          700: "#363C4A",
          800: "#232834",
          900: "#151922",
        },
      },
      fontFamily: {
        display: ["var(--font-geist)", "system-ui", "sans-serif"],
        body: ["var(--font-geist)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(11, 14, 26, 0.05), 0 1px 1px rgba(11, 14, 26, 0.03)",
        float: "0 12px 32px -8px rgba(11, 14, 26, 0.14), 0 2px 6px rgba(11, 14, 26, 0.05)",
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      borderRadius: {
        xl2: "1.25rem",
      },
      keyframes: {
        "progress": {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(250%)" },
        },
        "pulse-dot": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.35" },
        },
      },
      animation: {
        progress: "progress 1.1s cubic-bezier(0.22, 1, 0.36, 1) infinite",
        "pulse-dot": "pulse-dot 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
