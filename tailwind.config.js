/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1A1F2E",
        paper: "#F7F9FD",
        indigo: "#1F2F8F",
        marigold: "#C98A00",
        leaf: "#1E7A48",
        chalk: "#EEF2EA",
        rule: "#CBD8EF",
        redpen: "#C8323A",
        slate: "#22302A",
      },
      fontFamily: {
        anek: ['"Anek Latin"', '"Anek Kannada"', '"Anek Devanagari"', "sans-serif"],
      },
    },
  },
  plugins: [],
};
