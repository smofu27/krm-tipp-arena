import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        krm: {
          50: "#f0f9f1",
          100: "#dcf0de",
          200: "#bce1c2",
          300: "#8fca9a",
          400: "#5dad6d",
          500: "#3a914d",
          600: "#2a743c",
          700: "#235d32",
          800: "#1e4a2a",
          900: "#193d24",
        },
      },
      fontSize: { xxs: "0.65rem" },
    },
  },
  plugins: [],
};
export default config;
