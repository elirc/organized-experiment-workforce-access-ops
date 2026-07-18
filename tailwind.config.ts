import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#14213d",
        sand: "#f7f3e9",
        ember: "#d96c06",
        moss: "#365c4a",
        cloud: "#edf2f4",
      },
      fontFamily: {
        sans: ["'IBM Plex Sans'", "system-ui", "sans-serif"],
        display: ["'Space Grotesk'", "system-ui", "sans-serif"],
      },
      boxShadow: {
        panel: "0 18px 40px rgba(20, 33, 61, 0.08)",
      },
    },
  },
  plugins: [],
};

export default config;
