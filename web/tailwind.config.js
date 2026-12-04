/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', '"Segoe UI"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 30px rgba(10,25,35,0.18), 0 2px 6px rgba(10,25,35,0.10)',
        card: '0 6px 18px rgba(17,24,31,0.06)',
      },
    },
  },
  plugins: [],
};
