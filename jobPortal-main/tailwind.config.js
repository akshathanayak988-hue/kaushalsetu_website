/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Palm green (Moodbidri paddy and palms)
        primary: {
          50: '#eef6f2', 100: '#d9eae1', 200: '#b4d5c4', 300: '#86b9a0', 400: '#559878',
          500: '#367a5b', 600: '#25614a', 700: '#1c4c3a', 800: '#143a2d', 900: '#0e2a21', 950: '#081b15',
        },
        // Laterite-stone neutrals (slightly cool, not cream)
        gray: {
          50: '#f7f5f3', 100: '#efebe7', 200: '#e1dbd4', 300: '#cdc5bb', 400: '#9d948a',
          500: '#716a61', 600: '#554f48', 700: '#3d3934', 800: '#292622', 900: '#1b1916', 950: '#11100e',
        },
        // Laterite red (the local stone)
        accent: {
          50: '#fdf3ee', 100: '#fbe3d6', 200: '#f6c4aa', 300: '#ee9c77', 400: '#e27549',
          500: '#cf5a2f', 600: '#b04624', 700: '#8f391f', 800: '#742f1d', 900: '#5e291b',
        },
        success: {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          900: '#064e3b',
        },
        warning: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316',
          600: '#ea580c',
          700: '#c2410c',
          800: '#9a3412',
          900: '#7c2d12',
        },
        error: {
          50: '#fef2f2',
          100: '#fee2e2',
          200: '#fecaca',
          300: '#fca5a5',
          400: '#f87171',
          500: '#ef4444',
          600: '#dc2626',
          700: '#b91c1c',
          800: '#991b1b',
          900: '#7f1d1d',
        },
      },
      fontFamily: {
        sans: ['"Anek Latin Variable"', '"Anek Devanagari Variable"', '"Anek Kannada Variable"', 'system-ui', 'sans-serif'],
        display: ['"Anek Latin Variable"', '"Anek Devanagari Variable"', '"Anek Kannada Variable"', 'system-ui', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        marquee: 'marquee 40s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        slideDown: {
          '0%': { transform: 'translateY(-20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};
