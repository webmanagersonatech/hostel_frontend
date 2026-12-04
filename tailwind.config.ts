import type { Config } from "tailwindcss";

const config: Config = {
  // Enable dark mode using class strategy
  darkMode: "class",

  // Paths to all template files
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./pages/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],

  theme: {
    extend: {
      // Custom fonts
      fontFamily: {
        sans: [
          "Inter",
          "Roboto",
          "Segoe UI",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },

      // Custom box shadows
      boxShadow: {
        soft: "0 2px 10px rgba(0,0,0,0.06)",
      },

      colors: {
        primary: "#4f46e5",
        secondary: "#ec4899",
      },

      spacing: {
        128: "32rem",
      },
    },
  },

  plugins: [],
};

export default config;
