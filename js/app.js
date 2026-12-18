import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const months = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre'];
const config = window.SUPABASE_CONFIG || {};
const statusEl = document.querySelector('#status');
const confirmButton = document.querySelector('#confirm');
const monthList = document.querySelector('#months');
let selectedMonth = '';
let counts = Object.fromEntries(months.map(m => [m, 0]));
let client;
const nameInput = document.querySelector('#nombre');
const ciInput = document.querySelector('#ci');

function hasIdentity() {
  return Boolean(nameInput.value.trim() && ciInput.value.trim());
}

function updateSelectionState() {
  confirmButton.disabled = !(selectedMonth && hasIdentity());
  monthList.querySelectorAll('.month:not(:disabled)').forEach(button => {
    button.disabled = !hasIdentity();
    button.title = hasIdentity() ? '' : 'Primero escribe tu nombre y CI';
  });
}

function setStatus(message, kind = '') {
  statusEl.textContent = message;
  statusEl.className = `status ${kind}`;
}

function renderMonths() {
  monthList.replaceChildren();
  months.forEach(month => {
    const count = counts[month] || 0;
    const full = count >= 7;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `month${selectedMonth === month ? ' selected' : ''}${full ? ' full' : ''}`;
    button.disabled = full || !hasIdentity();
    button.setAttribute('aria-pressed', String(selectedMonth === month));
    const title = document.createElement('span'); title.className = 'month-name'; title.textContent = month;
    const seats = document.createElement('span'); seats.className = 'seats'; seats.textContent = full ? 'Completo' : `${7 - count} cupos libres`;
    button.append(title, seats);
    button.addEventListener('click', () => { selectedMonth = month; renderMonths(); updateSelectionState(); setStatus(`Seleccionaste ${month}. Confirma para reservar.`); });
    monthList.append(button);
  });
}

nameInput.addEventListener('input', updateSelectionState);
ciInput.addEventListener('input', updateSelectionState);

async function refreshCounts() {
  const { data, error } = await client.rpc('obtener_cupos_vacaciones');
  if (error) { setStatus(`Error al cargar cupos: ${error.message}`, 'error'); return; }
  counts = Object.fromEntries(months.map(m => [m, 0]));
  (data || []).forEach(row => { if (months.includes(row.mes)) counts[row.mes] = Number(row.cantidad); });
  if (selectedMonth && counts[selectedMonth] >= 7) { selectedMonth = ''; confirmButton.disabled = true; setStatus('Ese mes acaba de llenarse. Elige otro mes.'); }
  renderMonths();
}

confirmButton.addEventListener('click', async () => {
  const nombre = document.querySelector('#nombre').value.trim();
  const ci = document.querySelector('#ci').value.trim();
  if (!nombre || !ci || !selectedMonth) { setStatus('Completa tu nombre, CI y selecciona un mes.', 'error'); updateSelectionState(); return; }
  confirmButton.disabled = true;
  setStatus('Guardando tu reserva…');
  const { data, error } = await client.rpc('confirmar_reserva', { p_nombre: nombre, p_ci: ci, p_mes: selectedMonth });
  await refreshCounts();
  if (error) { setStatus(error.message, 'error'); confirmButton.disabled = !selectedMonth; return; }
  selectedMonth = '';
  document.querySelector('#nombre').value = '';
  document.querySelector('#ci').value = '';
  renderMonths();
  setStatus(typeof data === 'string' ? data : 'Reserva confirmada.', 'success');
});

renderMonths();
updateSelectionState();
if (!config.url || config.url.includes('PEGA_AQUI') || !config.publishableKey || config.publishableKey.includes('PEGA_AQUI')) {
  setStatus('Falta configurar la API URL y la Publishable key en js/config.js.', 'error');
} else {
  client = createClient(config.url, config.publishableKey);
  refreshCounts();
  // Actualización ligera de cupos sin exponer nombres ni CI de las reservas.
  window.setInterval(refreshCounts, 5000);
}
