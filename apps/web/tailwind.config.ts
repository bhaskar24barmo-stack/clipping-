import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "var(--bg-canvas)",
        rail: "var(--bg-rail)",
        panel: "var(--bg-panel)",
        raised: "var(--bg-raised)",
        lime: "var(--accent-lime)",
        ink: "var(--text-primary)",
        muted: "var(--text-muted)",
        line: "var(--border-line)",
        amber: {
          status: "#F59E0B",
        },
        danger: {
          status: "#EF4444",
        },
      },
      fontFamily: {
        display: ["var(--font-bricolage)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        control: "6px",
        panel: "12px",
        modal: "16px",
        clip: "4px",
      },
    },
  },
  plugins: [],
};

export default config;
