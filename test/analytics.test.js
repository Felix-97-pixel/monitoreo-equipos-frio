import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseCsv,
  parseEquipos,
  parseLecturas,
  detectEvents,
  buildDashboardData,
} from '../public/analytics.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

describe('Lógica de negocio (public/analytics.js)', () => {
  it('parseCsv maneja saltos de línea CRLF y LF e ignora líneas vacías', () => {
    const csv = 'a,b\r\n1,2\r\n\n3,4\r\n';
    assert.deepEqual(parseCsv(csv), [
      { a: '1', b: '2' },
      { a: '3', b: '4' },
    ]);
  });

  it('detectEvents respeta > límite para abrir y <= límite para cerrar (igualdad exacta)', () => {
    const equipo = {
      equipo_id: 'EQ_TEST',
      local: 'Local Prueba',
      nombre: 'Vitrina',
      tipo: 'refrigerado',
      limite_c: 8.0,
    };

    const lecturas = parseLecturas(
      [
        'fecha_hora,equipo_id,temperatura_c',
        '2026-12-15 10:00:00,EQ_TEST,8.0', // igual al límite: NO abre evento
        '2026-12-15 10:05:00,EQ_TEST,8.1', // > límite: INICIO
        '2026-12-15 10:10:00,EQ_TEST,9.5',
        '2026-12-15 10:15:00,EQ_TEST,8.0', // == límite: FIN (duración 10 min)
        '2026-12-15 10:20:00,EQ_TEST,7.5',
      ].join('\n'),
    );

    const events = detectEvents(equipo, lecturas);
    assert.equal(events.length, 1);
    assert.equal(events[0].inicio, '10:05');
    assert.equal(events[0].fin, '10:15');
    assert.equal(events[0].duracion_min, 10);
    assert.equal(events[0].abierto, false);
  });

  it('detectEvents registra múltiples eventos separados y evento abierto al final del día', () => {
    const equipo = {
      equipo_id: 'EQ_MULTI',
      local: 'Local Prueba',
      nombre: 'Camara',
      tipo: 'congelado',
      limite_c: -15.0,
    };

    const lecturas = parseLecturas(
      [
        'fecha_hora,equipo_id,temperatura_c',
        '2026-12-15 01:00:00,EQ_MULTI,-16.0',
        '2026-12-15 01:05:00,EQ_MULTI,-14.9', // evento 1 inicio
        '2026-12-15 01:15:00,EQ_MULTI,-15.2', // evento 1 fin (10 min)
        '2026-12-15 23:45:00,EQ_MULTI,-15.0',
        '2026-12-15 23:50:00,EQ_MULTI,-14.0', // evento 2 inicio (abierto)
        '2026-12-15 23:55:00,EQ_MULTI,-13.5',
      ].join('\n'),
    );

    const events = detectEvents(equipo, lecturas);
    assert.equal(events.length, 2);
    assert.equal(events[0].inicio, '01:05');
    assert.equal(events[0].fin, '01:15');
    assert.equal(events[0].duracion_min, 10);
    assert.equal(events[0].abierto, false);

    assert.equal(events[1].inicio, '23:50');
    assert.equal(events[1].fin, null);
    assert.equal(events[1].duracion_min, null);
    assert.equal(events[1].abierto, true);
  });

  it('buildDashboardData calcula métricas y eventos exactos sobre los CSV reales', async () => {
    const [equiposCsv, lecturasCsv] = await Promise.all([
      fs.readFile(path.join(ROOT_DIR, 'problema', 'equipos.csv'), 'utf8'),
      fs.readFile(path.join(ROOT_DIR, 'problema', 'lecturas.csv'), 'utf8'),
    ]);

    const data = buildDashboardData(parseEquipos(equiposCsv), parseLecturas(lecturasCsv));

    assert.equal(data.fecha, '2026-12-15');
    assert.equal(data.equipos.length, 6);

    const conEventos = data.equipos.filter((eq) => eq.tiene_evento).map((eq) => eq.equipo_id);
    assert.deepEqual(conEventos, ['EQ_01', 'EQ_03', 'EQ_05']);

    assert.equal(data.eventos.length, 3);
    assert.deepEqual(
      data.eventos.map((ev) => ({
        equipo_id: ev.equipo_id,
        inicio: ev.inicio,
        fin: ev.fin,
        duracion_min: ev.duracion_min,
      })),
      [
        { equipo_id: 'EQ_03', inicio: '09:30', fin: '09:50', duracion_min: 20 },
        { equipo_id: 'EQ_01', inicio: '13:10', fin: '13:55', duracion_min: 45 },
        { equipo_id: 'EQ_05', inicio: '18:00', fin: '19:05', duracion_min: 65 },
      ],
    );

    for (const eq of data.equipos) {
      assert.equal(data.seriesPorEquipo[eq.equipo_id].length, 288);
      assert.equal(data.seriesPorEquipo[eq.equipo_id][0].hora, '00:00');
      assert.equal(data.seriesPorEquipo[eq.equipo_id][287].hora, '23:55');
    }
  });
});
