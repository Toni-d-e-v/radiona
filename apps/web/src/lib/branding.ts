import type { CSSProperties } from 'react';

/**
 * White-label accent. `organizations.primary_color` is agency-supplied, so it is
 * strictly validated as a hex literal before it ever reaches a `style`
 * attribute — never interpolate raw user input into CSS.
 *
 * Tokens are stored as HSL channels (`h s% l%`) so Tailwind's `<alpha-value>`
 * keeps working, so we convert rather than assigning the hex directly.
 */
const HEX = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i;

export function hexToHslChannels(hex: string): string | null {
  const match = HEX.exec(hex.trim());
  if (!match?.[1]) return null;

  let raw = match[1];
  if (raw.length === 3) {
    raw = raw
      .split('')
      .map((c) => c + c)
      .join('');
  }

  const r = Number.parseInt(raw.slice(0, 2), 16) / 255;
  const g = Number.parseInt(raw.slice(2, 4), 16) / 255;
  const b = Number.parseInt(raw.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;

  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/**
 * Inline style that re-points the accent tokens at the agency's brand color.
 * Returns undefined when unset or invalid, so the default accent is used.
 */
export function brandAccentStyle(
  primaryColor: string | null | undefined,
): CSSProperties | undefined {
  if (!primaryColor) return undefined;
  const channels = hexToHslChannels(primaryColor);
  if (!channels) return undefined;

  // Readable foreground: dark brand → light text, light brand → dark text.
  const lightness = Number.parseInt(channels.split(' ')[2]?.replace('%', '') ?? '50', 10);
  const foreground = lightness > 62 ? '240 6% 10%' : '0 0% 100%';

  return {
    '--accent': channels,
    '--accent-fg': foreground,
    '--ring': channels,
    '--brand-hue': channels.split(' ')[0],
    '--brand-sat': channels.split(' ')[1],
  } as CSSProperties;
}
