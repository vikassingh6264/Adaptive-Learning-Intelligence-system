/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        /* Primary — vibrant teal/cyan */
        primary: {
          50: '#effcfc',
          100: '#d6f7f7',
          200: '#b2eeef',
          300: '#7de0e3',
          400: '#40c9cf',
          500: '#25adb5',
          600: '#218b98',
          700: '#22717c',
          800: '#245c66',
          900: '#224d56',
          950: '#11323a',
        },
        /* Accent — warm amber/gold for achievements */
        accent: {
          50: '#fffbeb',
          100: '#fef3c7',
          200: '#fde68a',
          300: '#fcd34d',
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
          700: '#b45309',
          800: '#92400e',
          900: '#78350f',
          950: '#451a03',
        },
        /* Surface / background tones */
        surface: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        },
        /* Status colors — WCAG AA compliant */
        status: {
          mastered: '#059669',    /* emerald-600 */
          'mastered-bg': '#d1fae5',
          progress: '#2563eb',    /* blue-600 */
          'progress-bg': '#dbeafe',
          decayed: '#d97706',     /* amber-600 */
          'decayed-bg': '#fef3c7',
          locked: '#6b7280',      /* gray-500 */
          'locked-bg': '#f3f4f6',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        'building-unlock': 'buildingUnlock 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)',
        'building-master': 'buildingMaster 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)',
        'building-decay': 'buildingDecay 1s ease-in-out',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
        'float': 'float 3s ease-in-out infinite',
        'slide-up': 'slideUp 0.4s ease-out',
        'fade-in': 'fadeIn 0.3s ease-out',
      },
      keyframes: {
        buildingUnlock: {
          '0%': { transform: 'scale(0.8) translateY(10px)', opacity: '0' },
          '100%': { transform: 'scale(1) translateY(0)', opacity: '1' },
        },
        buildingMaster: {
          '0%': { transform: 'scale(1)', filter: 'brightness(1)' },
          '50%': { transform: 'scale(1.1)', filter: 'brightness(1.3)' },
          '100%': { transform: 'scale(1)', filter: 'brightness(1)' },
        },
        buildingDecay: {
          '0%': { filter: 'saturate(1) brightness(1)' },
          '100%': { filter: 'saturate(0.5) brightness(0.8)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        slideUp: {
          '0%': { transform: 'translateY(16px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};
