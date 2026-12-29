/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./src/**/*.{html,js,svelte,ts}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef2f9',
          100: '#d5e0f0',
          200: '#aec3e2',
          300: '#7ea0d0',
          400: '#4e79ba',
          500: '#2d5799',
          600: '#1d4078',
          700: '#152f59',
          800: '#0f2344',
          900: '#0a1830',
          950: '#060f20'
        },
        medical: {
          50: '#edf7ff',
          100: '#d6ecff',
          200: '#b5deff',
          300: '#83cbff',
          400: '#48aeff',
          500: '#1e88e5',
          600: '#0b6bcb',
          700: '#0a55a5',
          800: '#0e4786',
          900: '#113c6f'
        },
        tealaccent: {
          50: '#ecfdfb',
          100: '#d0f9f4',
          200: '#a6f2e9',
          300: '#6ce5d8',
          400: '#2fd0c2',
          500: '#0d9488',
          600: '#0b7870',
          700: '#0d605b',
          800: '#104c49',
          900: '#123f3d'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(10, 24, 48, 0.08), 0 1px 2px -1px rgba(10, 24, 48, 0.06)',
        elevated: '0 10px 25px -5px rgba(10, 24, 48, 0.12), 0 8px 10px -6px rgba(10, 24, 48, 0.08)'
      }
    }
  },
  plugins: []
};
