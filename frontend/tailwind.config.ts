import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    container: {
      center: true,
      padding: "1rem",
      screens: {
        "2xl": "1280px",
      },
    },
    extend: {
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        brand: {
          50: "#f5f2fc",
          100: "#ebe4f9",
          200: "#d9cdf6",
          300: "#ac94f4", // Portage
          400: "#8c6fd9",
          500: "#7449b8",
          600: "#643b9f", // Royal Purple - main buttons
          700: "#553089",
          800: "#452680",
          900: "#371f76", // Meteorite
          950: "#22124a",
        },
        accent: {
          50: "#f8f3fa",
          100: "#efe4f3",
          200: "#e0cbe8",
          300: "#c8a4d4", // Light Wisteria
          400: "#b48cc4",
          500: "#9a72ad",
          600: "#86629f",
          700: "#795695", // Butterfly Bush
          800: "#5e4275",
          900: "#4a345c",
          950: "#2c1f37",
        },
        canvas: "#f7f5fc",
        ink: "#371f76",
        muted: "#795695",
        line: "#e6def5",
      },
      borderRadius: {
        "4xl": "2rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(55,31,118,0.05), 0 8px 24px -12px rgba(55,31,118,0.16)",
        pop: "0 20px 50px -20px rgba(55,31,118,0.4)",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.98)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
      },
      animation: {
        "fade-in": "fade-in 150ms ease-out",
        "scale-in": "scale-in 150ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
