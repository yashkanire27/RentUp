/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#FAF9F6',
        surface: '#FFFFFF',
        ink: { DEFAULT: '#17191C', muted: '#5C626D', subtle: '#8A909A' },
        line: { DEFAULT: '#E7E5DF', strong: '#D5D1C8' },
        brand: { DEFAULT: '#0F5C4D', hover: '#0B463B', soft: '#E8F3F0', border: '#B8DAD1' },
        accent: { DEFAULT: '#D96236', hover: '#B94E27', soft: '#FDF0EB', border: '#F2CBB9' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(23,25,28,0.04), 0 4px 16px rgba(23,25,28,0.04)',
        'card-hover': '0 2px 6px rgba(23,25,28,0.06), 0 12px 28px rgba(23,25,28,0.08)',
        soft: '0 8px 30px rgba(15,92,77,0.08)',
      },
    },
  },
  plugins: [],
};
