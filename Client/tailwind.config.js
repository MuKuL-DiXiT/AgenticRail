/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        grotesk: ['"Space Grotesk"', 'sans-serif'],
        sans: ['"Montserrat"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Menlo', 'monospace'],
      },
      colors: {
        trade: {
          bg: '#141413',
          surface: '#1F1E1D',
          border: '#292826',
          hairline: 'rgba(250, 249, 245, 0.08)',
          terracotta: '#D97757',
          deep: '#C15F3C',
          cream: '#FAF9F5',
          muted: '#8A8780',
        },
        claude: {
          bg: '#FAF8F5',
          panel: '#F3EFE7',
          surface: '#FAF7F2',
          card: '#FFFFFF',
          border: '#E5E0D8',
          'border-strong': '#D3CDC2',
          ink: '#1F1E1D',
          'ink-secondary': '#57534E',
          'ink-muted': '#78716C',
          terracotta: '#DA7756',
          'terracotta-hover': '#C86543',
          'terracotta-subtle': '#FDF2EE',
          'terracotta-border': '#F3C4B3',
        },
      },
      boxShadow: {
        'subtle': '0 1px 2px 0 rgba(31, 30, 29, 0.05)',
      },
    },
  },
  plugins: [],
};
