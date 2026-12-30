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
async function loadLogoDataUrl(){const response=await fetch('logo-policia.png');const blob=await response.blob();return await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob);});}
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
  const logoData=await loadLogoDataUrl();
  doc.addImage(logoData,'PNG',14,8,19,19);
  doc.setFontSize(13);doc.setFont('helvetica','bold');doc.text('POLICIA BOLIVIANA',38,13);
  doc.setFontSize(9);doc.setFont('helvetica','normal');doc.text('DIRECCION NACIONAL DE TRANSITO - TRANSPORTE Y SEGURIDAD VIAL',38,19);
  doc.text('DIRECCION DEPARTAMENTAL DE TRANSITO TARIJA - BOLIVIA',38,24);
  doc.setFontSize(12);doc.setFont('helvetica','bold');doc.text('ANEXO 1 - PROGRAMACION DE VACACION ANUAL',14,35);
  const cols=['N','GRADO','NOMBRE Y APELLIDO','CEDULA DE IDENTIDAD','NRO. DE ESCALAFON','UNIDAD Y/O CARGO','ANTIGUEDAD / ANOS DE SERVICIO','DIAS CORRESPONDIENTES','MES DE PROGRAMACION VACACION ANUAL'];
  const rows=reservations.map((r,i)=>[i+1,r.grado,r.nombre,r.ci,r.numero_escalafon,r.unidad_cargo,r.antiguedad_anios,r.dias_correspondientes,r.mes]);
  const {default:autoTable}=await import('https://esm.sh/jspdf-autotable@3.8.4');
  autoTable(doc,{head:[cols],body:rows,startY:40,theme:'grid',styles:{fontSize:7,cellPadding:2,halign:'center',valign:'middle'},headStyles:{fillColor:[238,242,235],textColor:[20,35,25],fontStyle:'bold'},columnStyles:{0:{cellWidth:8},1:{cellWidth:18},2:{cellWidth:35},3:{cellWidth:23},4:{cellWidth:20},5:{cellWidth:31},6:{cellWidth:23},7:{cellWidth:21},8:{cellWidth:30}}});
  doc.save('programacion-vacacion-anual.pdf');
});

document.querySelector('#excel').addEventListener('click',async()=>{
  if(!reservations.length){message(dashStatus,'No hay reservas para incluir en el Excel.');return;}
  const ExcelJS=(await import('https://esm.sh/exceljs@4.4.0')).default;
  const workbook=new ExcelJS.Workbook();
  workbook.creator='Policia Boliviana - Transito Tarija';
  const sheet=workbook.addWorksheet('Programacion anual',{pageSetup:{orientation:'landscape',paperSize:9,fitToPage:true,fitToWidth:1,fitToHeight:0},views:[{state:'frozen',ySplit:6}]});
  const logoData=await loadLogoDataUrl();
  const logoId=workbook.addImage({base64:logoData,extension:'png'});
  sheet.addImage(logoId,'A1:B4');
  sheet.mergeCells('C1:I1');sheet.getCell('C1').value='POLICIA BOLIVIANA';
  sheet.mergeCells('C2:I2');sheet.getCell('C2').value='DIRECCION NACIONAL DE TRANSITO - TRANSPORTE Y SEGURIDAD VIAL';
  sheet.mergeCells('C3:I3');sheet.getCell('C3').value='DIRECCION DEPARTAMENTAL DE TRANSITO TARIJA - BOLIVIA';
  sheet.mergeCells('A5:I5');sheet.getCell('A5').value='ANEXO 1 - PROGRAMACION DE VACACION ANUAL';
  ['N','GRADO','NOMBRE Y APELLIDO','CEDULA DE IDENTIDAD','NRO. DE ESCALAFON','UNIDAD Y/O CARGO','ANTIGUEDAD / ANOS DE SERVICIO','DIAS CORRESPONDIENTES','MES DE PROGRAMACION VACACION ANUAL'].forEach((title,i)=>{sheet.getCell(6,i+1).value=title;});
  reservations.forEach((r,i)=>{
    [i+1,r.grado,r.nombre,r.ci,r.numero_escalafon,r.unidad_cargo,r.antiguedad_anios,r.dias_correspondientes,r.mes].forEach((value,j)=>{sheet.getCell(i+7,j+1).value=value??'';});
  });
  sheet.columns=[{width:6},{width:13},{width:30},{width:20},{width:18},{width:28},{width:23},{width:22},{width:30}];
  sheet.eachRow((row,rowNumber)=>{
    row.alignment={vertical:'middle',horizontal:rowNumber===6?'center':'left',wrapText:true};
    if(rowNumber===6){row.height=48;row.font={bold:true,size:9};row.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFE8EEE7'}};}
    else if(rowNumber>=7){row.height=26;row.font={size:10};}
    row.eachCell(cell=>{cell.border={top:{style:'thin',color:{argb:'FF69786B'}},left:{style:'thin',color:{argb:'FF69786B'}},bottom:{style:'thin',color:{argb:'FF69786B'}},right:{style:'thin',color:{argb:'FF69786B'}}};});
  });
  for(let i=1;i<=3;i++){sheet.getRow(i).height=20;sheet.getCell(`C${i}`).font={bold:i===1,size:i===1?14:10};}
  sheet.getRow(5).height=26;sheet.getCell('A5').font={bold:true,size:12};sheet.getCell('A5').alignment={vertical:'middle',horizontal:'center'};
  sheet.autoFilter={from:{row:6,column:1},to:{row:6,column:9}};
  const file=await workbook.xlsx.writeBuffer();
  const blob=new Blob([file],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='programacion-vacacion-anual.xlsx';link.click();URL.revokeObjectURL(link.href);
});
client.auth.onAuthStateChange((_event,session)=>{if(!session)showSignedIn(false);});
syncSession();
