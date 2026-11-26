/**
 * Pasted text that should become formatting rather than literal characters.
 *
 * BlockNote already parses Markdown on paste, but its detection expects `\n` line
 * endings. Text copied on Windows arrives with `\r\n`, nothing matches, and a
 * pasted ```jsx block lands as backticks and plain lines. These checks run on
 * text whose line endings are already normalized.
 */
const SIGNS: RegExp[] = [
  // A fenced code block, opened and closed.
  /(?:^|\n) {0,3}(```|~~~)[^\n`]*\n[\s\S]*?\n {0,3}\1[ \t]*(?:\n|$)/,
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

export function looksLikeMarkdown(text: string): boolean {
  return SIGNS.some((sign) => sign.test(text));
}
