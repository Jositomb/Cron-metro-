/* V74 Smart — preparación asistida, control y lectura durante la presidencia. */
'use strict';
function smartNumber(n,fallback,max=30){if(n==null||n===''||!Number.isFinite(Number(n)))return fallback;return Math.max(0,Math.min(max,Number(n)))}
function smartMap(o,limit=200){const out=Object.create(null);if(o&&typeof o==='object')for(const [k,v] of Object.entries(o).slice(0,limit))if(k.length<160&&!['__proto__','constructor','prototype'].includes(k)&&typeof v==='string')out[k]=v.slice(0,4000);return out}
function smartClean(d){d=d&&typeof d==='object'?d:{};return {
  notes:str(d.notes,16000),reviewed:!!d.reviewed,manualProgram:!!d.manualProgram,
  confirmed:smartMap(d.confirmed),messages:smartMap(d.messages),templates:smartMap(d.templates,20),
  opening:smartNumber(d.opening,5),middle:smartNumber(d.middle,3),closing:smartNumber(d.closing,4),transition:smartNumber(d.transition,0,5),
  edge:Number.isFinite(d.edge)?Math.max(0,d.edge):0,
  direct:!!d.direct,incidents:proIncidents(d.incidents)
}}
function smartData(m=M()){if(!m.smart)m.smart=smartClean();return m.smart}
const smartLive=m=>m.total.started!=null&&!m.endedAt;
const smartAnyLive=()=>smartLive(S)||smartLive(F);
function smartEditAllowed(){if(smartAnyLive()){toast('Protección activa: termina la reunión antes de modificar la preparación.');return false}if(UI.locked){if(!confirm('¿Desbloquear la preparación?'))return false;UI.locked=false;save();render()}return true}
function smartEdge(m){smartData(m).edge=Math.max(0,val(m.total))}
function smartResetClock(m){const d=smartData(m);d.edge=0;d.direct=false}
function smartConfirmed(key,name){return !!name&&avisado(key,name)&&smartData().confirmed[key]===name.trim()}
function smartStatus(key,name){return smartConfirmed(key,name)?'confirmed':avisado(key,name)?'sent':'pending'}
function smartSetStatus(key,name,status){const m=M(),d=smartData(m),n=name.trim();if(smartAnyLive())return toast('Los avisos se gestionan antes de la reunión.');if(status==='pending'){delete m.avisos[key];delete d.confirmed[key]}else{m.avisos[key]=n;if(status==='confirmed')d.confirmed[key]=n;else delete d.confirmed[key]}save();render()}
function smartRole(key){if(key==='next:speaker')return 'speaker';if(key==='m:chairman')return 'chair';if(key.includes('Prayer'))return 'prayer';if(key.endsWith(':companion'))return 'companion';if(key.endsWith(':reader'))return 'reader';return 'part'}
function smartMessage(key,name){const d=smartData(),base=messageFor(key,name),stored=d.messages[key+'|'+name.trim()];if(stored!=null)return stored;const template=d.templates[smartRole(key)];return template?template.replaceAll('{mensaje}',base).replaceAll('{nombre}',name.trim().split(/\s+/)[0]).replaceAll('{nombreCompleto}',name.trim()):base}
function smartOpenWhatsApp(phone,text){const num=waNumber(phone)||'';const url='https://wa.me/'+num+'?text='+encodeURIComponent(text);const opened=window.open(url,'_blank');if(opened){try{opened.opener=null}catch(e){}}else location.href=url}
function smartNotice(key,name,after=()=>{}){
  if(smartAnyLive())return toast('Los avisos se gestionan antes de la reunión.');
  if(UI.locked&&!smartEditAllowed())return;
  const d=smartData(),role=smartRole(key),templateKey=key+'|'+name.trim();
  const status=h('p',{class:'smart-state'},smartStatus(key,name)==='confirmed'?'✓ Confirmado por el participante':smartStatus(key,name)==='sent'?'Avisado, pendiente de confirmación':'Pendiente de enviar');
  const msg=h('textarea',{class:'select smart-message',rows:5,'aria-label':'Mensaje para WhatsApp'});msg.value=smartMessage(key,name);
  const phone=h('input',{class:'select',type:'tel',inputmode:'tel',placeholder:'Opcional: elegir contacto en WhatsApp',value:hermano(name)?.phone||''});
  const template=h('textarea',{class:'select',rows:3,placeholder:'{mensaje} ¿Me confirmas, por favor?'});template.value=d.templates[role]||'';
  const keep=()=>{d.messages[templateKey]=msg.value.slice(0,4000);if(phone.value.trim())addHermano(name,phone.value);save()};
  const apply=h('button',{class:'mini',onclick:()=>{d.templates[role]=template.value.slice(0,4000);delete d.messages[templateKey];msg.value=smartMessage(key,name);save();toast('Plantilla aplicada para este tipo de asignación.')}},'Guardar y aplicar plantilla');
  let dialogEl;
  const set=s=>{keep();smartSetStatus(key,name,s);dialogEl.close();after()};
  dialogEl=dialog('Aviso · '+name,h('div',{},status,h('label',{class:'field'},h('small',{},'Teléfono'),phone),h('label',{class:'field'},h('small',{},'Mensaje editable'),msg),
    h('button',{class:'btn start smart-wide',onclick:()=>{keep();smartOpenWhatsApp(phone.value,msg.value);status.textContent='WhatsApp abierto. Marca Avisado solo después de enviarlo.'}},'Abrir WhatsApp'),
    h('div',{class:'smart-notice-actions'},h('button',{class:'mini',onclick:()=>set('sent')},'✓ Marcar avisado'),h('button',{class:'mini smart-confirm',onclick:()=>set('confirmed')},'✓ Confirmado'),h('button',{class:'mini',onclick:()=>set('pending')},'Dejar pendiente')),
    h('details',{class:'smart-details'},h('summary',{},'Personalizar mensajes de este tipo'),h('p',{class:'hint'},'Usa {mensaje} para incluir el aviso original, {nombre} o {nombreCompleto}.'),template,apply)));
}
function smartNotices(){
  const list=h('div',{class:'smart-avisos'}),filter=h('select',{class:'select'},...['all','pending','sent','confirmed'].map((v,i)=>h('option',{value:v},['Todos','Pendientes','Avisados','Confirmados'][i]))),stats=h('p',{class:'hint'});
  const paint=()=>{const p=people(),count=s=>p.filter(x=>smartStatus(x.key,x.name)===s).length;stats.textContent=count('pending')+' pendientes · '+count('sent')+' avisados · '+count('confirmed')+' confirmados';list.replaceChildren(...p.filter(x=>filter.value==='all'||smartStatus(x.key,x.name)===filter.value).map(x=>{
    const state=smartStatus(x.key,x.name),label=state==='confirmed'?'Confirmado':state==='sent'?'Avisado':'Pendiente';
    return h('button',{class:'smart-notice-row',type:'button',onclick:()=>{d.close();smartNotice(x.key,x.name,smartNotices)}},h('div',{},h('b',{class:'red'},x.name),h('small',{},x.role)),h('span',{class:'smart-pill '+state},label+' ›'))
  }));if(!list.children.length)list.textContent='No hay participantes en este estado.'};
  filter.onchange=paint;const d=dialog('Avisos a participantes',h('div',{},stats,filter,list));paint();
}
function smartQuickNotes(){const m=M(),n=smartData(m),area=h('textarea',{class:'select smart-note-area',rows:7,placeholder:'Ideas, recordatorios y detalles que quieras mencionar al final…'});area.value=n.notes;area.addEventListener('input',()=>{n.notes=area.value.slice(0,16000);save()});
  const status=h('p',{class:'hint'},'Guardado automático. Los cronómetros continúan en marcha.');
  const dlg=dialog('Bloc del presidente',h('div',{},status,area,h('div',{class:'smart-note-actions'},h('button',{class:'mini',onclick:()=>{const p=running(m)||inCounsel(m)||pendingCounsel(m)||m.parts.find(p=>p.id===UI.open);if(!p)return toast('Selecciona una asignación.');const line=(n.notes?'\n':'')+'• '+p.title+': ';n.notes=(n.notes+line).slice(0,16000);area.value=n.notes;area.focus();save()}},'Añadir parte actual'),h('button',{class:'mini',onclick:()=>{if(!confirm('¿Vaciar el bloc de esta reunión?'))return;evoProtect('Antes de vaciar bloc');n.notes='';area.value='';save()}},'Vaciar'))));dlg.addEventListener('close',()=>render());
}
function smartRead(p){
  const m=M(),source=p||running(m)||inCounsel(m)||pendingCounsel(m)||nextPart(m);if(!source)return toast('No hay asignación para leer.');
  const fieldset=h('div',{class:'smart-reading-text'}),texts=[];
  if(source.kind==='conclusion'){for(const [k,t] of [['review','Repaso'],['nextMeeting','Próxima reunión'],['announcements','Anuncios'],['notes','Notas']])if(source[k])texts.push([t,source[k]]);if(smartData(m).notes)texts.push(['Bloc del presidente',smartData(m).notes])}
  else {if(source.notes)texts.push(['Presentación',source.notes]);if(source.theme)texts.push(['Tema',source.theme]);if(!source.notes&&source.guideText)texts.push(['Guía',source.guideText])}
  fieldset.append(...(texts.length?texts.map(([label,txt])=>h('section',{},h('h3',{},label),h('p',{},txt))):[h('p',{class:'hint'},'No hay notas escritas para esta parte.')]));
  const clock=h('div',{class:'smart-read-clock',id:'smartReadClock'},'00:00'),label=h('span',{id:'smartReadLabel'},'Tiempo total'),size=h('input',{type:'range',min:18,max:44,step:2,value:28,'aria-label':'Tamaño del texto'});
  size.addEventListener('input',()=>fieldset.style.fontSize=size.value+'px');
  const d=dialog('Lectura',h('div',{class:'smart-reading'},h('div',{class:'smart-read-top'},h('div',{},h('b',{},source.title),who(source)?h('p',{class:'name'},who(source)):null),h('div',{class:'smart-read-time'},label,clock)),h('label',{class:'smart-font'},'Tamaño de letra',size),fieldset),[]);
  d.classList.add('smart-reading-dialog');smartTick(m);
}
function smartNextCard(m,p){const i=m.parts.indexOf(p),n=m.parts.slice(i+1).find(x=>!x.t.done);if(!n)return null;
  let notes=n.notes||'';if(n.kind==='conclusion')notes=[n.review,n.nextMeeting,n.announcements,smartData(m).notes].filter(Boolean).join('\n\n');
  return h('section',{class:'next smart-next'},h('small',{},'A continuación'),h('b',{},numbered(m,n)),who(n)?h('span',{class:'name'},who(n)):null,
    notes?h('p',{class:'smart-preview'},notes):null,h('button',{class:'mini',onclick:()=>smartRead(n)},'Leer presentación'));
}
function smartFocus(label,part){
  if(part)openPart(part);else {hzProgram();hzDataOpen=true;UI.open=null;render()}
  requestAnimationFrame(()=>{const root=part?document.getElementById('open'):document.querySelector('.meeting');if(!root)return;const field=[...root.querySelectorAll('label.field')].find(x=>x.querySelector('small')?.textContent.trim()===label);const input=field?.querySelector('input,textarea');if(input){input.scrollIntoView({block:'center'});input.focus()}});
}
function smartMissing(m=M()){
  const names=[],songs=[],other=[];const mt=m.meeting;
  const addM=(key,label)=>{if(!String(mt[key]||'').trim())names.push({label,go:()=>smartFocus(label)})};
  const addS=(key,label)=>{if(!String(mt[key]||'').trim())songs.push({label,go:()=>smartFocus(label)})};
  addM('chairman','Presidente');addM('openingPrayer','Oración inicial');addM('closingPrayer','Oración final');
  addS('openingSong','Canción inicial');addS('closingSong','Canción final');
  if(m===S)addS('middleSong','Canción intermedia');
  for(const p of m.parts){
    if(['opening','conclusion'].includes(p.kind))continue;
    const go=()=>openPart(p);
    if(!p.person)names.push({label:p.title+' · participante',go:()=>smartFocus(PERSON_LABEL[p.kind]||'Participante',p)});
    if(p.kind==='student'&&!p.companion)names.push({label:p.title+' · acompañante',go:()=>smartFocus('Acompañante',p)});
    if(['wt','study'].includes(p.kind)&&!p.reader)names.push({label:p.title+' · lector',go:()=>smartFocus('Lector',p)});
    if(m===F){if(!p.theme)other.push({label:p.title+' · tema',go:()=>smartFocus('Tema',p)});if(p.kind==='wt'&&!p.song)songs.push({label:'Canción de La Atalaya',go:()=>smartFocus('Canción',p)})}
  }
  return {names,songs,other};
}
function smartPrepSteps(){
  const m=M(),d=smartData(m),miss=smartMissing(m),pending=people().filter(x=>!avisado(x.key,x.name));
  const loaded=d.manualProgram||(m===S?!!m.week:!!m.wtWeek||!!m.parts[1]?.theme);
  const c=m.parts.find(x=>x.kind==='conclusion');
  const reviewDone=d.reviewed;
  const wrap=fn=>()=>{if(smartEditAllowed())fn()};
  return [
    {label:m===S?'Programa':'La Atalaya',done:loaded,sub:loaded?'Cargado / revisado':'Cargar o revisar',go:wrap(smartProgramReview)},
    {label:'Nombres y canciones',done:!miss.names.length&&!miss.songs.length&&!miss.other.length,sub:miss.names.length+miss.songs.length+miss.other.length?(miss.names.length+miss.songs.length+miss.other.length)+' pendientes':'Completos',go:wrap(smartMissingDialog)},
    {label:'Avisos',done:people().length>0&&!pending.length,sub:pending.length?pending.length+' por avisar':people().length?'Todos avisados':'Sin nombres',go:smartNotices},
    {label:'Notas y anuncios',done:reviewDone,sub:reviewDone?'Revisados':'Revisar preparación',go:wrap(smartReviewNotes)}
  ];
}
function smartProgramReview(){const m=M(),d=smartData(m);const pop=dialog('Programa',h('div',{},h('p',{class:'hint'},'Carga el programa o revisa que las asignaciones actuales sean correctas.'),h('button',{class:'btn start smart-wide',onclick:()=>{pop.close();m===S?showGuide():showWT()}},m===S?'Cargar la guía':'Cargar La Atalaya'),h('button',{class:'mini smart-wide',onclick:()=>{d.manualProgram=true;save();pop.close();render();toast('Programa marcado como revisado.')}},'El programa actual es correcto')))}
function smartMissingDialog(){
  const miss=smartMissing(),all=[...miss.names,...miss.songs,...miss.other],list=h('div',{class:'smart-avisos'});
  const d=dialog('Datos pendientes',h('div',{},h('p',{class:'hint'},all.length?all.length+' datos por completar. Toca uno para editarlo.':'Todos los datos esenciales están anotados.'),list));
  for(const x of all)list.append(h('button',{class:'smart-notice-row',onclick:()=>{d.close();x.go()}},x.label,' ›'));
}
function smartReviewNotes(){
  const m=M(),x=m.parts.find(p=>p.kind==='opening')||m.parts[0],c=m.parts.find(p=>p.kind==='conclusion'),d=smartData(m);
  const p=dialog('Revisar notas y anuncios',h('div',{},h('p',{class:'hint'},'Revisa la introducción y la conclusión. No es obligatorio escribir notas si no las necesitas.'),h('div',{class:'smart-avisos'},h('button',{class:'smart-notice-row',onclick:()=>{p.close();openPart(x)}},m===S?'Introducción ›':'Discurso público ›'),h('button',{class:'smart-notice-row',onclick:()=>{p.close();openPart(c||m.parts[0])}},m===S?'Conclusión y anuncios ›':'Próximo discurso ›'),h('button',{class:'smart-notice-row',onclick:()=>{p.close();smartQuickNotes()}},'Bloc del presidente ›'),h('button',{class:'smart-notice-row',onclick:()=>{p.close();proAssistant()}},'Asistente de preparación ›'),h('button',{class:'smart-notice-row',onclick:()=>{p.close();proLibrary()}},'Biblioteca personal ›')),h('button',{class:'btn start smart-wide',onclick:()=>{d.reviewed=true;save();p.close();render();toast('Notas y anuncios revisados.')}},'✓ Todo revisado / no necesito notas')));
}
function smartContinue(){const step=smartPrepSteps().find(x=>!x.done);if(step)step.go();else {if(!UI.locked)lock(true);toast('Todo listo para la reunión.');}}
function smartPreflight(m){if(meetingStarted(m))return true;if(smartAnyLive()&&!smartLive(m)){toast('Ya hay otra reunión en marcha.');return false}
  const steps=smartPrepSteps(),pending=steps.filter(x=>!x.done);if(!pending.length)return true;
  const missing=smartMissing(m),list=[...missing.names,...missing.songs,...missing.other].map(x=>'• '+x.label);
  const details=[...list,...pending.filter(x=>x.label!=='Nombres y canciones').map(x=>'• '+x.label+' — '+x.sub)];
  return confirm('Antes de empezar, revisa:\n'+details.slice(0,12).join('\n')+(details.length>12?'\n… y '+(details.length-12)+' más.':'')+'\n\n¿Comenzar de todas formas?');
}
/* Previsión: las pausas de canciones/oraciones se estiman con minutos configurables.
   edge es el tiempo total transcurrido al acabar la fase anterior. */
function smartForecast(m){
  const cfg=smartData(m),parts=m.parts,mid=m===S?parts.findIndex(p=>p.group==='NUESTRA VIDA CRISTIANA'):1;
  const actualMid=m===S?parts.findIndex(p=>p.group==='NUESTRA VIDA CRISTIANA'&&!p.proSkipped):1;
  const before=(i,at=mid)=>i===0?(cfg.direct?0:cfg.opening):(i===at?cfg.middle:cfg.transition);
  const started=p=>p.t.done||p.t.started!=null||val(p.t)>0;
  let planned=cfg.closing*60000,remaining=cfg.closing*60000;
  let currentGap=false;const total=Math.max(0,val(m.total)),active=!!(running(m)||inCounsel(m)||pendingCounsel(m)||parts.some(p=>!p.t.done&&val(p.t)>0));
  for(let i=0;i<parts.length;i++){
    const p=parts[i],gap=before(i)*60000,t=p.min*60000,c=isCounsel(p)?p.counselMin*60000:0;
    planned+=gap+t+c;
    if(!started(p)){
      const remainingGap=before(i,actualMid)*60000;let rem=remainingGap;
      if(!active&&!currentGap&&meetingStarted(m)){rem=Math.max(0,remainingGap-Math.max(0,total-cfg.edge));currentGap=true}
      remaining+=rem;
    }
    if(!p.t.done)remaining+=Math.max(0,t-val(p.t));
    if(c&&!p.c.done)remaining+=Math.max(0,c-val(p.c));
  }
  if(!active&&parts.every(p=>p.t.done)&&meetingStarted(m))remaining=Math.max(0,remaining-Math.max(0,total-cfg.edge));
  if(m.endedAt)remaining=0;
  const predicted=total+remaining;return {planned,remaining,predicted,delta:predicted-planned,finish:m.endedAt||now()+remaining};
}
function smartTimeSettings(){
  if(!smartEditAllowed())return;const m=M(),d=smartData(m),content=h('div',{},h('p',{class:'hint'},'Minutos estimados. Ajusta la previsión a vuestra reunión. Los consejos usan los minutos de cada asignación. No se modifican los cronómetros reales.'));
  for(const [key,label,max] of [['opening','Canción y oración inicial',30],['middle',m===S?'Canción intermedia':'Pausa y canción antes de La Atalaya',30],['closing','Canción y oración final',30],['transition','Entre otras asignaciones',5]]){
    const input=h('input',{class:'select',type:'number',min:0,max,step:.5,value:d[key]});input.addEventListener('change',()=>{d[key]=smartNumber(input.value,d[key],max);input.value=d[key];save();duration.textContent='Duración estimada: '+fmt(smartForecast(m).planned)});content.append(h('label',{class:'field'},h('small',{},label+' (min)'),input));
  }
  const duration=h('p',{class:'big-total'},'Duración estimada: '+fmt(smartForecast(m).planned));content.append(duration);const dialogEl=dialog('Previsión de horario',content);dialogEl.addEventListener('close',()=>render());
}
function smartForecastCard(m){
  const live=meetingStarted(m)&&!m.endedAt;
  return h('section',{class:'smart-forecast'},h('div',{},h('small',{},live?'Fin estimado':'Duración prevista'),h('strong',{id:'smartFinish'},'—')),h('div',{},h('small',{},live?'Previsión de retraso':'Incluye canciones y consejos'),h('strong',{id:'smartDelta'},'—')),!live&&!m.endedAt?h('button',{class:'mini',onclick:smartTimeSettings},'Ajustar'):null,live&&!nextPart(m)&&!running(m)&&!pendingCounsel(m)&&!inCounsel(m)?h('button',{class:'mini',onclick:smartQuickNotes},'Bloc'):null);
}
function smartTick(m){
  const fc=smartForecast(m),a=document.getElementById('smartFinish'),b=document.getElementById('smartDelta');
  if(a&&b){const live=meetingStarted(m)&&!m.endedAt;a.textContent=live?new Date(fc.finish).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}):fmt(fc.planned);
    b.textContent=live?(Math.abs(fc.delta)<30000?'A tiempo':(fc.delta>0?'+':'−')+fmt(Math.abs(fc.delta))):'Plan aproximado';b.className=live&&fc.delta>30000?'smart-late':live&&fc.delta< -30000?'smart-early':''}
  const clk=document.getElementById('smartReadClock'),label=document.getElementById('smartReadLabel');
  if(clk&&label){const p=running(m),c=inCounsel(m),raw=p?p.min*60000-val(p.t):c?c.counselMin*60000-val(c.c):val(m.total);
    clk.textContent=(raw<0?'+':'')+fmt(Math.abs(raw));label.textContent=p?'Asignación':c?'Consejo':'Total';clk.className='smart-read-clock'+(raw<0?' smart-late':'')}
}
function smartSwitch(view){if(UI.view===view)return;if(smartAnyLive()){toast('Protección activa: la reunión en curso permanece visible.');return}UI.view=view;hzNewView();UI.open=null;UI.showAll=false;save();render();scrollTo(0,0);if(view==='finde')autoWT()}
function smartQuickActions(m,p){return h('div',{class:'smart-quick-actions'},h('button',{class:'mini',onclick:smartQuickNotes},'✎ Bloc'),p?h('button',{class:'mini',onclick:()=>smartRead(p)},'Leer notas'):null)}
