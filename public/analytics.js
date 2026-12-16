export function parseTimestampUtcMs(fechaHora) {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(fechaHora.trim());
  if (!match) {
    throw new Error(`Formato de fecha_hora inválido: "${fechaHora}"`);
  }
  const [, year, month, day, hour, minute, second = '00'] = match;
  return Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  );
}

export function formatHourMinute(fechaHora) {
  return fechaHora.trim().slice(11, 16);
}

export function parseCsv(csvText) {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return [];
  }

  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const values = line.split(',').map((v) => v.trim());
    const row = {};
    for (let i = 0; i < headers.length; i += 1) {
      row[headers[i]] = values[i] ?? '';
    }
    return row;
  });
}

export function parseEquipos(csvText) {
  return parseCsv(csvText).map((row) => ({
    equipo_id: row.equipo_id,
    local: row.local,
    nombre: row.nombre,
    tipo: row.tipo,
    limite_c: Number(row.limite_c),
  }));
}

export function parseLecturas(csvText) {
  return parseCsv(csvText).map((row) => ({
    fecha_hora: row.fecha_hora,
    hora: formatHourMinute(row.fecha_hora),
    ts_ms: parseTimestampUtcMs(row.fecha_hora),
    equipo_id: row.equipo_id,
    temperatura_c: Number(row.temperatura_c),
  }));
}

export function detectEvents(equipo, lecturasEquipo) {
  const sorted = [...lecturasEquipo].sort((a, b) => a.ts_ms - b.ts_ms);
  const events = [];
  let activeStart = null;

  for (const lectura of sorted) {
    if (!activeStart && lectura.temperatura_c > equipo.limite_c) {
      activeStart = lectura;
    } else if (activeStart && lectura.temperatura_c <= equipo.limite_c) {
      events.push({
        equipo_id: equipo.equipo_id,
        local: equipo.local,
        nombre: equipo.nombre,
        inicio: activeStart.hora,
        fin: lectura.hora,
        inicio_iso: activeStart.fecha_hora,
        fin_iso: lectura.fecha_hora,
        duracion_min: Math.round((lectura.ts_ms - activeStart.ts_ms) / 60000),
        abierto: false,
      });
      activeStart = null;
    }
  }

  if (activeStart) {
    events.push({
      equipo_id: equipo.equipo_id,
      local: equipo.local,
      nombre: equipo.nombre,
      inicio: activeStart.hora,
      fin: null,
      inicio_iso: activeStart.fecha_hora,
      fin_iso: null,
      duracion_min: null,
      abierto: true,
    });
  }

  return events;
}

export function buildDashboardData(equipos, lecturas) {
  const lecturasPorEquipo = new Map();
  for (const equipo of equipos) {
    lecturasPorEquipo.set(equipo.equipo_id, []);
  }
  for (const lectura of lecturas) {
    if (!lecturasPorEquipo.has(lectura.equipo_id)) {
      lecturasPorEquipo.set(lectura.equipo_id, []);
    }
    lecturasPorEquipo.get(lectura.equipo_id).push(lectura);
  }

  const equiposResumen = [];
  const eventos = [];
  const seriesPorEquipo = {};

  for (const equipo of equipos) {
    const rows = [...(lecturasPorEquipo.get(equipo.equipo_id) ?? [])].sort(
      (a, b) => a.ts_ms - b.ts_ms,
    );

    let minima = null;
    let maxima = null;
    let promedio = null;
    let ultima = null;

    if (rows.length > 0) {
      let sum = 0;
      minima = rows[0].temperatura_c;
      maxima = rows[0].temperatura_c;

      for (const r of rows) {
        const t = r.temperatura_c;
        if (t < minima) minima = t;
        if (t > maxima) maxima = t;
        sum += t;
      }

      promedio = Number((sum / rows.length).toFixed(4));
      ultima = rows[rows.length - 1].temperatura_c;
    }

    const eventosEquipo = detectEvents(equipo, rows);
    eventos.push(...eventosEquipo);

    equiposResumen.push({
      equipo_id: equipo.equipo_id,
      local: equipo.local,
      nombre: equipo.nombre,
      tipo: equipo.tipo,
      limite_c: equipo.limite_c,
      ultima_c: ultima,
      minima_c: minima,
      maxima_c: maxima,
      promedio_c: promedio,
      tiene_evento: eventosEquipo.length > 0,
      cantidad_eventos: eventosEquipo.length,
    });

    seriesPorEquipo[equipo.equipo_id] = rows.map((r) => ({
      hora: r.hora,
      temperatura_c: r.temperatura_c,
    }));
  }

  eventos.sort((a, b) => {
    if (a.inicio_iso !== b.inicio_iso) {
      return a.inicio_iso.localeCompare(b.inicio_iso);
    }
    return a.equipo_id.localeCompare(b.equipo_id);
  });

  const fecha = lecturas.length > 0 ? lecturas[0].fecha_hora.slice(0, 10) : null;

  return {
    fecha,
    equipos: equiposResumen,
    eventos,
    seriesPorEquipo,
  };
}
