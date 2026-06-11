import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
    "./types/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: "#05060d",
        panel: "rgba(11, 15, 30, 0.74)",
        neon: {
          cyan: "#37f4ff",
          pink: "#ff4ecd",
          lime: "#a3ff12",
          gold: "#ffd166"
        }
      },
      boxShadow: {
        soft: "0 22px 70px rgba(0, 0, 0, 0.3)"
      }
    }
  },
  plugins: []
};

export default config;
