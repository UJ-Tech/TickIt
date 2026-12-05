/**
 * Zero-dependency temp API for local development.
 *
 *   npm run mock-api        # http://localhost:4000
 *
 * Endpoints:
 *   GET   /api/health
 *   GET   /api/tasks                 -> { updates: { [id]: { status, updatedAt } } }
 *   PATCH /api/tasks/:id  { status } -> { id, status, updatedAt }
 *
 * The app talks to this from src/api/client.js and falls back to local state
 * when it is not running.
 */
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT || 4000);
const updates = new Map();

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,PATCH,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept',
};

function send(res, status, body) {
  res.writeHead(status, {
    ...CORS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/health') {
    send(res, 200, { ok: true, updates: updates.size });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/tasks') {
    send(res, 200, {
      updates: Object.fromEntries(updates.entries()),
      syncedAt: new Date().toISOString(),
    });
    return;
  }

  const match = url.pathname.match(/^\/api\/tasks\/([^/]+)$/);
  if (req.method === 'PATCH' && match) {
    const id = decodeURIComponent(match[1]);

    try {
      const body = await readJson(req);
      if (!body.status || typeof body.status !== 'string') {
        send(res, 400, { error: '`status` is required' });
        return;
      }

      const record = {
        status: body.status,
        updatedAt: new Date().toISOString(),
      };
      updates.set(id, record);
      console.log(`[mock-api] ${id} -> ${record.status}`);
      send(res, 200, { id, ...record });
    } catch (error) {
      send(res, 400, { error: error.message });
    }
    return;
  }

  send(res, 404, { error: 'Not found' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[mock-api] listening on http://localhost:${PORT}`);
  console.log('[mock-api] GET /api/tasks · PATCH /api/tasks/:id');
});
