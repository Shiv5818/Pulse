/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#F0F3F6',
        charcoal: '#3A3A3A',
        'charcoal-light': '#6B7280',
        'charcoal-xlight': '#9CA3AF',
        border: '#E5E8ED',
        'border-light': '#F1F3F6',
        orange: '#F97316',
        'orange-light': '#FFF0E6',
        magenta: '#C026D3',
        'magenta-light': '#FAE8FF',
        green: '#16A34A',
        'green-light': '#DCFCE7',
        yellow: '#D97706',
        'yellow-light': '#FEF3C7',
        blue: '#2563EB',
        'blue-light': '#EFF6FF',
      },
      fontFamily: {
        sans: ['DM Sans', 'sans-serif'],
        display: ['Playfair Display', 'serif'],
      },
    },
  },
  plugins: [],
}
