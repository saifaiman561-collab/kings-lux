/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0A0608',
        crimsonSurface: '#14080C',
        royalGold: '#E8C15A',
        neonRed: '#E11D48',
        magentaLine: '#FF2D8A',
        electricBlue: '#2F6BFF',
        ivoryText: '#F6EFE6',
      },
      fontFamily: {
        sans: ['Cairo', 'sans-serif'],
        display: ['Cairo', 'Playfair Display', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};
