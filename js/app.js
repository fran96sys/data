import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const config = window.SUPABASE_CONFIG || {};
const form = document.querySelector('#registro');
const status = document.querySelector('#status');
const save = document.querySelector('#save');
function message(text, kind = '') { status.textContent = text; status.className = `status ${kind}`; }

if (!config.url || !config.publishableKey || config.url.includes('PEGA_AQUI') || config.publishableKey.includes('PEGA_AQUI')) {
  message('Falta configurar la conexión.', 'error');
  save.disabled = true;
} else {
  const client = createClient(config.url, config.publishableKey);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = Object.fromEntries(new FormData(form));
    const texts = ['grado','nombre','ci','numero_escalafon','unidad_cargo'];
    if (texts.some(key => !values[key].trim())) { message('Completa todos los campos.', 'error'); return; }
    save.disabled = true;
    message('Guardando datos…');
    try {
      const { error } = await client.rpc('guardar_datos_personal', {
        p_grado: values.grado, p_nombre: values.nombre, p_ci: values.ci,
        p_numero_escalafon: values.numero_escalafon, p_unidad_cargo: values.unidad_cargo,
        p_antiguedad_anios: Number(values.antiguedad_anios),
        p_dias_correspondientes: Number(values.dias_correspondientes)
      });
      if (error) { message(error.message, 'error'); return; }
      form.reset();
      message('Datos guardados correctamente.', 'success');
    } catch { message('No se pudo conectar. Intenta nuevamente.', 'error'); }
    finally { save.disabled = false; }
  });
}
