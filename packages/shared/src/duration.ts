/** Longest single entry; anything above is almost certainly a typo. */
const MAX_MINUTES = 1000 * 60;

/**
 * Typed hours as whole minutes. A bare number is hours ("1.5", "1,5"); also
 * "1:30", "1h 30m", "2h" and "90m". Null when it isn't a duration above zero.
 */
export function parseDuration(value: string): number | null {
  const text = value.trim().toLowerCase().replace(',', '.');

  let minutes: number | null = null;
  const clock = /^(\d{1,4}):([0-5]\d)$/.exec(text);
  const units = /^(?:(\d{1,4}(?:\.\d+)?)\s*h)?\s*(?:(\d{1,5})\s*m(?:in)?)?$/.exec(text);
  if (/^(\d{1,4}(\.\d*)?|\.\d+)$/.test(text)) minutes = Number(text) * 60;
  else if (clock) minutes = Number(clock[1]) * 60 + Number(clock[2]);
  else if (units && (units[1] || units[2])) {
    minutes = Number(units[1] ?? 0) * 60 + Number(units[2] ?? 0);
  }

  if (minutes === null) return null;
  const rounded = Math.round(minutes);
  return rounded >= 1 && rounded <= MAX_MINUTES ? rounded : null;
}

/** Minutes as editable hours that parse back exactly: 90 → "1.5", 100 → "1:40". */
export function durationInput(minutes: number): string {
  const hours = Number((minutes / 60).toFixed(2));
  if (Math.abs(hours * 60 - minutes) < 1e-6) return String(hours);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}
