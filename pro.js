/* V75 Pro — herramientas personales y presidencia sin distracciones */
'use strict';
const PRO_KEY='mp75-personal';
function proClean(x){x=x&&typeof x==='object'?x:{};return {
  library:Array.isArray(x.library)?x.library.filter(y=>y&&typeof y.text==='string'&&y.text.trim()).slice(-200).map(y=>({id:str(y.id,80)||uid(),title:str(y.title,150)||'Sin título',type:['intro','conclusion','announcement','presentation','other'].includes(y.type)?y.type:'other',text:str(y.text,8000),at:Number(y.at)||0})):[],
  profiles:smartMap(x.profiles,1000),focus:x.focus!==false,
  calendar:{day:Number.isInteger(x.calendar?.day)&&x.calendar.day>=0&&x.calendar.day<=6?x.calendar.day:null,time:/^\d{2}:\d{2}$/.test(x.calendar?.time||'')?x.calendar.time:'',duration:Math.max(15,Math.min(360,Number(x.calendar?.duration)||105)),reminder:Math.max(0,Math.min(168,Number(x.calendar?.reminder??24)||0))}
}}
function proRead(){try{return proClean(JSON.parse(localStorage.getItem(PRO_KEY)||'null'))}catch(e){return proClean()}}
let PRO75;
function proData(){return PRO75||(PRO75=proRead())}
function proIncidents(a){return Array.isArray(a)?a.filter(x=>x&&typeof x.text==='string').slice(-100).map(x=>({id:str(x.id,80),at:Number(x.at)||0,type:str(x.type,40),part:str(x.part,80),text:str(x.text,1200)})):[]}
function proLog(m,type,p,text){const d=smartData(m);if(!Array.isArray(d.incidents))d.incidents=[];d.incidents.push({id:uid(),at:now(),type,part:p?.id||'',text:str(text,1200)});d.incidents=d.incidents.slice(-100)}
function proPartLabel(p){return p.proSkipped?'Omitida':p.t.done?'Finalizada':p.t.started!=null?'En curso':'Pendiente'}
function proCanChange(m,p){return m===M()&&!m.endedAt&&m.parts.includes(p)&&!p.t.done&&p.t.started==null&&val(p.t)===0&&p.c.started==null}
function proReplace(m,p,key,name){
  name=str(name,120).trim();if(!proCanChange(m,p)||!['person','companion','reader'].includes(key)||!name||name===p[key])return false;
  const old=p[key]||'Sin asignar';
  if(!confirm('¿Sustituir a '+old+' por '+name+' en «'+p.title+'»?'))return false;
  evoProtect('Antes de sustituir participante');const nkey=p.id+':'+key;
  p[key]=name;delete m.avisos[nkey];delete smartData(m).confirmed[nkey];addHermano(name);proLog(m,'Sustitución',p,p.title+' · '+old+' → '+name);
  save();nameList();render();toast('Participante sustituido. Los tiempos se conservan.');return true;
}
function proOmit(m,p,reason){
  if(!proCanChange(m,p)||['opening','conclusion'].includes(p.kind))return false;
  if(!confirm('¿Omitir «'+p.title+'»? Se conservará en el programa como omitida.'))return false;
  remember(m);evoProtect('Antes de omitir asignación');p.proSkipped=true;p.t.done=true;p.c.done=true;
  proLog(m,'Omisión',p,p.title+(reason?' · '+reason:''));
  // No alterar el cronómetro general ni el instante de transición de una fase activa.
  if(UI.open===p.id)UI.open=nextPart(m)?.id||null;
  save();render();toast('Intervención omitida.');return true;
}
function proUrgent(m,text){
  text=str(text,2000).trim();if(!text||m!==M()||m.endedAt)return false;
  const d=smartData(m);d.notes=(d.notes+(d.notes?'\n\n':'')+'ANUNCIO URGENTE: '+text).slice(0,16000);
  proLog(m,'Anuncio urgente',null,text);save();render();toast('Anuncio añadido al bloc y a la conclusión entre semana.');return true;
}
function proIncidentsDialog(){
  const m=M(),available=m.parts.filter(p=>proCanChange(m,p)&&!['opening','conclusion'].includes(p.kind)),sel=h('select',{class:'select'},...available.map(p=>h('option',{value:p.id},p.title+' · '+(p.person||'Sin participante'))));
  const content=h('div',{},h('p',{class:'hint'},'Cambia únicamente una parte que no ha comenzado. El cronómetro general continúa.'));
  const urgent=h('textarea',{class:'select',rows:3,placeholder:'Texto del anuncio urgente'});let d;
  if(available.length)content.append(h('label',{class:'field'},h('small',{},'Asignación pendiente'),sel),
    h('div',{class:'pro-actions'},h('button',{class:'mini',onclick:()=>{const p=available.find(x=>x.id===sel.value);if(!p)return;d.close();proReplacementDialog(m,p)}},'Sustituir participante'),h('button',{class:'mini',onclick:()=>{const p=available.find(x=>x.id===sel.value);if(!p)return;const reason=prompt('Motivo de la omisión (opcional)','');if(reason===null)return;if(proOmit(m,p,reason))d.close()}},'Omitir asignación')));
  else content.append(h('p',{class:'hint'},'No hay partes pendientes que se puedan modificar.'));
  content.append(h('label',{class:'field'},h('small',{},'Anuncio urgente'),urgent),h('button',{class:'btn start smart-wide',onclick:()=>{if(proUrgent(m,urgent.value))d.close()}},'Añadir anuncio'));
  const logs=smartData(m).incidents||[];if(logs.length)content.append(h('details',{class:'smart-details'},h('summary',{},'Cambios registrados'),...logs.slice().reverse().map(x=>h('p',{},x.type+' · '+x.text))));
  d=dialog('Resolver imprevistos',content)
}
function proReplacementDialog(m,p){const role=h('select',{class:'select'},h('option',{value:'person'},PERSON_LABEL[p.kind]||'Participante'),p.kind==='student'?h('option',{value:'companion'},'Acompañante'):null,['study','wt'].includes(p.kind)?h('option',{value:'reader'},'Lector'):null);
  const input=h('input',{class:'select',type:'text',list:'dl-hermanos',placeholder:'Nombre de la nueva persona'}),old=h('p',{class:'hint'},'Actual: '+(p.person||'Sin asignar'));role.onchange=()=>{old.textContent='Actual: '+(p[role.value]||'Sin asignar')};
  const d=dialog('Sustituir en '+p.title,h('div',{},role,old,input),[h('button',{class:'btn start',onclick:()=>{if(proReplace(m,p,role.value,input.value))d.close()}},'Guardar sustitución')])
}
/* Concentración: un botón principal (la barra de la app) y un reloj legible. */
function proActivePart(m){return running(m)||inCounsel(m)||pendingCounsel(m)||nextPart(m)}
function proFocusRender(main,m){
  const cur=proActivePart(m),coun=inCounsel(m),pend=pendingCounsel(m),done=m.parts.filter(p=>p.t.done).length;
  document.body.classList.add('pro-focus');if(cur)UI.open=cur.id;
  const live=!!running(m)||!!coun;
  const head=h('div',{class:'pro-focus-head'},h('span',{class:'pro-focus-state'},coun?'Consejo en curso':pend?'Consejo pendiente':live?'En curso':cur?'Siguiente asignación':'Fin del programa'),h('span',{},done+'/'+m.parts.length+' partes'));
  const r=ring('pro-ring'),digits=h('strong',{id:'proClock'},'00:00'),label=h('small',{id:'proClockLabel'},'TIEMPO RESTANTE');
  r.arc.id='proClockArc';
  const face=h('div',{class:'pro-clock'},r.svg,h('div',{class:'pro-clock-text'},digits,label));
  const title=cur?cur.title:'Canción y oración final';
  const detail=cur?who(cur):m.meeting.closingPrayer;
  const card=h('section',{class:'pro-focus-card',id:'open'},head,h('div',{class:'pro-focus-main'},h('div',{class:'pro-focus-title'},h('small',{},cur?.group?GROUPS[cur.group]?.name||cur.group:'Presidencia'),h('h2',{},title),detail?h('p',{class:'pro-person'},detail):null,cur?.theme?h('p',{},cur.theme):null),face),
    h('div',{class:'pro-margin',id:'proMargin'},'—'));
  if(cur){
    if(!live&&!pend&&!val(cur.t)){const mid=cur===firstLiving(m)&&m===S?m.meeting.middleSong:m===F&&cur.kind==='wt'?cur.song:'';if(cur===m.parts[0]&&m.meeting.openingSong)card.append(h('p',{class:'pro-interlude'},'Antes: canción '+songT(m.meeting.openingSong)+' y oración'));else if(mid)card.append(h('p',{class:'pro-interlude'},'Antes: canción '+songT(mid)))}
    let text=cur.kind==='conclusion'?[cur.review,cur.nextMeeting,cur.announcements,smartData(m).notes].filter(Boolean).join('\n\n'):cur.notes;
    if(text)card.append(h('div',{class:'pro-focus-note'},h('small',{},cur.kind==='conclusion'?'Conclusión y recordatorios':'Notas'),h('p',{},text)));
    if(m===F&&cur.kind==='wt'&&!live&&val(cur.t)===0){const box=nextTalkBox(false);if(box)card.append(box)}
    const i=m.parts.indexOf(cur),n=m.parts.slice(i+1).find(p=>!p.t.done);if(n)card.append(h('div',{class:'pro-next'},h('small',{},'A continuación'),h('b',{},n.title),who(n)?h('span',{},who(n)):null,n.notes?h('p',{},n.notes):null,h('button',{class:'mini',onclick:()=>smartRead(n)},'Leer presentación')));
  }else if(m.meeting.closingSong)card.append(h('p',{class:'pro-interlude'},'Canción '+songT(m.meeting.closingSong)+(detail?' · Oración: '+detail:'')));
  const urgent=(smartData(m).incidents||[]).filter(x=>x.type==='Anuncio urgente').at(-1);if(urgent)card.append(h('section',{class:'pro-focus-note'},h('small',{},'Anuncio urgente'),h('p',{},urgent.text)));
  const controls=h('div',{class:'pro-focus-tools'},h('button',{class:'mini',onclick:smartQuickNotes},'✎ Bloc'),cur?h('button',{class:'mini',onclick:()=>smartRead(cur)},'Leer notas'):null,h('button',{class:'mini',onclick:proIncidentsDialog},'Imprevistos'),cur?h('button',{class:'mini',onclick:()=>{UI.proDetail=true;render()}},isCounsel(cur)?'Consejo y detalle':'Detalle'):null,h('button',{class:'mini',onclick:()=>{UI.showAll=true;render()}},'Ver programa'));
  if(pend)controls.append(h('button',{class:'mini',onclick:()=>skipCounsel(pend)},'Pasar sin consejo'));
  card.append(controls);main.append(card);proTick(m)
}
function proTick(m){
  const clock=document.getElementById('proClock'),label=document.getElementById('proClockLabel'),arc=document.getElementById('proClockArc'),margin=document.getElementById('proMargin');
  const f=smartForecast(m);
  if(clock&&label&&arc){const p=proActivePart(m),c=inCounsel(m)||pendingCounsel(m);let limit,elapsed;
    if(c){limit=c.counselMin*60000;elapsed=val(c.c)}else if(p){limit=p.min*60000;elapsed=val(p.t)}else{limit=smartData(m).closing*60000;elapsed=Math.max(0,val(m.total)-smartData(m).edge)}
    const left=limit-elapsed;clock.textContent=(left<0?'+':'')+fmt(Math.abs(left));label.textContent=left<0?'EXCESO':c?'CONSEJO':p?'TIEMPO RESTANTE':'CIERRE ESTIMADO';
    arc.setAttribute('stroke-dasharray',C);arc.setAttribute('stroke-dashoffset',C*Math.max(0,Math.min(1,1-elapsed/(limit||1))));clock.className=left<0?'pro-over':'';
  }
  if(margin){margin.textContent=(Math.abs(f.delta)<30000?'En el horario previsto':f.delta<0?'Margen estimado: '+fmt(-f.delta):'Retraso estimado: '+fmt(f.delta))+' · Fin aprox. '+new Date(f.finish).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});margin.className='pro-margin '+(f.delta>30000?'pro-late':'')}
}
function proToggleFocus(){const d=proData();d.focus=!d.focus;UI.proDetail=false;UI.showAll=false;save();render();toast(d.focus?'Modo concentración activo':'Vista detallada activa')}
/* Biblioteca de textos reutilizables. */
const PRO_TYPES={intro:'Introducciones',conclusion:'Conclusiones',announcement:'Anuncios',presentation:'Presentaciones',other:'Otros textos'};
function proLibrary(target=null){
  if(smartAnyLive()&&!target)return toast('Abre las notas de la reunión si necesitas consultarlas durante la presidencia.');
  const d=proData(),list=h('div',{class:'pro-list'}),q=h('input',{class:'select',type:'search',placeholder:'Buscar por título o contenido'}),filter=h('select',{class:'select'},h('option',{value:'all'},'Todas las categorías'),...Object.entries(PRO_TYPES).map(([v,n])=>h('option',{value:v},n)));
  const paint=()=>{const query=norm(q.value),rows=d.library.filter(x=>(filter.value==='all'||!filter.value||x.type===filter.value)&&(!query||norm(x.title+' '+x.text).includes(query))).slice().reverse();list.replaceChildren(...rows.map(x=>h('button',{class:'smart-notice-row',onclick:()=>{pop.close();proLibraryEdit(x,target)}},h('div',{},h('b',{},x.title),h('small',{},PRO_TYPES[x.type]+' · '+x.text.slice(0,90))),h('span',{},'›'))));if(!rows.length)list.textContent='No hay textos en esta selección.'};
  q.addEventListener('input',paint);filter.onchange=paint;
  const pop=dialog('Biblioteca personal',h('div',{},h('div',{class:'pro-actions'},q,filter),list,h('button',{class:'btn start smart-wide',onclick:()=>{pop.close();proLibraryEdit(null,target)}},'＋ Nuevo texto')));paint();
}
function proLibraryEdit(item,target){
  const d=proData(),title=h('input',{class:'select',value:item?.title||'',placeholder:'Título'}),type=h('select',{class:'select'},...Object.entries(PRO_TYPES).map(([v,n])=>h('option',{value:v},n))),area=h('textarea',{class:'select',rows:8,placeholder:'Texto reutilizable'});
  type.value=item?.type||target?.type||'other';area.value=item?.text||(target?.get?target.get():target?.text)||'';
  const applyText=()=>{const text=area.value.trim();if(!text)return toast('Escribe un texto.');if(target){if(smartAnyLive())return toast('No se modifican las notas preparadas durante la reunión.');if(target.get()&&!confirm('¿Añadir este texto a las notas existentes?'))return;target.set((target.get()?target.get()+'\n\n':'')+text);save();render();pop.close();toast('Texto añadido a la reunión.')}else proChooseInsert(text,pop)};
  const put=()=>{if(!title.value.trim()||!area.value.trim())return toast('Escribe un título y un texto.');const data={id:item?.id||uid(),title:str(title.value.trim(),150),type:type.value,text:str(area.value,8000),at:now()};if(item){const i=d.library.findIndex(x=>x.id===item.id);if(i>=0)d.library[i]=data}else d.library.push(data);d.library=d.library.slice(-200);save();pop.close();proLibrary(target);toast('Texto guardado.')};
  const pop=dialog(item?'Texto guardado':'Guardar texto personal',h('div',{},title,type,area,h('div',{class:'pro-actions'},h('button',{class:'btn start',onclick:put},'Guardar'),h('button',{class:'mini',onclick:applyText},'Usar en reunión'),item?h('button',{class:'mini',onclick:()=>{if(!confirm('¿Eliminar este texto de tu biblioteca?'))return;evoProtect('Antes de eliminar texto');d.library=d.library.filter(y=>y.id!==item.id);save();pop.close();proLibrary(target)}},'Eliminar'):null)));
}
function proChooseInsert(text,previous){
  if(!smartEditAllowed())return;const m=M(),c=m.parts.find(p=>p.kind==='conclusion'),intro=m.parts.find(p=>p.kind==='opening')||m.parts[0],choices=[{name:m===S?'Introducción':'Presentación del discurso',p:intro,k:'notes'},...(c?[{name:'Conclusión · repaso',p:c,k:'review'},{name:'Conclusión · próxima reunión',p:c,k:'nextMeeting'},{name:'Anuncios',p:c,k:'announcements'}]:[]),...m.parts.filter(p=>!['opening','conclusion'].includes(p.kind)).map(p=>({name:'Presentación · '+p.title,p,k:'notes'}))];
  const sel=h('select',{class:'select'},...choices.map((x,i)=>h('option',{value:i},x.name)));previous.close();
  const pop=dialog('Insertar texto en la reunión',sel,[h('button',{class:'btn start',onclick:()=>{const x=choices[Number(sel.value)];if(!x)return;if(x.p[x.k]&&!confirm('¿Añadir al texto que ya existe?'))return;x.p[x.k]=str((x.p[x.k]?x.p[x.k]+'\n\n':'')+text,8000);save();pop.close();openPart(x.p)}},'Añadir texto')]);
}
function proLibraryTools(p){const cat=p.kind==='opening'?'intro':p.kind==='conclusion'?'conclusion':'presentation';const key=p.kind==='conclusion'?'review':'notes';const t={type:cat,get:()=>p[key],set:v=>{p[key]=str(v,8000)},text:p[key]};
  const tools=h('div',{class:'pro-actions'},h('button',{class:'mini',onclick:()=>proLibrary(t)},'Biblioteca'),h('button',{class:'mini',onclick:()=>proLibraryEdit(null,t)},'Guardar texto'));
  if(p.kind==='conclusion')tools.append(h('button',{class:'mini',onclick:()=>proLibrary({type:'announcement',get:()=>p.announcements,set:v=>{p.announcements=str(v,8000)},text:p.announcements})},'Textos de anuncios'),h('button',{class:'mini',onclick:()=>proLibraryEdit(null,{type:'announcement',get:()=>p.announcements,set:v=>{p.announcements=str(v,8000)}})},'Guardar anuncios'));
  return tools
}
/* Preparación asistida: prompt explícito, sin compartir nombres ni datos privados. */
function proPrompt(m,kind,minutes,style){
  const type=m===S?'Vida y Ministerio Cristianos':'reunión de fin de semana';
  const date=m===S?(m.week||'Semana por confirmar'):(m.wtWeek||'Semana por confirmar');
  const program=m.parts.filter(p=>!['opening','conclusion'].includes(p.kind)).map(p=>'- '+p.title+(p.theme?' — '+p.theme:'')+' ('+p.min+' min)'+(/^https:\/\/(www\.)?jw\.org\//.test(p.guideUrl||'')?' · '+p.guideUrl:'')).join('\n');
  return 'Ayúdame a preparar '+kind+' para presidir la '+type+' de los testigos de Jehová, '+date+'. Duración total '+minutes+' minutos. En español, tono '+style+'.\n\nConsulta EXCLUSIVAMENTE fuentes oficiales jw.org y wol.jw.org. Usa búsqueda web si está disponible; si no puedes acceder a las fuentes, dilo y no inventes citas, textos ni enlaces. Cita y enlaza las referencias solo si las verificaste. No inventes datos del programa ni anuncios.\n\nPrograma disponible:\n'+program+'\n\nDame una propuesta breve, natural, práctica y adecuada al tiempo, lista para leer. Si es conclusión, resume las ideas principales verificadas y deja espacio para anuncios reales y próxima reunión si no tienes datos. No incluyas nombres de participantes.';
}
async function proCopy(text){try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);toast('Instrucciones copiadas. Pégalas en ChatGPT.');return true}}catch(e){}return false}
function proAssistant(){
  const m=M(),kind=h('select',{class:'select'},h('option',{value:'la introducción'},'Introducción'),h('option',{value:'las palabras de conclusión'},'Conclusión'),h('option',{value:'las presentaciones de las asignaciones'},'Presentaciones')),mins=h('input',{class:'select',type:'number',min:1,max:10,value:1}),style=h('select',{class:'select'},...['cercano y natural','alentador y práctico','emotivo y breve'].map(x=>h('option',{value:x},x))),promptText=h('textarea',{class:'select',rows:8,'aria-label':'Instrucciones para ChatGPT'});
  const refresh=()=>{promptText.value=proPrompt(m,kind.value,Math.max(1,Math.min(10,Number(mins.value)||1)),style.value)};
  kind.onchange=()=>{mins.value=kind.value.includes('conclusión')?3:1;refresh()};mins.onchange=refresh;style.onchange=refresh;refresh();
  const response=h('textarea',{class:'select',rows:5,placeholder:'Pega aquí la respuesta que hayas revisado…'});
  const d=dialog('Asistente de preparación',h('div',{},h('p',{class:'hint'},'Crea las instrucciones con tu programa. No envía nombres ni notas personales. ChatGPT se abre aparte; revisa la respuesta antes de incorporarla.'),kind,h('label',{class:'field'},h('small',{},'Minutos'),mins),style,promptText,h('div',{class:'pro-actions'},h('button',{class:'btn start',onclick:async()=>{if(!await proCopy(promptText.value)){promptText.focus();promptText.select();toast('Selecciona y copia las instrucciones.')}}},'Copiar instrucciones'),h('a',{class:'mini pro-external',href:'https://chatgpt.com/',target:'_blank',rel:'noopener'},'Abrir ChatGPT ↗')),h('label',{class:'field'},h('small',{},'Respuesta revisada (opcional)'),response),h('button',{class:'mini smart-wide',onclick:()=>{if(!response.value.trim())return toast('Pega primero la respuesta.');proChooseInsert(response.value.trim(),d)}},'Incorporar a la reunión')));
}
/* Fichas privadas por participante: datos reales del historial archivado. */
function proProfileList(){
  const nms=[...new Set([...H.map(x=>x.name),...HIST.map(x=>x.name),...assignments(M()).map(x=>x.name)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));const list=h('div',{class:'pro-list'}),q=h('input',{class:'select',type:'search',placeholder:'Buscar participante'});
  const paint=()=>{const names=nms.filter(n=>!q.value||norm(n).includes(norm(q.value)));list.replaceChildren(...names.map(n=>h('button',{class:'smart-notice-row',onclick:()=>{d.close();proProfile(n)}},h('div',{},h('b',{},n),h('small',{},lastText(n))),h('span',{},'›'))));if(!names.length)list.textContent='No hay participantes.'};
  q.addEventListener('input',paint);const d=dialog('Fichas de participantes',h('div',{},q,list));paint()
}
async function proProfile(name){
  const key=norm(name),d=proData(),notes=h('textarea',{class:'select',rows:5,placeholder:'Anotaciones privadas para recordar…'}),hist=h('div',{class:'pro-list'},'Cargando asignaciones archivadas…');notes.value=d.profiles[key]||'';
  notes.addEventListener('input',()=>{d.profiles[key]=str(notes.value,4000);save()});
  const pop=dialog(name,h('div',{},h('p',{class:'hint'},'Ficha personal. Tus notas se guardan en este dispositivo y en tus copias/sincronización privada. No se envían a los participantes.'),h('label',{class:'field'},h('small',{},'Anotaciones personales'),notes),h('h3',{},'Asignaciones anteriores'),hist),[h('button',{class:'mini',onclick:()=>{pop.close();proProfileList()}},'Volver')]);
  try{await evoArchiveJobs;const archived=(await evoAll('archive')).filter(x=>x.reason==='Finalizada').sort((a,b)=>b.at-a.at),rows=[],seen=new Set();
    for(const x of archived){for(const p of x.data.parts||[]){if(p.proSkipped||!p.t?.done)continue;const role=['person','companion','reader'].find(k=>norm(p[k])===key);if(!role)continue;seen.add(x.type+':'+x.week+'|'+p.title);rows.push(h('details',{class:'archive-part'},h('summary',{},shortDate(x.week)+' · '+p.title),h('p',{},role==='companion'?'Acompañante':role==='reader'?'Lector':PERSON_LABEL[p.kind]||'Participante'),p.lesson?h('p',{},'Lección: '+p.lesson):null,role==='person'&&p.chips?.length?h('p',{},p.chips.join(' · ')):null,h('p',{class:'hint'},'Tiempo: '+fmt(p.t.elapsed||0))))}}
    for(const y of HIST.filter(y=>norm(y.name)===key).slice().reverse())if(!seen.has(y.mk+'|'+y.title))rows.push(h('div',{class:'evo-list-row'},h('div',{},h('b',{},y.title),h('small',{},shortDate(y.d)+' · '+y.role))));
    hist.replaceChildren(...rows.slice(0,40));if(!rows.length)hist.textContent='Sin asignaciones registradas todavía.';
  }catch(e){hist.textContent='No se pudo consultar el archivo local.'}
}
/* Calendario: exportación estándar .ics, fecha y hora confirmadas por el usuario. */
const proICSescape=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
function proDateWeek(week,day){const [y,m,d]=week.split('-').map(Number),x=new Date(y,m-1,d+day,12);return [x.getFullYear(),String(x.getMonth()+1).padStart(2,'0'),String(x.getDate()).padStart(2,'0')].join('-')}
function proUpcoming(){const me=norm(YO),cur=mondayISO();return Object.values(PROG.weeks).filter(w=>w.week>=cur&&me&&norm(w.chairman)===me).sort((a,b)=>a.week.localeCompare(b.week))}
function proICal(events,reminder=24){
  const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  const fmtD=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('')+'T'+String(d.getHours()).padStart(2,'0')+String(d.getMinutes()).padStart(2,'0')+'00';
  const chunks=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mi Presidencia//Personal Calendar//ES','CALSCALE:GREGORIAN'];
  for(const e of events){const start=new Date(e.date+'T'+e.time+':00'),end=new Date(start.getTime()+e.duration*60000);if(!Number.isFinite(+start))continue;
    chunks.push('BEGIN:VEVENT','UID:mp-presidencia-'+e.date+'@mi-presidencia.local','DTSTAMP:'+stamp,'DTSTART:'+fmtD(start),'DTEND:'+fmtD(end),'SUMMARY:'+proICSescape(e.title),'DESCRIPTION:'+proICSescape(e.description||'Presidir la reunión'));
    if(reminder>0)chunks.push('BEGIN:VALARM','TRIGGER:-PT'+Math.round(reminder*60)+'M','ACTION:DISPLAY','DESCRIPTION:Recordatorio de presidencia','END:VALARM');chunks.push('END:VEVENT')
  }chunks.push('END:VCALENDAR');return chunks.join('\r\n')+'\r\n'
}
async function proDownloadICS(events,reminder){const text=proICal(events,reminder),file=new File([text],'Mis-presidencias.ics',{type:'text/calendar'});try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'Mis presidencias'});return}}catch(e){if(e.name==='AbortError')return}const url=URL.createObjectURL(file),a=h('a',{href:url,download:file.name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function proCalendar(){
  const p=proData().calendar,up=proUpcoming(),list=h('div',{class:'pro-list'}),chosen=new Set(up.map(w=>w.week)),day=h('select',{class:'select'},h('option',{value:''},'Selecciona el día real'),...['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'].map((x,i)=>h('option',{value:i},x))),time=h('input',{class:'select',type:'time',value:p.time}),duration=h('input',{class:'select',type:'number',min:15,max:360,value:p.duration}),alarm=h('select',{class:'select'},...[[0,'Sin recordatorio'],[1,'1 hora antes'],[2,'2 horas antes'],[24,'1 día antes'],[48,'2 días antes'],[168,'1 semana antes']].map(([v,n])=>h('option',{value:v},n))),manual=h('input',{class:'select',type:'date',value:''});
  day.value=p.day==null?'':String(p.day);alarm.value=String(p.reminder);
  const paint=()=>{list.replaceChildren(...up.map(w=>{const check=h('input',{type:'checkbox',checked:chosen.has(w.week)});check.addEventListener('change',()=>{if(check.checked)chosen.add(w.week);else chosen.delete(w.week)});return h('label',{class:'pro-calendar-row'},check,h('div',{},h('b',{},day.value===''?'Semana del '+w.week:proDateWeek(w.week,Number(day.value))),h('small',{},w.label||'Semana '+w.week)))}));if(!up.length)list.textContent='No hay próximas presidencias identificadas. Selecciona tu nombre al importar el programa o añade una fecha manual.'};
  day.onchange=paint;paint();
  const row=(n,x)=>h('label',{class:'field'},h('small',{},n),x);
  const d=dialog('Calendario de presidencias',h('div',{},h('p',{class:'hint'},'Comprueba el día y la hora reales. Selecciona las fechas que quieres importar a Calendario.'),row('Día habitual',day),row('Hora de inicio',time),row('Duración en minutos',duration),row('Recordatorio',alarm),list,row('Añadir también fecha concreta (opcional)',manual),h('button',{class:'btn start smart-wide',onclick:()=>{if(!/^\d{2}:\d{2}$/.test(time.value))return toast('Introduce la hora de inicio.');if(chosen.size&&day.value==='')return toast('Selecciona el día real de la reunión.');const dur=Number(duration.value);if(!Number.isFinite(dur)||dur<15||dur>360)return toast('Revisa la duración.');const dates=[...new Set([...up.filter(w=>chosen.has(w.week)).map(w=>proDateWeek(w.week,Number(day.value))),...(manual.value?[manual.value]:[])])];if(!dates.length)return toast('Selecciona al menos una fecha.');if(!confirm('¿Preparar '+dates.length+' evento(s) a las '+time.value+' con recordatorio seleccionado?'))return;proData().calendar={day:day.value===''?null:Number(day.value),time:time.value,duration:dur,reminder:Number(alarm.value)};save();proDownloadICS(dates.map(date=>({date,time:time.value,duration:dur,title:'Presidir reunión',description:'Reunión de la congregación'})),Number(alarm.value));}},'Exportar a Calendario (.ics)')))
}
/* Evaluación personal basada en tiempos reales de reuniones finalizadas. */
function proMetrics(m,type){
  const cfg=m.smart||smartClean(),parts=m.parts||[],mid=type==='semana'?parts.findIndex(p=>p.group==='NUESTRA VIDA CRISTIANA'):1;
  let planned=(cfg.closing+(cfg.direct?0:cfg.opening))*60000;
  for(let i=0;i<parts.length;i++){const p=parts[i];if(i>0)planned+=(i===mid?cfg.middle:cfg.transition)*60000;planned+=(p.min+(isCounsel(p)?p.counselMin:0))*60000}
  const real=val(m.total),rows=parts.map(p=>({p,planned:p.min*60000+(isCounsel(p)?p.counselMin*60000:0),real:val(p.t)+val(p.c),finished:!!p.t.done&&!p.proSkipped}));
  return {planned,real,delta:real-planned,rows,omitted:rows.filter(x=>x.p.proSkipped).length,unfinished:rows.filter(x=>!x.p.proSkipped&&!x.finished).length}
}
const proDiff=n=>Math.abs(n)<1000?'00:00':(n>0?'+':'−')+fmt(Math.abs(n));
function proEvaluationCard(m,type){const x=proMetrics(m,type),max=Math.max(1,...x.rows.map(r=>Math.max(r.real,r.planned)));
  return h('div',{class:'pro-eval'},h('div',{class:'pro-eval-head'},h('div',{},h('small',{},'Duración real'),h('strong',{},fmt(x.real))),h('div',{},h('small',{},'Prevista'),h('strong',{},fmt(x.planned))),h('div',{},h('small',{},'Diferencia'),h('strong',{class:x.delta>0?'smart-late':'smart-early'},proDiff(x.delta)))),
    x.omitted||x.unfinished?h('p',{class:'hint'},x.omitted+' omitidas · '+x.unfinished+' sin terminar. El margen total puede incluir partes no realizadas.'):null,
    ...x.rows.map(r=>h('div',{class:'pro-eval-row'},h('div',{},h('b',{},r.p.title),h('small',{},r.p.proSkipped?'Omitida':!r.finished?'Sin terminar':proDiff(r.real-r.planned)+' · consejo incluido')),h('div',{class:'pro-eval-bars'},h('i',{style:'width:'+r.planned/max*100+'%'}),h('i',{class:r.real>r.planned?'over':'',style:'width:'+r.real/max*100+'%'})),h('span',{},fmt(r.real)+' / '+fmt(r.planned)))),
    h('p',{class:'hint'},'Gris: previsto · color: real. Incluye consejos; el total también incluye canciones y transiciones.'))
}
async function proEvaluations(){
  const content=h('div',{},'Cargando…'),d=dialog('Evaluación personal',content);
  try{await evoArchiveJobs;const rows=(await evoAll('archive')).filter(x=>x.reason==='Finalizada').sort((a,b)=>b.at-a.at).slice(0,20);
    if(!rows.length){content.textContent='Aún no hay reuniones finalizadas para evaluar.';return}
    const list=h('div',{class:'pro-list'}),sel=h('select',{class:'select'},h('option',{value:'all'},'Todas'),h('option',{value:'semana'},'Entre semana'),h('option',{value:'finde'},'Fin de semana'));
    const paint=()=>{const rr=rows.filter(x=>sel.value==='all'||!sel.value||x.type===sel.value);list.replaceChildren(...rr.map(x=>{const m=proMetrics(x.data,x.type);return h('button',{class:'smart-notice-row',onclick:()=>{d.close();dialog('Evaluación · '+shortDate(x.week),proEvaluationCard(x.data,x.type))}},h('div',{},h('b',{},(x.type==='semana'?'Entre semana':'Fin de semana')+' · '+shortDate(x.week)),h('small',{},'Real '+fmt(m.real)+' · prevista '+fmt(m.planned))),h('span',{class:m.delta>0?'smart-late':'smart-early'},proDiff(m.delta),' ›'))}));if(!rr.length)list.textContent='Sin reuniones de este tipo.'};
    sel.onchange=paint;content.replaceChildren(h('p',{class:'hint'},'Últimas reuniones finalizadas. Compara tus resultados por fecha.'),sel,list);paint()
  }catch(e){content.textContent='No se pudo consultar el archivo.'}
}
async function proCloseSummary(m){
  const type=m===S?'semana':'finde',content=h('div',{},h('p',{class:'hint'},'Comprobando archivo de la reunión…'),proEvaluationCard(m,type));let d;
  const next=h('button',{class:'btn start',disabled:true,onclick:async()=>{if(m!==M()||!m.endedAt)return;const candidates=type==='semana'?proUpcoming().filter(w=>w.week>(m.week||mondayISO())):[];
    if(type==='semana'&&candidates.length){if(!confirm('¿Cargar tu próxima presidencia, semana '+candidates[0].week+'?'))return;d.close();UI.locked=false;await loadProgramWeek(candidates[0].week);render()}
    else {d.close();newMeeting()}}},'Preparar siguiente reunión');
  d=dialog('Reunión finalizada',content,[next]);
  try{await evoArchiveJobs;const rows=await evoAll('archive');const found=rows.some(x=>x.type===type&&x.data.endedAt===m.endedAt&&x.reason==='Finalizada');content.children[0].textContent=found?'✓ Reunión guardada en el historial.':'No se pudo verificar el archivo. Conserva la reunión actual y exporta una copia.';next.disabled=!found}catch(e){content.children[0].textContent='No se pudo verificar el archivo. Conserva la reunión actual.'}
}
