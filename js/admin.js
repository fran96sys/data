import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const cfg = window.SUPABASE_CONFIG || {};
const client = createClient(cfg.url, cfg.publishableKey);
const loginPanel = document.querySelector('#login-panel');
const dashboard = document.querySelector('#dashboard');
const loginStatus = document.querySelector('#login-status');
const dashStatus = document.querySelector('#dash-status');
const months = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre'];
let reservations = [];

function message(el, text, kind='') { el.textContent=text; el.className=`status ${kind}`; }
function showSignedIn(signedIn) { loginPanel.hidden=signedIn; dashboard.hidden=!signedIn; }
async function loadReservations() {
  message(dashStatus,'Cargando reservas…');
  const {data,error}=await client.rpc('admin_listar_reservas');
  if(error){message(dashStatus,`No se pudieron cargar: ${error.message}`,'error');return;}
  reservations=data||[];
  const body=document.querySelector('#rows');body.replaceChildren();
  reservations.forEach(r=>{
    const tr=document.createElement('tr');
    [r.grado,r.nombre,r.ci,r.numero_escalafon,r.unidad_cargo,r.antiguedad_anios,r.dias_correspondientes,r.mes,r.creado_en ? new Date(r.creado_en).toLocaleString('es') : ''].forEach(value=>{const td=document.createElement('td');td.textContent=value??'';tr.append(td);});
    body.append(tr);
  });
  document.querySelector('#empty').hidden=reservations.length>0;
  document.querySelector('#summary').textContent=`${reservations.length} reservas · ${new Set(reservations.map(r=>r.mes)).size} meses con reservas`;
  message(dashStatus,'');
}
async function syncSession(){const {data}=await client.auth.getSession();showSignedIn(Boolean(data.session));if(data.session)await loadReservations();}
document.querySelector('#login').addEventListener('click',async()=>{
  const email=document.querySelector('#email').value.trim(),password=document.querySelector('#password').value;
  if(!email||!password){message(loginStatus,'Escribe tu correo y contraseña.','error');return;}
  const {error}=await client.auth.signInWithPassword({email,password});
  if(error){message(loginStatus,error.message,'error');return;}
  message(loginStatus,'');await syncSession();
});
document.querySelector('#logout').addEventListener('click',async()=>{await client.auth.signOut();showSignedIn(false);});
document.querySelector('#pdf').addEventListener('click',async()=>{
  if(!reservations.length){message(dashStatus,'No hay reservas para incluir en el PDF.');return;}
  const {jsPDF}=await import('https://esm.sh/jspdf@2.5.2');
  const doc=new jsPDF({orientation:'landscape'});
  doc.setFontSize(18);doc.text('Reservas de vacaciones',14,18);
  doc.setFontSize(10);doc.text(`Total: ${reservations.length} reservas`,14,25);
  const cols=['Grado','Nombre y apellido','CI','N.º escalafón','Unidad/cargo','Años servicio','Días','Mes','Fecha'];
  const rows=reservations.map(r=>[r.grado,r.nombre,r.ci,r.numero_escalafon,r.unidad_cargo,r.antiguedad_anios,r.dias_correspondientes,r.mes,r.creado_en?new Date(r.creado_en).toLocaleString('es'):'']);
  if(doc.autoTable){doc.autoTable({head:[cols],body:rows,startY:31,styles:{fontSize:9}});}else{
    const {default: autoTable}=await import('https://esm.sh/jspdf-autotable@3.8.4');autoTable(doc,{head:[cols],body:rows,startY:31,styles:{fontSize:9}});
  }
  doc.save('reservas-vacaciones.pdf');
});
client.auth.onAuthStateChange((_event,session)=>{if(!session)showSignedIn(false);});
syncSession();
