import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseEquipos,
  parseLecturas,
  buildDashboardData,
} from '../public/analytics.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');
const DEFAULT_DATA_DIR = path.resolve(ROOT_DIR, 'problema');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function sendText(res, statusCode, message) {
  res.writeHead(statusCode, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(message);
}

async function serveStatic(res, rawPathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawPathname);
  } catch {
    sendText(res, 400, 'Bad Request');
    return;
  }

  const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
  const resolvedPath = path.resolve(PUBLIC_DIR, relativePath);

  if (resolvedPath !== PUBLIC_DIR && !resolvedPath.startsWith(PUBLIC_DIR + path.sep)) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  try {
    const stat = await fs.stat(resolvedPath);
    if (!stat.isFile()) {
      sendText(res, 404, 'Not Found');
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
    const content = await fs.readFile(resolvedPath);

    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  } catch (err) {
    if (err && (err.code === 'ENOENT' || err.code === 'ENOTDIR')) {
      sendText(res, 404, 'Not Found');
      return;
    }
    sendText(res, 500, 'Internal Server Error');
  }
}

async function resolveDataDir(preferredDir) {
  const candidates = [preferredDir, DEFAULT_DATA_DIR, ROOT_DIR].filter(Boolean);
  for (const dir of candidates) {
    try {
      await fs.access(path.join(dir, 'equipos.csv'));
      await fs.access(path.join(dir, 'lecturas.csv'));
      return dir;
    } catch {
      // probar siguiente directorio candidato
    }
  }
  return preferredDir ?? DEFAULT_DATA_DIR;
}

async function loadDashboardData(dataDir) {
  const resolvedDir = await resolveDataDir(dataDir);
  const [equiposCsv, lecturasCsv] = await Promise.all([
    fs.readFile(path.join(resolvedDir, 'equipos.csv'), 'utf8'),
    fs.readFile(path.join(resolvedDir, 'lecturas.csv'), 'utf8'),
  ]);
  const equipos = parseEquipos(equiposCsv);
  const lecturas = parseLecturas(lecturasCsv);
  return buildDashboardData(equipos, lecturas);
}

export function createAppServer({ dataDir = process.env.DATA_DIR || DEFAULT_DATA_DIR } = {}) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const { pathname } = url;

    if (req.method !== 'GET') {
      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'Not Found' });
      } else {
        sendText(res, 404, 'Not Found');
      }
      return;
    }

    if (pathname === '/api/health') {
      sendJson(res, 200, { status: 'ok' });
      return;
    }

    if (pathname === '/api/dashboard') {
      try {
        const data = await loadDashboardData(dataDir);
        sendJson(res, 200, data);
      } catch (err) {
        sendJson(res, 500, { error: 'Error al cargar los datos', detail: err.message });
      }
      return;
    }

    if (pathname.startsWith('/api/')) {
      sendJson(res, 404, { error: 'Not Found' });
      return;
    }

    await serveStatic(res, pathname);
  });
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isEntrypoint) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  const server = createAppServer();

  server.listen(port, host, () => {
    console.log(`Servidor corriendo en http://localhost:${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
