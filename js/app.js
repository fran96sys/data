import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const months = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre'];
const config = window.SUPABASE_CONFIG || {};
const statusEl = document.querySelector('#status');
const formStatus = document.querySelector('#form-status');
const confirmButton = document.querySelector('#confirm');
const monthList = document.querySelector('#months');
const dialog = document.querySelector('#reservation-dialog');
const form = document.querySelector('#reservation-form');
let selectedMonth = '';
let counts = Object.fromEntries(months.map(m => [m, 0]));
let client;
let holdToken = '';
let holdTimer = null;
let holdEndsAt = 0;

function setStatus(el, message, kind = '') { el.textContent = message; el.className = `status ${kind}`; }

function renderMonths() {
  monthList.replaceChildren();
  months.forEach(month => {
    const count = counts[month] || 0;
    const full = count >= 7;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `month${full ? ' full' : ''}`;
    button.disabled = full;
    const title = document.createElement('span'); title.className = 'month-name'; title.textContent = month;
    const seats = document.createElement('span'); seats.className = 'seats'; seats.textContent = full ? 'Completo' : `${7 - count} cupos libres`;
    button.append(title, seats);
    button.addEventListener('click', () => {
      acquireHold(month);
    });
    monthList.append(button);
  });
}

async function releaseHold() {
  if (holdToken && client) await client.rpc('liberar_cupo_temporal', { p_token: holdToken });
  holdToken = '';
  if (holdTimer) clearInterval(holdTimer);
  holdTimer = null;
}

async function acquireHold(month) {
  const token = crypto.randomUUID();
  setStatus(statusEl, `Apartando un cupo de ${month}…`);
  const { data, error } = await client.rpc('reservar_cupo_temporal', { p_mes: month, p_token: token });
  if (error) { setStatus(statusEl, error.message, 'error'); await refreshCounts(); return; }
  holdToken = token;
  selectedMonth = month;
  holdEndsAt = Date.now() + 120000;
  document.querySelector('#dialog-month').textContent = month;
  form.reset();
  setStatus(formStatus, 'Tienes 2 minutos para completar y confirmar.');
  dialog.showModal();
  form.elements.nombre.focus();
  holdTimer = setInterval(() => {
    const remaining = Math.max(0, Math.ceil((holdEndsAt - Date.now()) / 1000));
    setStatus(formStatus, `Cupo apartado: ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')} restantes.`);
    if (remaining === 0) expireHold();
  }, 1000);
  await refreshCounts();
}

async function expireHold() {
  await releaseHold();
  selectedMonth = '';
  if (dialog.open) dialog.close();
  setStatus(statusEl, 'El tiempo para completar el formulario terminó. El cupo fue liberado.', 'error');
  await refreshCounts();
}

async function refreshCounts() {
  const { data, error } = await client.rpc('obtener_cupos_vacaciones');
  if (error) { setStatus(statusEl, `Error al cargar cupos: ${error.message}`, 'error'); return; }
  counts = Object.fromEntries(months.map(m => [m, 0]));
  (data || []).forEach(row => { if (months.includes(row.mes)) counts[row.mes] = Number(row.cantidad); });
  renderMonths();
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.reportValidity() || !selectedMonth) return;
  const values = Object.fromEntries(new FormData(form).entries());
  confirmButton.disabled = true;
  setStatus(formStatus, 'Guardando tu reserva…');
  const { data, error } = await client.rpc('confirmar_reserva_completa', {
    p_nombre: values.nombre,
    p_ci: values.ci,
    p_mes: selectedMonth,
    p_grado: values.grado,
    p_numero_escalafon: values.numero_escalafon,
    p_unidad_cargo: values.unidad_cargo,
    p_antiguedad_anios: Number(values.antiguedad_anios),
    p_dias_correspondientes: Number(values.dias_correspondientes),
    p_token: holdToken
  });
  await refreshCounts();
  confirmButton.disabled = false;
  if (error) { setStatus(formStatus, error.message, 'error'); return; }
  const month = selectedMonth;
  await releaseHold();
  selectedMonth = '';
  dialog.close();
  setStatus(statusEl, typeof data === 'string' ? data : `Reserva de ${month} confirmada.`, 'success');
});

document.querySelector('#close-dialog').addEventListener('click', async () => { await releaseHold(); selectedMonth = ''; dialog.close(); await refreshCounts(); });
dialog.addEventListener('click', async event => { if (event.target === dialog) { await releaseHold(); selectedMonth = ''; dialog.close(); await refreshCounts(); } });
dialog.addEventListener('cancel', async () => { await releaseHold(); selectedMonth = ''; await refreshCounts(); });

renderMonths();
if (!config.url || config.url.includes('PEGA_AQUI') || !config.publishableKey || config.publishableKey.includes('PEGA_AQUI')) {
  setStatus(statusEl, 'Falta configurar la API URL y la Publishable key en js/config.js.', 'error');
} else {
  client = createClient(config.url, config.publishableKey);
  refreshCounts();
  window.setInterval(refreshCounts, 5000);
}
