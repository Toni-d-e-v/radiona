import 'server-only';

/** Raster formats a browser shows inline. No SVG: it can carry script. */
const SIGNATURES: { mime: string; test: (b: Buffer) => boolean }[] = [
  {
    mime: 'image/png',
    test: (b) =>
      b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  { mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: 'image/gif',
    test: (b) => ['GIF87a', 'GIF89a'].includes(b.subarray(0, 6).toString('latin1')),
  },
  {
    mime: 'image/webp',
    test: (b) =>
      b.subarray(0, 4).toString('latin1') === 'RIFF' &&
      b.subarray(8, 12).toString('latin1') === 'WEBP',
  },
];

/** The real type of an image from its first bytes, whatever the upload claimed. */
export function sniffImage(data: Buffer): string | null {
  return SIGNATURES.find((signature) => signature.test(data))?.mime ?? null;
}

export const IMAGE_TYPES = SIGNATURES.map((signature) => signature.mime);
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

/** Headers for showing a stored image in the page rather than downloading it. */
export function inlineImageHeaders(mime: string, bytes: number, cache: string): HeadersInit {
  return {
    'Content-Type': mime,
    'Content-Length': String(bytes),
    'Content-Disposition': 'inline',
    'X-Content-Type-Options': 'nosniff',
    // Opened on its own, the file still can't run anything.
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Cache-Control': cache,
  };
}

/**
 * A non-image file placed in a document. PDFs are recognised by their header;
 * everything else is an opaque download, whatever the browser claimed it was.
 */
export function documentFileType(data: Buffer): string {
  return data.subarray(0, 5).toString('latin1') === '%PDF-'
    ? 'application/pdf'
    : 'application/octet-stream';
}
