/**
 * BlockNote renders a file block as its name and icon with the address only in
 * `data-url`, because the editor opens it with a click handler. Static views
 * (portal, public link, print, read-only) have no handlers, so the name becomes
 * a real link. Only our own file URLs and http(s) links qualify; the URL is
 * already attribute-escaped by the renderer.
 */
const FILE_BLOCK =
  /(data-content-type="file" data-url="((?:\/api\/files\/|https?:\/\/)[^"]*)"[^>]*>(?:(?!<\/p>)[\s\S])*?)<p class="bn-file-name">([^<]*)<\/p>/g;

export function linkFileBlocks(html: string): string {
  return html.replace(
    FILE_BLOCK,
    (_match, head: string, url: string, name: string) =>
      `${head}<a class="bn-file-name" href="${url}" rel="noopener noreferrer" target="_blank">${name}</a>`,
  );
}
