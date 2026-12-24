/** Tam Vakti — www/ CSS'i önceden derlemek için Tailwind yapılandırması.
 *  Değerler index.html'deki eski çalışma zamanı config'inden birebir taşındı. */
module.exports = {
  content: {
    relative: true,
    files: ["../www/index.html", "../www/js/*.js"],
  },
  darkMode: "class", // uygulama yalnızca koyu temayla gelir (<html class="dark">)
  theme: {
    extend: {
      colors: {
        surface: "#090e1a",
        "surface-container-lowest": "#060a14",
        "surface-container-low": "#0d1527",
        "surface-container": "#131e36",
        "surface-container-high": "#1a2745",
        "surface-container-highest": "#233256",
        "surface-bright": "#2b3d67",
        "surface-dim": "#090e1a",
        "on-surface": "#f8fafc",
        "on-surface-variant": "#cbd5e1",
        primary: "#38bdf8",
        "primary-container": "#0284c7",
        "on-primary": "#031a29",
        "on-primary-container": "#082f49",
        secondary: "#fb923c",
        "secondary-container": "#ea580c",
        "on-secondary": "#431407",
        tertiary: "#818cf8",
        "tertiary-container": "#4f46e5",
        outline: "#94a3b8",
        "outline-variant": "#334155",
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
        arabic: ['"Amiri"', "serif"],
      },
    },
  },
  safelist: [],
};
