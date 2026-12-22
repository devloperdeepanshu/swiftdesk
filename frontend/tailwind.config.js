/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}', './public/index.html'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#020612',
          900: '#050C1B',
          850: '#081226',
          800: '#0B162C',
          700: '#10203E',
          600: '#172C52',
        },
        brand: {
          blue: '#1677FF',
          electric: '#1D8AFF',
          bright: '#2B95FF',
          cyan: '#38BDF8',
          glow: '#00C2FF',
          deep: '#0A4FC4',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 28px rgba(22, 119, 255, 0.25)',
        'glow-sm': '0 0 16px rgba(22, 119, 255, 0.2)',
        card: '0 10px 30px rgba(0, 0, 0, 0.35)',
      },
      borderColor: {
        subtle: 'rgba(56, 139, 255, 0.16)',
      },
    },
  },
  plugins: [],
};
