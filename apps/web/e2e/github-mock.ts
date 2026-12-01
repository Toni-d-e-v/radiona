import { createServer, type ServerResponse } from 'node:http';

/**
 * A stand-in for the GitHub REST API, for `e2e/github.spec.ts`. Playwright starts
 * it and points the app at it with GITHUB_API_URL. It serves one repository,
 * `acme/site`, whose files a test can change through `POST /__mock/files`, and it
 * refuses to create webhooks so the manual-setup path is exercised.
 */

const port = Number.parseInt(process.env.GITHUB_MOCK_PORT ?? '3399', 10);
const TOKEN = 'ghp_e2eMockTokenForRadionaTests0001';

let files: Record<string, string> = {
  'README.md': '# Site\n',
  'src/price.ts': [
    'export const VAT = 0.25;',
    '',
    'export function gross(net: number): number {',
    '  return Math.round(net * (1 + VAT));',
    '}',
  ].join('\n'),
  'docs/index.md': '# Handbook\n\nHow the site is built.',
  'docs/guides/deploy.md': '# Deploying\n\nRun the release script.',
};
let commit = 1;

const sha = (text: string) => {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash.toString(16).padStart(8, '0').repeat(5);
};
const head = () => sha(`commit-${commit}`);

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://mock');
  const path = decodeURIComponent(url.pathname);

  if (path === '/__mock/files' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk: Buffer) => (body += chunk.toString()));
    req.on('end', () => {
      files = { ...files, ...(JSON.parse(body) as Record<string, string>) };
      for (const [name, text] of Object.entries(files)) if (text === '') delete files[name];
      commit += 1;
      send(res, 200, { sha: head() });
    });
    return;
  }

  if (path === '/__mock/file') {
    return send(res, 200, { text: files[url.searchParams.get('path') ?? ''] ?? null });
  }
  if (req.headers.authorization !== `Bearer ${TOKEN}`) {
    send(res, 401, { message: 'Bad credentials' });
    return;
  }
  if (path === '/user') return send(res, 200, { login: 'e2e-bot' });
  if (path === '/repos/acme/site') {
    return send(res, 200, { default_branch: 'main', private: true });
  }
  if (path === '/repos/acme/site/git/ref/heads/main') {
    return send(res, 200, { object: { sha: head() } });
  }
  if (path.startsWith('/repos/acme/site/git/trees/')) {
    return send(res, 200, {
      truncated: false,
      tree: Object.entries(files).map(([name, text]) => ({
        path: name,
        type: 'blob',
        sha: sha(text),
        size: text.length,
      })),
    });
  }
  if (path.startsWith('/repos/acme/site/contents/')) {
    const name = path.slice('/repos/acme/site/contents/'.length);
    if (req.method === 'PUT') {
      let body = '';
      req.on('data', (chunk: Buffer) => (body += chunk.toString()));
      req.on('end', () => {
        const put = JSON.parse(body) as { content: string; sha?: string };
        const current = files[name];
        if (current !== undefined && put.sha !== sha(current)) {
          send(res, 409, { message: 'does not match' });
          return;
        }
        files[name] = Buffer.from(put.content, 'base64').toString('utf8');
        commit += 1;
        send(res, 200, {
          content: { sha: sha(files[name] ?? '') },
          commit: { sha: head(), html_url: `https://github.com/acme/site/commit/${head()}` },
        });
      });
      return;
    }
    const text = files[name];
    if (text === undefined) return send(res, 404, { message: 'Not Found' });
    if ((req.headers.accept ?? '').includes('raw')) {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(text);
      return;
    }
    return send(res, 200, { sha: sha(text), path: name });
  }
  if (path === '/repos/acme/site/hooks' && req.method === 'POST') {
    return send(res, 403, { message: 'Resource not accessible by personal access token' });
  }
  send(res, 404, { message: 'Not Found' });
}).listen(port, '127.0.0.1');
