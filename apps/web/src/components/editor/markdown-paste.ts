/**
 * Pasted text that should become formatting rather than literal characters.
 *
 * BlockNote already parses Markdown on paste, but its detection expects `\n` line
 * endings. Text copied on Windows arrives with `\r\n`, nothing matches, and a
 * pasted ```jsx block lands as backticks and plain lines. These checks run on
 * text whose line endings are already normalized.
 */
// A fenced code block, opened and closed.
const FENCED_CODE = /(?:^|\n) {0,3}(```|~~~)[^\n`]*\n[\s\S]*?\n {0,3}\1[ \t]*(?:\n|$)/;

const SIGNS: RegExp[] = [
  FENCED_CODE,
  // A heading.
  /(?:^|\n) {0,3}#{1,6}[ \t]+\S/,
  // Two bullet or numbered list items in a row.
  /(?:^|\n) {0,5}[-*+][ \t]+\S[^\n]*\n {0,15}[-*+][ \t]+\S/,
  /(?:^|\n) {0,5}\d+[.)][ \t]+\S[^\n]*\n {0,15}\d+[.)][ \t]+\S/,
  // A table: a row followed by its separator.
  /(?:^|\n)\s*\|[^\n]+\|\s*\n\s*\|(?:\s*:?-+:?\s*\|)+/,
  // A quote block.
  /(?:^|\n) {0,3}>[ \t]?\S/,
  // A link, bold or inline code.
  /\[[^\]\n]{1,128}\]\(https?:\/\/\S+\)/,
  /\*\*(?!\s)[^*\n]+(?<!\s)\*\*/,
  /(?:^|\s)`[^`\n]+`(?:\s|$|[.,;:!?)])/,
];

/** `\r\n` and lone `\r` as `\n`. */
export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

const FENCE = /^( {0,3})(`{3,}|~{3,})(.*)$/;

/**
 * Notion copies code blocks with a ` \` hard-break marker after every line,
 * opening fence included ("```jsx \"). Left in, the language reads as "jsx \"
 * and the backslashes become code. Only blocks whose opening line carries the
 * marker are cleaned, so a real line continuation (`docker run \`) survives.
 */
export function cleanNotionCode(text: string): string {
  const out: string[] = [];
  // The open fence's marker while inside a Notion block, else null.
  let notion: string | null = null;
  let other: string | null = null;
  for (const line of text.split('\n')) {
    const match = FENCE.exec(line);
    const marker = match?.[2] ?? '';
    const rest = match?.[3] ?? '';
    const closes = (open: string): boolean =>
      marker.startsWith(open.charAt(0)) && marker.length >= open.length && !rest.trim();

    if (notion !== null) {
      if (match && closes(notion)) {
        // Notion also leaves a blank line before the closing fence.
        while (out.length > 0 && out[out.length - 1] === '') out.pop();
        notion = null;
        out.push(line);
      } else {
        out.push(line.replace(/ ?\\$/, ''));
      }
    } else if (other !== null) {
      if (match && closes(other)) other = null;
      out.push(line);
    } else if (match && /(^|\s)\\$/.test(rest)) {
      notion = marker;
      out.push(`${match[1] ?? ''}${marker}${rest.replace(/\s*\\$/, '')}`);
    } else {
      if (match) other = marker;
      out.push(line);
    }
  }
  return out.join('\n');
}

export function hasFencedCode(text: string): boolean {
  return FENCED_CODE.test(text);
}

export function looksLikeMarkdown(text: string): boolean {
  return SIGNS.some((sign) => sign.test(text));
}
