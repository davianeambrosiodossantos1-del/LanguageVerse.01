/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Fraunces", "Georgia", "serif"],
      },
      colors: {
        brand: {
          50: "#eef7f2",
          100: "#d7ecdf",
          200: "#b0d9c3",
          300: "#7fbfa1",
          400: "#4f9f7f",
          500: "#2f8265",
          600: "#1f6852",
          700: "#1a5343",
          800: "#174237",
          900: "#13362e",
        },
        accent: {
          400: "#f2b34c",
          500: "#e89b28",
          600: "#c97f15",
        },
      },
    },
  },
  plugins: [],
};
