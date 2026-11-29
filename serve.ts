// Tumbleworks local server: serves the files under game/ on localhost so
// the game can be played and screenshotted without a build step.
//   node serve.ts [--port 8080]
// Only files inside game/ are ever answered; anything else gets a 404 or
// 403. This is a development convenience, not a server for the internet.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const GAME_ROOT = resolve(fileURLToPath(new URL('./game', import.meta.url)));

function pickPort(argv) {
  const at = argv.indexOf('--port');
  const value = at >= 0 ? Number(argv[at + 1]) : 8080;
  return Number.isInteger(value) && value > 0 && value < 65536 ? value : 8080;
}

function mimeFor(file) {
  switch (extname(file)) {
    case '.html': return 'text/html; charset=utf-8';
    case '.js':
    case '.mjs': return 'text/javascript; charset=utf-8';
    case '.css': return 'text/css; charset=utf-8';
    case '.json': return 'application/json; charset=utf-8';
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.gif': return 'image/gif';
    case '.webp': return 'image/webp';
    case '.svg': return 'image/svg+xml';
    default: return 'application/octet-stream';
  }
}

function fileFor(pathname) {
  let clean = pathname;
  try {
    clean = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (clean.endsWith('/')) clean += 'index.html';
  const candidate = resolve(join(GAME_ROOT, clean));
  if (candidate !== GAME_ROOT && !candidate.startsWith(GAME_ROOT + sep)) return null;
  return candidate;
}

const server = createServer((req, res) => {
  const path = new URL(req.url || '/', 'http://localhost').pathname;
  const file = fileFor(path);
  if (file === null) {
    res.writeHead(403).end('forbidden');
    return;
  }
  if (!existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, {
    'content-type': mimeFor(file),
    'content-length': statSync(file).size,
  });
  createReadStream(file).pipe(res);
});

const port = pickPort(process.argv.slice(2));
server.listen(port, () => {
  console.log(`Tumbleworks at http://localhost:${port} (serving game/)`);
});
