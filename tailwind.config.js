/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        // Helles, ruhiges Theme (warmes Weiß, klarer Clay-Akzent)
        bg: {
          base: '#F5F4F0', // Seitenhintergrund
          primary: '#FFFFFF', // Karten
          secondary: '#F1EFEA', // Hover / Pills / dezente Flächen
          elevated: '#FFFFFF', // Menüs, Dialoge
          input: '#FFFFFF', // Eingabefelder
        },
        ink: {
          primary: '#1D1B18',
          secondary: '#57524B',
          tertiary: '#8A847B',
        },
        accent: {
          DEFAULT: '#C2583A', // Clay/Terrakotta
          light: '#A9472B', // Akzent als Text (kontrastreich auf Weiß)
          bg: '#FBEDE7', // heller Tint für Info-Pills/Hervorhebung
        },
        success: { DEFAULT: '#23885B', bg: '#E5F4EC', text: '#1C6B47' },
        warn: { DEFAULT: '#B7771A', bg: '#FDF2DF', text: '#85560C' },
        danger: { DEFAULT: '#CC3F37', bg: '#FCE8E6', text: '#A3302A' },
        border: { tertiary: '#E6E2DA', strong: '#D2CCC1' },
        // Bereichsfarben: nur für Orientierung (Symbol, Streifen, aktive Navigation), nie für Status
        area: {
          heute: '#C2583A',
          kader: '#4A6A8C',
          training: '#5B7F5E',
          spieltag: '#5B5BA6',
          leistung: '#84577A',
          scouting: '#8A6A3E',
          verwaltung: '#8A847B',
        },
      },
      borderRadius: {
        lg: '0.625rem',
        xl: '0.875rem',
        '2xl': '1rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(29,27,24,0.04), 0 2px 8px -2px rgba(29,27,24,0.06)',
        pop: '0 16px 40px -10px rgba(29,27,24,0.22)',
      },
    },
  },
  plugins: [],
}
