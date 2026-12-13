/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Manrope"', '"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        brandPrimary: '#14367D',
        brandSky: '#87CEEB',
        mainBg: '#FFFFFF',
        iceBg: '#EAF6FF',
        lightBorder: '#D5E8F5',
        mainText: '#172B3A',
        mutedSlate: '#476277',
      },
    },
  },
  plugins: [],
};
