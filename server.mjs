import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const assets = new Map([
  ['/','text/html'], ['/index.html','text/html'], ['/styles.css','text/css'],
  ...['app','canvas','model','formats'].map(name => ['/' + name + '.js','text/javascript'])
]);
const port = Number(process.argv[2] || 3000);
createServer(async (request, response) => {
  const path = request.url.split('?')[0];
  if (!assets.has(path)) return response.writeHead(404).end();
  try {
    const content = await readFile(new URL('.' + (path === '/' ? '/index.html' : path), import.meta.url));
    response.writeHead(200, { 'Content-Type': assets.get(path) + '; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(content);
  } catch {
    response.writeHead(500).end();
  }
}).listen(port, '127.0.0.1', () => console.log('AncestorArc at http://127.0.0.1:' + port));
