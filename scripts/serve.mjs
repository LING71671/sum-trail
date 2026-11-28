import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const port = Number(process.argv[2] ?? 4173);
const types = { html: 'text/html', css: 'text/css', mjs: 'text/javascript', json: 'application/json', webp: 'image/webp' };

createServer(async (request, response) => {
  const path = new URL(request.url, 'http://127.0.0.1').pathname.slice(1) || 'index.html';
  if (!/^(index\.html|styles\.css|src\/[\w-]+\.mjs|layouts\/[\w-]+\.json|assets\/rules\/[\w-]+\.webp)$/.test(path)) {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const data = await readFile(new URL(path, root));
    const type = types[path.split('.').at(-1)];
    response.writeHead(200, { 'Content-Type': type.startsWith('image/') ? type : type + '; charset=utf-8' }).end(data);
  } catch {
    response.writeHead(404).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log('Sum Trail  http://127.0.0.1:' + port));
