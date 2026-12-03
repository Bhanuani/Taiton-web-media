/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Syne"', '"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        archBlue: '#174C78',
        archNavy: '#102F4A',
        skyAccent: '#55A9E8',
        softWhite: '#FFFFFF',
        warmOffWhite: '#F5F7F8',
        champagne: '#D6C1A0',
        warmBeige: '#D8C6AD',
        naturalGrey: '#A8AFB5',
        charcoal: '#292D32',
        brushedAlu: '#B8BEC4',
      },
    },
  },
  plugins: [],
};
