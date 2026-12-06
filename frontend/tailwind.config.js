/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
      colors: {
        ink: '#12211A',
        clay: '#DC2626',
        'clay-dark': '#B91C1C',
        ochre: '#D97706',
        hills: '#15803D',
        'hills-dark': '#0F5132',
        'hills-light': '#22C55E',
        sun: '#FAD201',
        lake: '#00A1DE',
        paper: '#F5F8F6',
        cream: '#FFFFFF',
        line: '#E3E9E5',
        blueinfo: '#2563EB',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(18,33,26,.05), 0 8px 24px -8px rgba(18,33,26,.12)',
        lift: '0 2px 4px rgba(18,33,26,.06), 0 18px 40px -12px rgba(18,33,26,.22)',
      },
      // `float` is deliberately not redefined here: index.css already owns
      // the .animate-float class and its keyframes (used by the homepage).
      keyframes: {
        'fade-up': { '0%': { opacity: 0, transform: 'translateY(14px)' }, '100%': { opacity: 1, transform: 'translateY(0)' } },
        'pop-in': { '0%': { opacity: 0, transform: 'scale(.92) translateY(6px)' }, '100%': { opacity: 1, transform: 'scale(1) translateY(0)' } },
        dots: { '0%,80%,100%': { opacity: 0.25 }, '40%': { opacity: 1 } },
      },
      animation: {
        'fade-up': 'fade-up .6s ease-out both',
        'pop-in': 'pop-in .22s ease-out both',
      },
    },
  },
  plugins: [],
};
