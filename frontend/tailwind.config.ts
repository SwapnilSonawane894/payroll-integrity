import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        heading: ["Georgia", "serif"],
        sans: ["var(--font-app-sans)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
