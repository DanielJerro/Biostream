import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        clinical: {
          slate: "#F8FAFC",
          white: "#FFFFFF",
          charcoal: "#1E293B",
          blue: "#0284C7",
          teal: "#0D9488",
          amber: "#D97706",
          crimson: "#DC2626",
        },
        bio: {
          cyan: "#0284C7",
          teal: "#0D9488",
          emerald: "#0D9488",
          amber: "#D97706",
          rose: "#DC2626",
          indigo: "#0284C7",
        },
      },
      fontFamily: {
        sans: ["Open Sans", "system-ui", "-apple-system", "sans-serif"],
        serif: ["Georgia", "Cambria", "Times New Roman", "Times", "serif"],
        mono: ["JetBrains Mono", "Consolas", "monospace"],
      },
      keyframes: {
        marquee: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" },
        },
      },
      animation: {
        marquee: "marquee 30s linear infinite",
      },
    },
  },
  plugins: [],
};
export default config;
