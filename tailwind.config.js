/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /* ---- TDS Global brand, warmed up with an 80s retro palette ---- */
        navy: {
          DEFAULT: '#0E2A5C', // logo navy
          50: '#EEF3FB',
          100: '#D6E2F4',
          200: '#AEC4E7',
          500: '#1C4089',
          700: '#0E2A5C',
          900: '#071634', // deep night navy
        },
        gold: {
          DEFAULT: '#FFC20E', // logo gold
          50: '#FFFBEB',
          100: '#FFF3C4',
          300: '#FFD64A',
          500: '#FFC20E',
          600: '#E8A900',
          700: '#B87F00',
        },
        teal: {
          DEFAULT: '#0F8A8D', // 80s teal accent
          50: '#E7F6F6',
          600: '#0B6E70',
        },
        coral: {
          DEFAULT: '#E8552F', // 80s sunset coral (destructive / remove)
          50: '#FDEDE8',
          600: '#C33F1D',
        },
        cream: {
          DEFAULT: '#FFF8EC', // warm page background
          200: '#FDEFD8',
        },
      },
      fontFamily: {
        sans: ['"Nunito"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['"Baloo 2"', '"Nunito"', 'system-ui', 'sans-serif'],
        tamil: ['"Noto Sans Tamil"', '"Nunito"', 'sans-serif'],
      },
      fontSize: {
        base: ['1.25rem', { lineHeight: '1.75rem' }], // 20px floor for body text
        lg: ['1.5rem', { lineHeight: '2rem' }],
        xl: ['1.75rem', { lineHeight: '2.25rem' }],
        '2xl': ['2rem', { lineHeight: '2.5rem' }],
        '3xl': ['2.5rem', { lineHeight: '3rem' }],
        '4xl': ['3rem', { lineHeight: '3.25rem' }],
      },
      borderRadius: {
        xl: '1rem',
        '2xl': '1.5rem',
        '3xl': '2rem',
      },
      boxShadow: {
        card: '0 10px 30px -12px rgba(14, 42, 92, 0.25)',
        lift: '0 14px 0 -4px #B87F00',
        'lift-navy': '0 14px 0 -4px #071634',
      },
    },
  },
  plugins: [],
}
