/** Tam Vakti — www/ CSS'i önceden derlemek için Tailwind yapılandırması.
 *  Renkler www/css/style.css :root tasarım token'larına bağlıdır (docs/DESIGN.md). */
module.exports = {
  content: {
    relative: true,
    files: ["../www/index.html", "../www/js/*.js"],
  },
  darkMode: "class", // uygulama yalnızca koyu temayla gelir (<html class="dark">)
  theme: {
    extend: {
      colors: {
        // Merkezi Arctic koyu tema token'ları (www/css/style.css :root)
        surface: "rgb(var(--bg-base-rgb) / <alpha-value>)",
        "surface-canvas": "rgb(var(--bg-canvas-rgb) / <alpha-value>)",
        "surface-deep": "rgb(var(--bg-deep-rgb) / <alpha-value>)",
        "surface-card": "rgb(var(--bg-surface-rgb) / <alpha-value>)",
        "surface-elevated": "rgb(var(--bg-surface-elevated-rgb) / <alpha-value>)",
        "surface-toast": "rgb(var(--bg-surface-toast-rgb) / <alpha-value>)",
        accent: "rgb(var(--accent-rgb) / <alpha-value>)",
        "accent-strong": "rgb(var(--accent-strong-rgb) / <alpha-value>)",
        "accent-pressed": "rgb(var(--accent-pressed-rgb) / <alpha-value>)",
        // Geriye dönük uyumlu yüzey / vurgu eşlemeleri
        "surface-container-lowest": "rgb(var(--bg-deep-rgb) / <alpha-value>)",
        "surface-container-low": "rgb(var(--bg-surface-rgb) / <alpha-value>)",
        "surface-container": "#131e36",
        "surface-container-high": "#1a2745",
        "surface-container-highest": "#233256",
        "surface-bright": "#2b3d67",
        "surface-dim": "rgb(var(--bg-base-rgb) / <alpha-value>)",
        "on-surface": "#f8fafc",
        "on-surface-variant": "#cbd5e1",
        primary: "rgb(var(--accent-rgb) / <alpha-value>)",
        "primary-container": "rgb(var(--accent-pressed-rgb) / <alpha-value>)",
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
      fontSize: {
        xs: ["calc(0.75rem * var(--font-scale, 1))", { lineHeight: "1.35" }],
        sm: ["calc(0.875rem * var(--font-scale, 1))", { lineHeight: "1.42" }],
        base: ["calc(1rem * var(--font-scale, 1))", { lineHeight: "1.5" }],
        lg: ["calc(1.125rem * var(--font-scale, 1))", { lineHeight: "1.45" }],
        xl: ["calc(1.25rem * var(--font-scale, 1))", { lineHeight: "1.4" }],
        "2xl": ["calc(1.5rem * var(--font-scale, 1))", { lineHeight: "1.3" }],
        "3xl": ["calc(1.875rem * var(--font-scale, 1))", { lineHeight: "1.2" }],
        "4xl": ["calc(2.25rem * var(--font-scale, 1))", { lineHeight: "1.15" }],
      },
    },
  },
  safelist: [],
};
