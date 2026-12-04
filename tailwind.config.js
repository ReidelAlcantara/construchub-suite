/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Paleta oficial Control de Obra Cuba — azul constructivo + acentos cálido/frío
        primary: {
          DEFAULT: '#0ea5e9',
          50: '#f0f9ff', 100: '#e0f2fe', 200: '#bae6fd', 300: '#7dd3fc',
          400: '#38bdf8', 500: '#0ea5e9', 600: '#0284c7', 700: '#0369a1',
          800: '#075985', 900: '#0c4a6e',
        },
        accent: {
          DEFAULT: '#f59e0b',
          warm: '#f97316',
        },
        ink: {
          DEFAULT: '#0b1220',
          soft: '#152036',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(2, 6, 23, 0.45)',
        glow: '0 0 24px rgba(14, 165, 233, 0.35)',
      },
    },
  },
  plugins: [],
}
