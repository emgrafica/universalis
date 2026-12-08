import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { build } from './build.mjs';

const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8',
  '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg',
  '.webp':'image/webp', '.gif':'image/gif', '.woff2':'font/woff2',
  '.json':'application/json; charset=utf-8', '.bin':'application/octet-stream',
  '.txt':'text/plain; charset=utf-8', '.md':'text/plain; charset=utf-8',
  '.mp3':'audio/mpeg', '.m4a':'audio/mp4', '.ogg':'audio/ogg', '.wav':'audio/wav', '.flac':'audio/flac',
  '.mp4':'video/mp4', '.webm':'video/webm',
};
const { output } = await build();
const port = Number(process.env.PORT ?? 4173);
const hostname = process.env.HOST ?? '127.0.0.1';
const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  let path;
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!pathname.startsWith('/') || pathname.startsWith('//') || pathname.includes('\\')) {
      res.writeHead(400).end();
      return;
    }
    path = resolve(output, '.' + pathname);
    if (path !== output && !path.startsWith(output + sep)) {
      res.writeHead(404).end();
      return;
    }
    let file = await stat(path);
    if (file.isDirectory()) {
      if (!pathname.endsWith('/')) {
        const url = new URL(req.url, 'http://localhost');
        res.writeHead(308, { Location: encodeURI(pathname + '/') + url.search }).end();
        return;
      }
      path = resolve(path, 'index.html');
      file = await stat(path);
    }
    if (!file.isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': types[extname(path)] ?? 'application/octet-stream',
      'Content-Length': file.size,
      'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') res.end();
    else createReadStream(path).on('error', () => res.destroy()).pipe(res);
  } catch (error) {
    res.writeHead(error instanceof URIError ? 400 : 404).end();
  }
});
server.listen(port, hostname, () => console.log(`Musica Universalis at http://${hostname}:${server.address().port}/`));
