import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17251F",
        moss: "#56403A",
        sage: "#EEE0CC",
        cream: "#F3F0E7",
        coral: "#D76A4A",
        sand: "#E6D9C7",
        dark_b: "#4E220F",
        green: "#008000",
      },
      fontFamily: {
        display: ["var(--font-cabinet)", "Arial", "sans-serif"],
        sans: ["var(--font-cabinet)", "Arial", "sans-serif"],
      },
      boxShadow: {
        soft: "0 20px 55px rgba(23, 37, 31, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
