/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        // Farben kommen aus CSS-Variablen (globals.css): hell = :root, dunkel = [data-theme="dark"]
        bg: { base: 'rgb(var(--c-bg-base) / <alpha-value>)', primary: 'rgb(var(--c-bg-primary) / <alpha-value>)', secondary: 'rgb(var(--c-bg-secondary) / <alpha-value>)', elevated: 'rgb(var(--c-bg-elevated) / <alpha-value>)', input: 'rgb(var(--c-bg-input) / <alpha-value>)' },
        ink: { primary: 'rgb(var(--c-ink-primary) / <alpha-value>)', secondary: 'rgb(var(--c-ink-secondary) / <alpha-value>)', tertiary: 'rgb(var(--c-ink-tertiary) / <alpha-value>)' },
        accent: { DEFAULT: 'rgb(var(--c-accent) / <alpha-value>)', light: 'rgb(var(--c-accent-light) / <alpha-value>)', bg: 'rgb(var(--c-accent-bg) / <alpha-value>)', hover: 'rgb(var(--c-accent-hover) / <alpha-value>)' },
        success: { DEFAULT: 'rgb(var(--c-success) / <alpha-value>)', bg: 'rgb(var(--c-success-bg) / <alpha-value>)', text: 'rgb(var(--c-success-text) / <alpha-value>)' },
        warn: { DEFAULT: 'rgb(var(--c-warn) / <alpha-value>)', bg: 'rgb(var(--c-warn-bg) / <alpha-value>)', text: 'rgb(var(--c-warn-text) / <alpha-value>)' },
        danger: { DEFAULT: 'rgb(var(--c-danger) / <alpha-value>)', bg: 'rgb(var(--c-danger-bg) / <alpha-value>)', text: 'rgb(var(--c-danger-text) / <alpha-value>)' },
        border: { tertiary: 'rgb(var(--c-border) / <alpha-value>)', strong: 'rgb(var(--c-border-strong) / <alpha-value>)' },
        // Bereichsfarben: nur für Orientierung (Symbol, Streifen, aktive Navigation), nie für Status
        area: {
          heute: 'rgb(var(--c-area-heute) / <alpha-value>)', kader: 'rgb(var(--c-area-kader) / <alpha-value>)', training: 'rgb(var(--c-area-training) / <alpha-value>)', spieltag: 'rgb(var(--c-area-spieltag) / <alpha-value>)',
          leistung: 'rgb(var(--c-area-leistung) / <alpha-value>)', scouting: 'rgb(var(--c-area-scouting) / <alpha-value>)', trainer: 'rgb(var(--c-area-trainer) / <alpha-value>)', verwaltung: 'rgb(var(--c-area-verwaltung) / <alpha-value>)',
        },
      },
      borderRadius: {
        lg: '0.625rem',
        xl: '0.875rem',
        '2xl': '1rem',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        pop: 'var(--shadow-pop)',
      },
    },
  },
  plugins: [],
}
