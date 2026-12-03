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
        charcoalBg: '#15191E',
        graphiteBg: '#222A32',
        champagneGold: '#C6A46A',
        steelSilver: '#AEB8C2',
        warmWhite: '#F4F1EB',
        mutedSteel: '#AEB6BF',
        archHighlight: '#347EAE',
      },
    },
  },
  plugins: [],
};
