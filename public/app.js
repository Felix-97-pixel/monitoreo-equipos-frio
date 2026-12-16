async function checkHealth() {
  const statusEl = document.getElementById('health-status');
  if (!statusEl) return;

  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.status === 'ok') {
      statusEl.textContent = 'Servidor conectado (status: ok)';
      statusEl.classList.add('ok');
    } else {
      throw new Error('Respuesta inesperada');
    }
  } catch (err) {
    statusEl.textContent = `Error conectando con el servidor: ${err.message}`;
    statusEl.classList.add('error');
  }
}

checkHealth();
