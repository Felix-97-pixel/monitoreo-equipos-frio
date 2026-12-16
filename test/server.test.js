import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createAppServer } from '../src/server.js';

describe('Servidor base (Spec 01)', () => {
  let server;
  let port;
  let baseUrl;

  before(async () => {
    server = createAppServer();
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    ({ port } = server.address());
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('GET /api/health responde 200 con { status: "ok" }', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /application\/json/);
    const body = await res.json();
    assert.deepEqual(body, { status: 'ok' });
  });

  it('GET / responde 200 con HTML válido', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /text\/html/);
    const html = await res.text();
    assert.match(html, /Monitoreo de Equipos de Frío/);
  });

  it('GET /api/no-existe responde 404 con JSON', async () => {
    const res = await fetch(`${baseUrl}/api/no-existe`);
    assert.equal(res.status, 404);
    assert.match(res.headers.get('content-type') ?? '', /application\/json/);
  });

  it('bloquea intentos de path traversal fuera de public/', async () => {
    const resPlain = await fetch(`${baseUrl}/../equipos.csv`);
    assert.ok([403, 404].includes(resPlain.status), `Estado inesperado: ${resPlain.status}`);

    const rawStatus = await new Promise((resolve, reject) => {
      http
        .get({ hostname: '127.0.0.1', port, path: '/%2e%2e%2fequipos.csv' }, (res) => {
          res.resume();
          resolve(res.statusCode);
        })
        .on('error', reject);
    });
    assert.equal(rawStatus, 403);
  });

  it('GET /api/dashboard responde 200 con 6 equipos, 3 eventos y 288 lecturas por equipo', async () => {
    const res = await fetch(`${baseUrl}/api/dashboard`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /application\/json/);

    const data = await res.json();
    assert.equal(data.fecha, '2026-12-15');
    assert.equal(data.equipos.length, 6);
    assert.equal(data.equipos.filter((eq) => eq.tiene_evento).length, 3);
    assert.equal(data.eventos.length, 3);
    assert.equal(data.seriesPorEquipo.EQ_01.length, 288);
  });
});
