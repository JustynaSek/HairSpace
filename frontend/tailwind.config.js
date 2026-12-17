/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        canvas: '#F6F7F9',
        ink: '#111827',
        muted: '#6B7280',
        stoneBorder: '#E5E7EB',
        roseAccent: {
          50: '#FFF1F3',
          100: '#FFE4E8',
          200: '#FECDD6',
          500: '#D94662',
          600: '#BE3455',
          700: '#9F2644',
        },
      },
      boxShadow: {
        soft: '0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.03)',
        card: '0 4px 16px -4px rgba(15, 23, 42, 0.08)',
        drag: '0 14px 32px -6px rgba(15, 23, 42, 0.22)',
        sheet: '0 -8px 32px rgba(15, 23, 42, 0.14)',
      },
    },
  },
  plugins: [],
};
