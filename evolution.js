/* V73 · Respaldo local, archivo, apariencia y sincronización opcional. */
'use strict';
const EVO_PREF='mp73-prefs', EVO_SYNC='mp73-sync';
let evoPrefs={theme:'horizonte',compact:'auto'}, evoSync={}, evoDB, evoBackupTimer, evoSyncTimer, evoReady=false, evoArchiveJobs=Promise.resolve(), evoSyncBusy=false, evoConflict=false;
const evoClone=o=>JSON.parse(JSON.stringify(o));
const evoRunning=()=>S.total.started!=null||F.total.started!=null;
const evoIdle=()=>!evoRunning()&&!document.hidden&&!document.querySelector('dialog[open]')&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);
function evoGet(k,base){try{return {...base,...JSON.parse(localStorage.getItem(k)||'{}')}}catch(e){return base}}
function evoSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}
function evoApplyPrefs(){document.documentElement.dataset.theme=['horizonte','oceano','calido','bosque','noche'].includes(evoPrefs.theme)?evoPrefs.theme:'horizonte';document.documentElement.dataset.compact=['auto','on','off'].includes(evoPrefs.compact)?evoPrefs.compact:'auto';const meta=document.querySelector('meta[name=theme-color]');if(meta)meta.setAttribute('content',({horizonte:'#f1f3f8',oceano:'#eef3f8',calido:'#eee6d8',bosque:'#edf4ee',noche:'#14212d'})[document.documentElement.dataset.theme])}
function evoInit(){
  evoPrefs=evoGet(EVO_PREF,evoPrefs);if(!evoPrefs.horizon76){evoPrefs.previousTheme=evoPrefs.theme;evoPrefs.theme='horizonte';evoPrefs.horizon76=true;evoSet(EVO_PREF,evoPrefs)}evoSync=evoGet(EVO_SYNC,{});evoApplyPrefs();evoReady=true;
  evoSchedule();setInterval(()=>evoRunSync(),18000);
  window.addEventListener('online',()=>evoRunSync());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){evoSchedule();evoRunSync()}});
}
function evoOpen(){
  if(!evoDB)evoDB=new Promise((resolve,reject)=>{
    if(!window.indexedDB){reject(Error('El almacenamiento adicional no está disponible.'));return}
    const r=indexedDB.open('mi-presidencia-evolution',1);
    r.onupgradeneeded=()=>{for(const n of ['backups','archive'])if(!r.result.objectStoreNames.contains(n))r.result.createObjectStore(n,{keyPath:'id'})};
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Almacenamiento ocupado'));
  }).catch(e=>{evoDB=null;throw e});
  return evoDB;
}
async function evoTx(store,mode,fn){const db=await evoOpen();return new Promise((resolve,reject)=>{const tx=db.transaction(store,mode),s=tx.objectStore(store);let r;try{r=fn(s)}catch(e){reject(e);return}tx.oncomplete=()=>resolve(r?.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Operación interrumpida'))})}
const evoAll=s=>evoTx(s,'readonly',x=>x.getAll());
const evoPut=(s,x)=>evoTx(s,'readwrite',o=>o.put(x));
const evoDelete=(s,id)=>evoTx(s,'readwrite',o=>o.delete(id));
function evoState(){return evoClone({app:'mi-presidencia',version:3,semana:{...S,undo:null},finde:{...F,undo:null},hermanos:H,historial:HIST,programa:PROG,yo:YO,pro:proData()})}
function evoValidate(d){if(!d||d.app!=='mi-presidencia'||![2,3].includes(d.version)||!Array.isArray(d.semana?.parts)||!d.semana.parts.length||!Array.isArray(d.finde?.parts)||d.finde.parts.length!==2)throw Error('Copia de Mi Presidencia no válida');return d}
function evoRestore(d){evoValidate(d);S=cleanSemana(d.semana);F=cleanFinde(d.finde);H=cleanH(d.hermanos);HIST=cleanHist(d.historial);PROG=cleanProg(d.programa);YO=str(d.yo,120);if(d.pro)PRO75=proClean(d.pro);hzNewView();UI.open=null;UI.locked=evoRunning();if(smartLive(S))UI.view='semana';else if(smartLive(F))UI.view='finde';UI.showAll=false;UI.proDetail=false;save();nameList();render();wake()}
function evoBackupStatus(msg){const e=document.getElementById('evoStatus');if(e)e.textContent=msg}
async function evoBackup(reason='Guardado automático',snapshot=evoState(),force=false){
  try{
    const rows=(await evoAll('backups')).sort((a,b)=>b.at-a.at);
    const signature=JSON.stringify(snapshot);
    if(!force&&rows[0]&&JSON.stringify(rows[0].state)===signature)return true;
    const at=Date.now();await evoPut('backups',{id:at+'-'+Math.random().toString(36).slice(2,7),at,reason,protected:force,state:snapshot});
    for(const x of rows.filter(x=>!!x.protected===force).slice(11))await evoDelete('backups',x.id);
    evoBackupStatus('Copia local: '+new Date(at).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}));return true;
  }catch(e){evoBackupStatus('Copia adicional no disponible');return false}
}
function evoSchedule(){if(!evoReady)return;clearTimeout(evoBackupTimer);evoBackupTimer=setTimeout(()=>evoBackup(),900);clearTimeout(evoSyncTimer);evoSyncTimer=setTimeout(()=>evoRunSync(),2500)}
function evoProtect(reason){if(!evoReady)return;void evoBackup(reason,evoState(),true)}
function evoArchive(m,reason){
  if(!m||(!meetingStarted(m)&&!m.week&&!m.wtWeek&&!hasNames(m)&&!m.smart?.notes&&!m.parts.some(p=>p.notes||p.review||p.announcements||p.nextMeeting||p.theme||p.lessonText||p.chips?.length||p.ink?.length)))return Promise.resolve();
  const type=m===F?'finde':'semana',at=Date.now(),week=(type==='finde'?m.wtWeek:m.week)||mondayISO(),data=evoClone({...m,undo:null});
  const freeze=t=>{if(t?.started!=null){t.elapsed=(t.elapsed||0)+Math.max(0,at-t.started);t.started=null}};freeze(data.total);for(const p of data.parts){freeze(p.t);freeze(p.c)}
  const id=type+':'+week+':'+(m.endedAt||m.total.started||'preparacion');
  evoArchiveJobs=evoArchiveJobs.then(async()=>{const old=(await evoAll('archive')).find(x=>x.id===id);if(old?.reason==='Finalizada'&&reason!=='Finalizada')return;await evoPut('archive',{id,type,week,at,reason,data})}).catch(()=>evoBackupStatus('No se pudo guardar el historial'));
  return evoArchiveJobs;
}
async function evoFull(){await evoArchiveJobs;const d=evoState();d.archive=await evoAll('archive');return d}
async function evoMergeArchive(rows){if(!Array.isArray(rows))return;const old=new Map((await evoAll('archive')).map(x=>[x.id,x]));for(const x of rows.slice(-500)){if(!x||typeof x.id!=='string'||x.id.length>120||!['semana','finde'].includes(x.type)||!/^\d{4}-\d{2}-\d{2}$/.test(x.week)||!Array.isArray(x.data?.parts)||!Number.isFinite(x.at))continue;if(!old.has(x.id)||old.get(x.id).at<x.at){const data=x.type==='finde'?cleanFinde(x.data):cleanSemana(x.data);await evoPut('archive',{id:x.id,type:x.type,week:x.week,at:x.at,reason:str(x.reason,100),data})}}}
async function evoDownload(){
  try{const d=await evoFull();d.exported=new Date().toISOString();const blob=new Blob([JSON.stringify(d)],{type:'application/json'}),name='Mi-Presidencia-completa-'+todayISO()+'.json',file=new File([blob],name,{type:'application/json'});if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'Copia completa Mi Presidencia'});return}catch(e){if(e.name==='AbortError')return}}const url=URL.createObjectURL(blob),a=h('a',{href:url,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}catch(e){toast('No se pudo exportar la copia: '+e.message)}
}
function evoImport(){if(evoRunning())return toast('Finaliza la reunión antes de restaurar.');const input=h('input',{type:'file',accept:'.json,application/json'});input.onchange=async()=>{try{const f=input.files[0];if(!f)return;if(f.size>30e6)throw Error('Archivo demasiado grande');const d=evoValidate(JSON.parse(await f.text()));if(evoRunning()||!confirm('¿Restaurar esta copia? La preparación de este dispositivo se sustituirá.'))return;if(!await evoBackup('Antes de restaurar',evoState(),true))throw Error('No se ha podido guardar la copia previa');await evoMergeArchive(d.archive);if(evoRunning())throw Error('Hay una reunión en marcha');evoRestore(d);toast('Copia restaurada.')}catch(e){toast(e.message)}};input.click()}
function evoDate(t){return new Date(t).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'})}
async function evoBackups(){
  const list=h('div',{class:'evo-list'},'Cargando…'),d=dialog('Copias y recuperación',h('div',{},h('p',{class:'hint'},'Se guardan hasta 12 copias recientes y 12 copias de protección antes de cambios importantes. Exporta una copia completa para protegerte si se borran los datos de Safari.'),h('div',{class:'evo-buttons'},h('button',{class:'btn start',onclick:evoDownload},'Exportar copia completa'),h('button',{class:'mini',onclick:()=>{d.close();evoImport()}},'Importar copia completa')),list));
  try{const rows=(await evoAll('backups')).sort((a,b)=>b.at-a.at);list.replaceChildren(...rows.map(x=>h('div',{class:'evo-list-row'},h('div',{},h('b',{},evoDate(x.at)),h('small',{},x.reason)),h('button',{class:'mini',onclick:async()=>{if(evoRunning())return toast('Finaliza la reunión antes de restaurar.');if(!confirm('¿Recuperar la preparación y los tiempos de esta copia?'))return;if(!await evoBackup('Antes de recuperar',evoState(),true))return toast('No se pudo crear una copia previa.');if(evoRunning())return;d.close();evoRestore(x.state);toast('Copia recuperada.')}},'Recuperar'))));if(!rows.length)list.textContent='Todavía no hay copias.'}catch(e){list.textContent='Almacenamiento local adicional no disponible.'}
}
async function evoHistory(){
  const list=h('div',{class:'evo-list'},'Cargando…'),filter=h('select',{class:'select'},h('option',{value:'all'},'Todas'),h('option',{value:'semana'},'Entre semana'),h('option',{value:'finde'},'Fin de semana'));
  const d=dialog('Historial de presidencias',h('div',{},filter,list));
  try{await evoArchiveJobs;const rows=(await evoAll('archive')).sort((a,b)=>b.at-a.at);
    function paint(){const filtered=rows.filter(x=>filter.value==='all'||filter.value===x.type);list.replaceChildren(...filtered.map(x=>h('button',{type:'button',class:'evo-list-row history-row',onclick:()=>{d.close();evoHistoryDetail(x)}},h('div',{},h('b',{},(x.type==='finde'?'Fin de semana':'Entre semana')+' · '+shortDate(x.week)),h('small',{},(x.data.meeting?.chairman||'Sin presidente')+' · '+x.reason)),h('strong',{},fmt(x.data.total?.elapsed||0),' ›'))));if(!filtered.length)list.textContent='Aún no hay reuniones archivadas.'}
    filter.onchange=paint;paint();
  }catch(e){list.textContent='No se pudo abrir el historial.'}
}
function evoHistoryDetail(x){
  const m=x.data,content=h('div',{},h('p',{class:'hint'},evoDate(x.at)+' · '+x.reason),h('p',{class:'big-total'},'Total '+fmt(m.total?.elapsed||0)),h('p',{},'Presidente: '+(m.meeting?.chairman||'—')));
  if(m.smart?.incidents?.length)content.append(h('details',{class:'archive-part'},h('summary',{},'Imprevistos registrados'),...m.smart.incidents.map(x=>h('p',{},x.type+' · '+x.text))));
  if(m.smart?.notes)content.append(h('section',{class:'smart-conclusion-bloc'},h('b',{},'Bloc del presidente'),h('p',{class:'archive-note'},m.smart.notes)));
  for(const p of m.parts){const info=h('details',{class:'archive-part'},h('summary',{},p.title+' · '+(p.proSkipped?'Omitida':fmt(p.t?.elapsed||0))+(p.c?.elapsed?' + consejo '+fmt(p.c.elapsed):'')),h('p',{},[p.person,p.companion,p.reader].filter(Boolean).join(' · ')));for(const [k,l] of Object.entries({theme:'Tema',notes:'Notas',review:'Repaso',nextMeeting:'Próxima reunión',announcements:'Anuncios',lesson:'Lección',lessonText:'Texto de la lección'}))if(p[k])info.append(h('b',{},l),h('p',{class:'archive-note'},p[k]));if(p.chips?.length)info.append(h('p',{},p.chips.join(' · ')));if(p.ink?.length){const c=h('canvas',{width:600,height:240,class:'archive-ink'});const ctx=c.getContext('2d');if(ctx){ctx.strokeStyle='#24332f';ctx.lineWidth=2;for(const stroke of p.ink){ctx.beginPath();stroke.forEach(([a,b],i)=>i?ctx.lineTo(a*600,b*240):ctx.moveTo(a*600,b*240));ctx.stroke()}}info.append(c)}content.append(info)}
  const d=dialog('Reunión archivada',content,[h('button',{class:'mini',onclick:()=>{d.close();evoHistory()}},'Volver al historial')]);
}
function evoAppearance(){
  const themes=h('div',{class:'theme-grid'}),compact=h('select',{class:'select'},...['auto','on','off'].map((v,i)=>h('option',{value:v},['Automático según el espacio','Siempre compacto','Normal'][i])));compact.value=evoPrefs.compact;
  for(const [v,label] of [['horizonte','Horizonte'],['oceano','Océano'],['calido','Clásico cálido'],['bosque','Bosque'],['noche','Noche']])themes.append(h('button',{class:'theme-choice '+v,'aria-pressed':String(evoPrefs.theme===v),onclick:()=>{evoPrefs.theme=v;evoSet(EVO_PREF,evoPrefs);evoApplyPrefs();for(const b of themes.children)b.setAttribute('aria-pressed',String(b.classList.contains(v)))}},h('span',{class:'theme-swatch'}),label));
  compact.onchange=()=>{evoPrefs.compact=compact.value;evoSet(EVO_PREF,evoPrefs);evoApplyPrefs()};
  dialog('Apariencia',h('div',{},themes,h('label',{class:'field'},h('small',{},'Vista para pantalla dividida'),compact),h('p',{class:'hint'},'El modo compacto se adapta al espacio disponible al usar JW Library en otra ventana.')));
}
function evoDashboard(){
  const m=M();if(meetingStarted(m)||m.endedAt)return null;
  const steps=prepSteps(),n=steps.filter(x=>x.done).length,np=UI.view==='semana'?nextPresidency():null;
  const days=np?Math.max(0,Math.round((new Date(np.week+'T12:00:00')-new Date(todayISO()+'T12:00:00'))/864e5)):null;
  const title=UI.view==='finde'?'Fin de semana':np?(days===0||np.week===mondayISO()?'Esta semana presides tú':'Tu próxima presidencia'):'Tu próxima reunión';
  const subtitle=np?np.label.split(' · ')[0]+(np.week===mondayISO()?'':' · en '+days+' días (inicio de semana)'):UI.view==='semana'?(S.label||'Carga el programa de la congregación'):(F.wtWeek?'Semana del '+shortDate(F.wtWeek):'Prepara el discurso y La Atalaya');
  return h('section',{class:'evo-hero'},h('div',{class:'hero-top'},h('div',{},h('small',{},'MI PRESIDENCIA'),h('h1',{},title),h('p',{},subtitle)),h('div',{class:'hero-ring',style:'--progress:'+n/steps.length*100+'%'},h('strong',{},n+'/'+steps.length),h('small',{},'listos'))),h('button',{class:'smart-hero-action',onclick:smartContinue},n===steps.length?'✓ Preparación lista':'Continuar preparación'),h('div',{class:'hero-tools'},h('button',{onclick:proCalendar},'Calendario'),h('button',{onclick:()=>proLibrary()},'Biblioteca'),h('button',{onclick:evoHistory},'Historial')),h('small',{id:'evoStatus',class:'evo-status'},evoSync.enabled?'Sincronización configurada':'Guardado en este dispositivo'));
}
/* Sincronización privada. El servidor solo recibe un identificador derivado y texto cifrado.
   Las revisiones protegen los cambios simultáneos; nunca se sincroniza una reunión en marcha. */
const evoEncode=new TextEncoder(),evoDecode=new TextDecoder();
const evoHex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const evoHash=async s=>evoHex(await crypto.subtle.digest('SHA-256',evoEncode.encode(s)));
const evoB64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
const evoUnB64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function evoKeys(secret){return {room:await evoHash('mi-presidencia-room:'+secret),key:await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',evoEncode.encode('mi-presidencia-key:'+secret)),{name:'AES-GCM'},false,['encrypt','decrypt'])}}
async function evoEncrypt(d,key){const iv=crypto.getRandomValues(new Uint8Array(12));const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,evoEncode.encode(JSON.stringify(d)));return {iv:evoB64(iv),data:evoB64(new Uint8Array(data))}}
async function evoDecrypt(d,key){if(!d||typeof d.iv!=='string'||typeof d.data!=='string')throw Error('Datos remotos no válidos');return evoValidate(JSON.parse(evoDecode.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:evoUnB64(d.iv)},key,evoUnB64(d.data)))))}
async function evoRPC(config,name,args){const url=new URL(config.url);if(url.protocol!=='https:'||!url.hostname.endsWith('.supabase.co')||url.username||url.password)throw Error('URL de Supabase no válida');const r=await fetch(url.origin+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:config.anon,'Content-Type':'application/json',...(config.anon.startsWith('eyJ')?{Authorization:'Bearer '+config.anon}:{})},body:JSON.stringify(args),signal:AbortSignal.timeout?AbortSignal.timeout(15000):undefined});if(!r.ok)throw Error('Servicio de sincronización no disponible ('+r.status+')');return r.json()}
async function evoSignature(d){const sorted={...d,archive:[...(d.archive||[])].sort((a,b)=>a.id.localeCompare(b.id))};return evoHash(JSON.stringify(sorted))}
async function evoRunSync(mode='auto'){
  if(!evoSync.enabled||evoSyncBusy||!evoIdle()||!navigator.onLine||(evoConflict&&mode==='auto'))return;
  evoSyncBusy=true;
  const config={...evoSync};
  try{
    const keys=await evoKeys(config.secret),local=await evoFull(),signature=await evoSignature(local);
    const remote=await evoRPC(config,'mp_pull',{p_room:keys.room});const revision=Number(remote?.revision||0);
    if(!evoIdle()||evoSync.secret!==config.secret||!evoSync.enabled)return;
    const latest=await evoSignature(await evoFull());if(latest!==signature)return;
    const dirty=!config.hash||signature!==config.hash,changed=revision!==Number(config.revision||0);
    if(mode==='pull'&&!remote?.payload){evoConflict=true;toast('Todavía no hay datos en el otro dispositivo. Publica primero desde el aparato de origen.');return}
    if(remote?.payload&&(mode==='pull'||(!dirty&&changed))){
      const data=await evoDecrypt(remote.payload,keys.key);
      if(!await evoBackup('Antes de sincronizar',local,true))throw Error('No se pudo guardar una copia local previa');
      if(!evoIdle()||evoSync.secret!==config.secret||await evoSignature(await evoFull())!==signature)return;
      await evoMergeArchive(data.archive);
      if(!evoIdle()||evoSync.secret!==config.secret||!evoSync.enabled||await evoSignature({...await evoFull(),archive:local.archive})!==signature)return;
      evoRestore(data);evoSync.revision=revision;evoSync.hash=await evoSignature({...evoState(),archive:data.archive||[]});
    }else if(mode==='push'||(dirty&&!changed)||(!revision&&!remote?.payload)){
      const payload=await evoEncrypt(local,keys.key);
      if(!evoIdle()||evoSync.secret!==config.secret||await evoSignature(await evoFull())!==signature)return;
      const result=await evoRPC(config,'mp_push',{p_room:keys.room,p_expected:revision,p_payload:payload});
      if(Number(result)<0){evoConflict=true;evoBackupStatus('Cambios en ambos dispositivos · revisar');return}
      if(evoSync.secret!==config.secret||!evoSync.enabled)return;
      evoSync.revision=Number(result);evoSync.hash=signature;
    }else if(changed&&dirty){evoConflict=true;evoBackupStatus('Cambios en ambos dispositivos · revisar');return}
    
    evoConflict=false;evoSync.last=Date.now();evoSet(EVO_SYNC,evoSync);evoBackupStatus('Sincronizado · '+new Date(evoSync.last).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}));
  }catch(e){evoBackupStatus('Sincronización pendiente · datos locales seguros');if(mode!=='auto')toast(e.message)}
  finally{evoSyncBusy=false}
}
function evoSyncDialog(){
  if(!window.crypto?.subtle)return toast('La sincronización requiere HTTPS.');
  const url=h('input',{class:'select',type:'url',placeholder:'https://tu-proyecto.supabase.co',value:evoSync.url||''}),anon=h('textarea',{class:'select',rows:2,placeholder:'Clave pública anon o publishable (nunca service_role)'}),secret=h('input',{class:'select',type:'password',placeholder:'Código privado de vinculación',value:evoSync.secret||''});
  anon.value=evoSync.anon||'';
  const create=h('button',{class:'mini',onclick:()=>{secret.value=evoHex(crypto.getRandomValues(new Uint8Array(32)));secret.type='text'}},'Generar código privado');
  const reveal=h('button',{class:'mini',onclick:()=>{secret.type=secret.type==='password'?'text':'password'}},'Mostrar / ocultar código');
  const status=h('p',{class:'hint'},evoConflict?'Hay cambios en los dos dispositivos. Elige cuál conservar.':evoSync.last?'Última sincronización: '+evoDate(evoSync.last):'La sincronización necesita configurar una vez tu propio proyecto Supabase. Los datos se cifran en este dispositivo.');
  const saveConfig=()=>{try{const u=new URL(url.value.trim());if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co')||u.username||u.password||!anon.value.trim()||!/^[a-f0-9]{64}$/i.test(secret.value.trim()))throw Error('Completa URL HTTPS, clave pública y código de 64 caracteres.');const same=evoSync.url===u.origin&&evoSync.secret===secret.value.trim().toLowerCase();evoSync={...(same?evoSync:{}),enabled:true,url:u.origin,anon:anon.value.trim(),secret:secret.value.trim().toLowerCase()};if(!evoSet(EVO_SYNC,evoSync))throw Error('No se pudo guardar la configuración');return true}catch(e){status.textContent=e.message;return false}};
  const run=mode=>{if(evoRunning()){status.textContent='Finaliza la reunión antes de sincronizar.';return}if(!saveConfig())return;if(mode==='push'&&!confirm('¿Publicar los datos de este dispositivo y sustituir la copia remota?'))return;if(mode==='pull'&&!confirm('¿Recibir la copia remota y sustituir la preparación local? Se guardará una copia previa.'))return;d.close();setTimeout(()=>evoRunSync(mode),100)};
  const d=dialog('Sincronizar iPhone y iPad',h('div',{},status,h('label',{class:'field'},h('small',{},'URL del proyecto'),url),h('label',{class:'field'},h('small',{},'Clave pública de Supabase'),anon),h('label',{class:'field'},h('small',{},'Código de vinculación (mismo en los dos dispositivos)'),secret),h('div',{class:'evo-buttons'},create,reveal),h('p',{class:'hint'},'Primer dispositivo: publicar. Segundo dispositivo: introducir los mismos datos y recibir. Después se sincroniza al abrir o modificar la preparación, fuera de una reunión.'),h('div',{class:'evo-buttons'},h('button',{class:'btn start',onclick:()=>run('push')},'Publicar este dispositivo'),h('button',{class:'btn ghost',onclick:()=>run('pull')},'Recibir del otro'),h('button',{class:'mini',onclick:()=>run('auto')},'Activar / comprobar'),h('button',{class:'mini',onclick:()=>{evoSync.enabled=false;evoSet(EVO_SYNC,evoSync);evoConflict=false;d.close();toast('Sincronización desactivada.')}},'Desactivar'))));
}
