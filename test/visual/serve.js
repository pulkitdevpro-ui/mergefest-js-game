import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { extname } from 'node:path';

const root = new URL('../../', import.meta.url);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
async function serveFixture(request, response) {
  const { pathname } = new URL(request.url, 'http://127.0.0.1');
  const path = pathname === '/' ? '/test/visual/fixture.html' : pathname;
  const type = types[extname(path)];
  const allowed = /^\/(?:src\/[\w/-]+\.js|test\/visual\/(?:fixture\.(?:html|js)|game\.html)|node_modules\/@fontsource\/lato\/files\/lato-latin-\d+-normal\.woff2)$/.test(path);
  if (!allowed || !type) {
    response.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(new URL('.' + path, root));
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}

export async function startFixtureServer() {
  const server = createServer(serveFixture);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    async close() {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
    },
  };
}
