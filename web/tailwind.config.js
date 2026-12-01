/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Warm "ink on old paper" darks, and paper-white text.
        ink: { 950: "#0f0b0a", 900: "#16110f", 850: "#1c1513", 800: "#241b18", 700: "#3a2c27", 500: "#8c7b72", 300: "#c4b4aa", 100: "#f5ede5" },
        // Sealing wax: deep red -> wax orange -> amber. `seal` is the accent.
        wax: { deep: "#8f1d14", red: "#c2321f", DEFAULT: "#e2532a", amber: "#f5a524" },
        seal: { DEFAULT: "#f08a3c", dim: "#3a1d12", soft: "#fcd9a8" },
      },
      fontFamily: {
        display: ['"Instrument Serif"', "ui-serif", "Georgia", "serif"],
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      backgroundImage: {
        wax: "linear-gradient(135deg, #e2532a 0%, #f08a3c 55%, #f5a524 100%)",
        "wax-deep": "linear-gradient(135deg, #8f1d14 0%, #c2321f 45%, #e2532a 100%)",
      },
      boxShadow: {
        wax: "0 0 0 1px rgba(240,138,60,.25), 0 10px 30px -10px rgba(226,83,42,.45)",
        card: "inset 0 1px 0 rgba(255,240,225,.04), 0 20px 40px -24px rgba(0,0,0,.6)",
      },
    },
  },
  plugins: [],
};
