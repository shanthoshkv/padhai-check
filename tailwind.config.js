/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1C1408",
        paper: "#FFF3D6",
        indigo: "#24306E",
        marigold: "#E39B00",
        leaf: "#0F6B38",
        chalk: "#F4EFE4",
      },
      fontFamily: {
        anek: ['"Anek Latin"', '"Anek Kannada"', '"Anek Devanagari"', "sans-serif"],
      },
    },
  },
  plugins: [],
};
