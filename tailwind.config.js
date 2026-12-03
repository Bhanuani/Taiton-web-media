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
        skyPrimary: '#55A9E8',
        skyDeep: '#1769AA',
        skyNavy: '#123B63',
        skyLight: '#EAF6FF',
        skyWhite: '#FFFFFF',
        skyText: '#18324B',
        skyMuted: '#60758A',
        skyBorder: '#D8EAF8',
      },
    },
  },
  plugins: [],
};
