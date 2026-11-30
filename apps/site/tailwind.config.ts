import type { Config } from 'tailwindcss';

/**
 * The landing page's tokens. Plaster and graphite for the page; the product's
 * own indigo for actions; amber and teal only ever mark a collaborator.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        plaster: { DEFAULT: '#EDEFEA', deep: '#E2E5DE' },
        paper: '#F8F9F6',
        graphite: { DEFAULT: '#1C1F25', soft: '#4A4F58', faint: '#7A808A' },
        rule: { DEFAULT: '#C9CEC6', soft: '#DADDD5' },
        indigo: { DEFAULT: '#4F46E5', deep: '#3A32C4', wash: '#E4E3FB' },
        ana: { DEFAULT: '#E0A100', wash: '#FBEFC8' },
        marko: { DEFAULT: '#0F8F87', wash: '#D3EFEC' },
        client: { DEFAULT: '#C2410C', wash: '#FBE3D6' },
        night: '#15171C',
      },
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      maxWidth: { page: '76rem' },
      keyframes: {
        blink: { '0%, 49%': { opacity: '1' }, '50%, 100%': { opacity: '0' } },
        rise: {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'none' },
        },
        fade: { from: { opacity: '0' }, to: { opacity: '1' } },
      },
      animation: {
        blink: 'blink 1s steps(1) infinite',
        rise: 'rise 380ms cubic-bezier(.2,.7,.2,1) both',
        fade: 'fade 300ms ease both',
      },
    },
  },
  plugins: [],
};

export default config;
