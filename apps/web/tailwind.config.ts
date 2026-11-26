import type { Config } from 'tailwindcss';

/**
 * Design-token layer. Every color is a CSS custom property declared in
 * `globals.css` (HSL channels) so components use semantic names
 * (`bg-surface`, `text-ink-muted`, `border-line`) and never hardcode a value.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx,mdx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        canvas: 'hsl(var(--canvas) / <alpha-value>)',
        surface: {
          DEFAULT: 'hsl(var(--surface) / <alpha-value>)',
          sunken: 'hsl(var(--surface-sunken) / <alpha-value>)',
          raised: 'hsl(var(--surface-raised) / <alpha-value>)',
        },
        line: {
          DEFAULT: 'hsl(var(--line) / <alpha-value>)',
          strong: 'hsl(var(--line-strong) / <alpha-value>)',
        },
        ink: {
          DEFAULT: 'hsl(var(--ink) / <alpha-value>)',
          muted: 'hsl(var(--ink-muted) / <alpha-value>)',
          subtle: 'hsl(var(--ink-subtle) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent) / <alpha-value>)',
          fg: 'hsl(var(--accent-fg) / <alpha-value>)',
          weak: 'hsl(var(--accent-weak) / <alpha-value>)',
          ink: 'hsl(var(--accent-ink) / <alpha-value>)',
        },
        ok: 'hsl(var(--ok) / <alpha-value>)',
        warn: 'hsl(var(--warn) / <alpha-value>)',
        danger: 'hsl(var(--danger) / <alpha-value>)',
        info: 'hsl(var(--info) / <alpha-value>)',
        vis: {
          private: 'hsl(var(--vis-private) / <alpha-value>)',
          internal: 'hsl(var(--vis-internal) / <alpha-value>)',
          client: 'hsl(var(--vis-client) / <alpha-value>)',
          public: 'hsl(var(--vis-public) / <alpha-value>)',
        },
        // Behind modals. Never the ink token: that is near-white in dark mode.
        scrim: 'hsl(var(--scrim) / <alpha-value>)',
        ring: 'hsl(var(--ring) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        // One UI face. `display` maps to the same Inter stack so the 19 existing
        // `font-display` call sites collapse to a single typeface without edits.
        display: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      // Tokenized type scale — replaces scattered `text-[0.8125rem]` brackets.
      // Each step bakes in its line-height / weight / tracking (brief's table).
      fontSize: {
        title: ['2.5rem', { lineHeight: '1.15', letterSpacing: '-0.02em', fontWeight: '700' }],
        h2: ['1.375rem', { lineHeight: '1.3', letterSpacing: '-0.01em', fontWeight: '600' }],
        h3: ['1rem', { lineHeight: '1.4', fontWeight: '600' }],
        body: ['0.9375rem', { lineHeight: '1.6' }],
        ui: ['0.875rem', { lineHeight: '1.45' }],
        meta: ['0.8125rem', { lineHeight: '1.45' }],
        label: ['0.75rem', { lineHeight: '1.4', fontWeight: '500' }],
      },
      borderRadius: {
        lg: 'calc(var(--radius) + 2px)',
        DEFAULT: 'var(--radius)',
        md: 'var(--radius)',
        sm: 'calc(var(--radius) - 2px)',
      },
      spacing: {
        row: 'var(--ui-row)',
        gutter: 'var(--page-pad)',
      },
      boxShadow: {
        // Overlays only — surfaces use layering, not shadow.
        pop: '0 1px 2px hsl(var(--ink) / 0.04), 0 8px 24px -6px hsl(var(--ink) / 0.14)',
      },
      keyframes: {
        // `scale` and `translate`, never `transform`: modals are centered with a
        // transform, and animating that property replaced the centering for the
        // length of the animation, so they flew in from the bottom right.
        'pop-in': {
          from: { opacity: '0', scale: '0.97', translate: '0 -2px' },
          to: { opacity: '1', scale: '1', translate: '0 0' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
      },
      animation: {
        'pop-in': 'pop-in 150ms cubic-bezier(0.16, 1, 0.3, 1)',
        'fade-in': 'fade-in 120ms ease-out',
      },
      transitionDuration: {
        DEFAULT: '120ms',
      },
    },
  },
  plugins: [],
};

export default config;
