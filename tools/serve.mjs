// Petit serveur local pour tester l'app : node tools/serve.mjs [port]
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const port = +process.argv[2] || 4173;
http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(ROOT)) return r.writeHead(403).end();
  if (f.endsWith(path.sep)) f += 'index.html';
  fs.readFile(f, (e, d) => (e ? r.writeHead(404).end('404') : r.writeHead(200, { 'Content-Type': (T[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' }).end(d)));
}).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port));
