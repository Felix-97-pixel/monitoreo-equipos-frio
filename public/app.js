import {
  parseEquipos,
  parseLecturas,
  buildDashboardData,
} from './analytics.js';

let dashboardData = null;
let selectedEquipoId = null;
let chartInstance = null;

function formatTemp(value, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return value.toFixed(decimals);
}

function formatEquipoLabel(eq) {
  return `${eq.equipo_id} — ${eq.local} · ${eq.nombre}`;
}

async function fetchDashboardData() {
  try {
    const res = await fetch('/api/dashboard');
    if (res.ok) {
      const contentType = res.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        return await res.json();
      }
    }
  } catch {
    // Fallback a carga estática de CSV (ej. GitHub Pages)
  }

  const [eqRes, lecRes] = await Promise.all([
    fetch('./equipos.csv'),
    fetch('./lecturas.csv'),
  ]);
  if (!eqRes.ok || !lecRes.ok) {
    throw new Error('No se pudieron cargar los datos del servidor ni los CSV locales.');
  }
  const [equiposCsv, lecturasCsv] = await Promise.all([eqRes.text(), lecRes.text()]);
  return buildDashboardData(parseEquipos(equiposCsv), parseLecturas(lecturasCsv));
}

function renderSummary(data) {
  const subtitle = document.getElementById('subtitle');
  const badges = document.getElementById('summary-badges');

  subtitle.textContent = data.fecha
    ? `Fecha de monitoreo: ${data.fecha} · Lecturas cada 5 minutos (00:00 a 23:55)`
    : 'Sin lecturas disponibles';

  const equiposConEventos = data.equipos.filter((eq) => eq.tiene_evento).length;
  badges.innerHTML = '';

  const totalBadge = document.createElement('span');
  totalBadge.className = 'badge';
  totalBadge.textContent = `${data.equipos.length} equipos`;
  badges.appendChild(totalBadge);

  const alertBadge = document.createElement('span');
  alertBadge.className = equiposConEventos > 0 ? 'badge alert' : 'badge';
  alertBadge.textContent = `${data.eventos.length} eventos fuera de límite (${equiposConEventos} equipos)`;
  badges.appendChild(alertBadge);
}

function renderEquiposTable(data) {
  const tbody = document.getElementById('equipos-tbody');
  tbody.innerHTML = '';

  for (const eq of data.equipos) {
    const tr = document.createElement('tr');
    tr.dataset.equipoId = eq.equipo_id;
    if (eq.tiene_evento) {
      tr.classList.add('has-alert');
    }
    if (eq.equipo_id === selectedEquipoId) {
      tr.classList.add('selected');
    }

    tr.innerHTML = `
      <td>${eq.local}</td>
      <td><span class="equipo-id">${eq.equipo_id}</span>${eq.nombre}</td>
      <td>${eq.tipo}</td>
      <td class="num">${formatTemp(eq.limite_c, 1)}</td>
      <td class="num">${formatTemp(eq.ultima_c, 2)}</td>
      <td class="num">${formatTemp(eq.minima_c, 2)}</td>
      <td class="num">${formatTemp(eq.maxima_c, 2)}</td>
      <td class="num">${formatTemp(eq.promedio_c, 2)}</td>
    `;

    tr.addEventListener('click', () => {
      selectEquipo(eq.equipo_id);
    });

    tbody.appendChild(tr);
  }
}

function renderEquipmentSelector(data) {
  const select = document.getElementById('equipment-select');
  select.innerHTML = '';

  for (const eq of data.equipos) {
    const option = document.createElement('option');
    option.value = eq.equipo_id;
    option.textContent = formatEquipoLabel(eq);
    select.appendChild(option);
  }

  select.value = selectedEquipoId ?? '';
  select.addEventListener('change', (event) => {
    selectEquipo(event.target.value);
  });
}

function renderChart(equipoId) {
  if (!dashboardData || !equipoId) return;

  const equipo = dashboardData.equipos.find((eq) => eq.equipo_id === equipoId);
  const serie = dashboardData.seriesPorEquipo[equipoId] ?? [];
  if (!equipo) return;

  const labels = serie.map((p) => p.hora);
  const temps = serie.map((p) => p.temperatura_c);
  const limitLine = serie.map(() => equipo.limite_c);

  const allValues = [...temps, equipo.limite_c];
  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);
  const padding = Math.max(0.5, (maxVal - minVal) * 0.12);

  const ctx = document.getElementById('temperature-chart').getContext('2d');

  if (chartInstance) {
    chartInstance.destroy();
  }

  chartInstance = new window.Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: `Temperatura (${equipo.equipo_id})`,
          data: temps,
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.1)',
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 4,
          tension: 0.15,
        },
        {
          label: `Límite (${formatTemp(equipo.limite_c, 1)} °C)`,
          data: limitLine,
          borderColor: '#dc2626',
          borderWidth: 2,
          borderDash: [6, 6],
          pointRadius: 0,
          pointHoverRadius: 0,
          fill: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false,
      },
      plugins: {
        title: {
          display: true,
          text: `${formatEquipoLabel(equipo)} (${equipo.tipo})`,
        },
        tooltip: {
          callbacks: {
            label(context) {
              return `${context.dataset.label}: ${Number(context.parsed.y).toFixed(2)} °C`;
            },
          },
        },
      },
      scales: {
        x: {
          title: {
            display: true,
            text: 'Hora del día',
          },
          ticks: {
            autoSkip: true,
            maxTicksLimit: 13,
          },
        },
        y: {
          title: {
            display: true,
            text: 'Temperatura (°C)',
          },
          suggestedMin: Number((minVal - padding).toFixed(1)),
          suggestedMax: Number((maxVal + padding).toFixed(1)),
        },
      },
    },
  });
}

function renderEventosTable(data) {
  const tbody = document.getElementById('eventos-tbody');
  tbody.innerHTML = '';

  if (data.eventos.length === 0) {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td colspan="4" class="empty-state">No se registraron eventos fuera de límite.</td>';
    tbody.appendChild(tr);
    return;
  }

  for (const ev of data.eventos) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span class="equipo-id">${ev.equipo_id}</span>${ev.local} · ${ev.nombre}</td>
      <td>${ev.inicio}</td>
      <td>${ev.abierto ? 'En curso' : ev.fin}</td>
      <td class="num">${ev.abierto ? '—' : `${ev.duracion_min} min`}</td>
    `;
    tbody.appendChild(tr);
  }
}

function selectEquipo(equipoId) {
  selectedEquipoId = equipoId;
  const select = document.getElementById('equipment-select');
  if (select && select.value !== equipoId) {
    select.value = equipoId;
  }

  for (const row of document.querySelectorAll('#equipos-tbody tr')) {
    row.classList.toggle('selected', row.dataset.equipoId === equipoId);
  }

  renderChart(equipoId);
}

async function init() {
  const errorBanner = document.getElementById('error-banner');
  try {
    dashboardData = await fetchDashboardData();
    selectedEquipoId = dashboardData.equipos[0]?.equipo_id ?? null;

    renderSummary(dashboardData);
    renderEquiposTable(dashboardData);
    renderEquipmentSelector(dashboardData);
    renderEventosTable(dashboardData);
    renderChart(selectedEquipoId);
  } catch (err) {
    errorBanner.hidden = false;
    errorBanner.textContent = `Error al cargar el monitoreo: ${err.message}`;
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
