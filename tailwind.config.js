/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        dark: {
          900: '#0a0f1a',
          800: '#111827',
          700: '#1e293b',
        },
        accent: {
          cyan: '#00d4ff',
          orange: '#ff8c42',
        }
      },
    },
  },
  plugins: [],
}