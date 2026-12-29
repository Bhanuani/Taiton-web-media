/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Roboto"', 'system-ui', 'sans-serif'],
        sans: ['"Roboto"', 'system-ui', 'sans-serif'],
        mono: ['"Roboto"', 'system-ui', 'sans-serif'],
      },
      colors: {
        brandBlack: '#1D1D1F',
        brandBlue: '#0066CC',
        brandOrange: '#0071E3',
        brandPrimary: '#0066CC',
        brandBlueAccent: '#0071E3',
        surfacePrimary: '#F5F5F7',
        surfaceSecondary: '#FAFAFC',
        surfaceBlue: '#0066CC',
        surfaceLight: '#FFFFFF',
        mainBg: '#FFFFFF',
        mainText: '#1D1D1F',
        mutedSlate: '#707070',
        steelGrey: '#86868B',
        hairlineSilver: '#D6D6D6',
        controlGrey: '#E6E6E8',
        darkText: '#1D1D1F',
      },
    },
  },
  plugins: [],
};
