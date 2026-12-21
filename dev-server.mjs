// Server lokal untuk pengujian saja (tidak dipakai di Vercel).
// Pakai: OWNER_PASSWORD=... TEAM_PASSWORD=... LOCAL_STORE_FILE=.local/data.json node dev-server.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
// Nilai uji lokal dari .local/dev.env (tidak ikut di-deploy, ada di .gitignore)
try {
  for (const line of (await readFile(join(root, '.local/dev.env'), 'utf8')).split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
} catch { /* tidak ada berkas: pakai env biasa */ }
if (process.env.LOCAL_STORE_FILE && !/^[A-Za-z]:|^\//.test(process.env.LOCAL_STORE_FILE)) process.env.LOCAL_STORE_FILE = join(root, process.env.LOCAL_STORE_FILE);
const PORT = Number(process.env.PORT || 4321);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const routes = { '/api/login': 'login', '/api/logout': 'logout', '/api/data': 'data' };

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (routes[url.pathname]) {
      const mod = await import(`./api/${routes[url.pathname]}.js`);
      const handler = mod[req.method];
      if (!handler) { res.writeHead(405); return res.end(); }
      const chunks = []; for await (const c of req) chunks.push(c);
      const request = new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) });
      const r = await handler(request);
      const headers = {}; r.headers.forEach((v, k) => (headers[k] = v));
      res.writeHead(r.status, headers); return res.end(Buffer.from(await r.arrayBuffer()));
    }
    const p = url.pathname === '/' ? '/index.html' : url.pathname;
    const file = normalize(join(root, 'public', p));
    if (!file.startsWith(join(root, 'public'))) { res.writeHead(403); return res.end(); }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(body);
  } catch (e) {
    if (e.code === 'ENOENT') { res.writeHead(404); return res.end('not found'); }
    console.error(e); res.writeHead(500); res.end('error');
  }
}).listen(PORT, () => console.log(`dev server http://localhost:${PORT}`));
