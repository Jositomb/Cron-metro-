'use strict';
/* Mi Presidencia · versión nueva (v62)
   Una sola página, ligera y fiable. Todo el estado vive en dos objetos (entre semana y fin de semana)
   guardados en este dispositivo. La pantalla se reconstruye solo al cambiar algo; los relojes se
   actualizan cuatro veces por segundo sin rehacer nada más. */
const VERSION='76';
const KEYS={semana:'mp2-semana',finde:'mp2-finde',ui:'mp2-ui',hermanos:'mp2-hermanos',historial:'mp2-historial',programa:'mp2-programa',yo:'mp2-yo'};
const LEAD_IN_MIN=5; // canción y oración inicial

/* ===================== utilidades ===================== */
const $=(s,r=document)=>r.querySelector(s);
function h(tag,attrs,...kids){
  const e=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs||{})){
    if(v==null||v===false)continue;
    if(k==='class')e.className=v;
    else if(k==='text')e.textContent=v;
    else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);
    else if(k==='dataset')Object.assign(e.dataset,v);
    else e.setAttribute(k,v===true?'':v);
  }
  for(const k of kids.flat()){if(k==null||k===false)continue;e.append(k.nodeType?k:document.createTextNode(String(k)))}
  return e;
}
const now=()=>Date.now();
const timer=()=>({elapsed:0,started:null,done:false});
const val=t=>t?(t.elapsed||0)+(t.started!=null?now()-t.started:0):0;
function fmt(ms){const s=Math.floor(Math.max(0,ms)/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
const str=(v,max=4000)=>typeof v==='string'?v.slice(0,max):'';
const uid=()=>'p'+now().toString(36)+Math.random().toString(36).slice(2,8);
function stop(t){if(t&&t.started!=null){t.elapsed=val(t);t.started=null}}
function toast(text){const el=$('#toast');el.textContent=text;el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>{el.hidden=true},3200)}

/* ===================== modelo ===================== */
const GROUPS={
  'TESOROS DE LA BIBLIA':{name:'Tesoros de la Biblia',tone:'treasures'},
  'SEAMOS MEJORES MAESTROS':{name:'Seamos mejores maestros',tone:'teaching'},
  'NUESTRA VIDA CRISTIANA':{name:'Nuestra vida cristiana',tone:'living'}
};
const COUNSEL_KINDS=['reading','student','studentTalk'];
const PERSON_LABEL={opening:'Presidente',treasure:'Discursante',pearls:'Conductor',reading:'Estudiante',student:'Estudiante',studentTalk:'Estudiante',living:'Participante',study:'Conductor',conclusion:'Presidente',talk:'Discursante',wt:'Conductor'};
function part(o){
  return {id:o.id||uid(),title:str(o.title,150)||'Asignación',min:Math.max(0,Math.min(180,Number(o.min)||0)),group:str(o.group,60),kind:str(o.kind,20)||'living',
    proSkipped:!!o.proSkipped,person:str(o.person,120),companion:str(o.companion,120),reader:str(o.reader,120),theme:str(o.theme,300),song:str(o.song,150),
    notes:str(o.notes,8000),review:str(o.review,8000),nextMeeting:str(o.nextMeeting,8000),announcements:str(o.announcements,8000),guideText:str(o.guideText,16000),guideUrl:str(o.guideUrl,2048),lesson:str(o.lesson,120),lessonUrl:str(o.lessonUrl,2048),
    lessonText:str(o.lessonText,16000),marks:Array.isArray(o.marks)?o.marks.filter(m=>m&&Number.isInteger(m.s)&&Number.isInteger(m.e)&&m.e>m.s).slice(0,400):[],
    marksOf:str(o.marksOf,40),ink:validInk(o.ink)?o.ink:[],chips:Array.isArray(o.chips)?o.chips.filter(x=>typeof x==='string').slice(0,40):[],
    counselMin:COUNSEL_KINDS.includes(o.kind)?Math.max(0,Math.min(10,Number(o.counselMin??1)||0)):0,
    t:o.t&&typeof o.t==='object'?{elapsed:Number(o.t.elapsed)||0,started:Number.isFinite(o.t.started)?o.t.started:null,done:!!o.t.done}:timer(),
    c:o.c&&typeof o.c==='object'?{elapsed:Number(o.c.elapsed)||0,started:Number.isFinite(o.c.started)?o.c.started:null,done:!!o.c.done}:timer()};
}
function validInk(ink){return Array.isArray(ink)&&ink.length<=800&&ink.every(s=>Array.isArray(s)&&s.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=0&&v<=1)))}
function defaultSemana(){
  const P=(title,min,group,kind)=>part({title,min,group,kind});
  return {week:'',label:'',meeting:{chairman:'',openingSong:'',openingPrayer:'',middleSong:'',closingSong:'',closingPrayer:''},
    parts:[P('Palabras de introducción',1,'','opening'),P('Discurso de Tesoros',10,'TESOROS DE LA BIBLIA','treasure'),P('Busquemos perlas escondidas',10,'TESOROS DE LA BIBLIA','pearls'),
      P('Lectura de la Biblia',4,'TESOROS DE LA BIBLIA','reading'),P('Intervención 1',3,'SEAMOS MEJORES MAESTROS','student'),P('Intervención 2',4,'SEAMOS MEJORES MAESTROS','student'),
      P('Intervención 3',5,'SEAMOS MEJORES MAESTROS','student'),P('Parte de Nuestra vida cristiana',15,'NUESTRA VIDA CRISTIANA','living'),
      P('Estudio bíblico de la congregación',30,'NUESTRA VIDA CRISTIANA','study'),P('Palabras de conclusión',3,'','conclusion')],
    total:timer(),leadIn:0,endedAt:null,avisos:{},smart:smartClean(),undo:null};
}
function defaultFinde(){
  return {parts:[part({id:'talk',title:'Discurso público',min:30,kind:'talk'}),part({id:'wt',title:'Estudio de La Atalaya',min:60,kind:'wt'})],
    meeting:{chairman:'',openingSong:'',openingPrayer:'',closingSong:'',closingPrayer:''},wtWeek:'',next:{theme:'',speaker:'',congregation:''},total:timer(),leadIn:0,endedAt:null,avisos:{},smart:smartClean(),undo:null};
}
function cleanSemana(d){
  const base=defaultSemana();if(!d||!Array.isArray(d.parts)||!d.parts.length)return base;
  const m=d.meeting||{};
  return {week:str(d.week,10),label:str(d.label,120),meeting:Object.fromEntries(Object.keys(base.meeting).map(k=>[k,str(m[k],150)])),
    parts:d.parts.slice(0,40).map(part),total:d.total&&typeof d.total==='object'?{elapsed:Number(d.total.elapsed)||0,started:Number.isFinite(d.total.started)?d.total.started:null}:timer(),
    leadIn:Number(d.leadIn)||0,endedAt:Number.isFinite(d.endedAt)?d.endedAt:null,avisos:d.avisos&&typeof d.avisos==='object'?d.avisos:{},smart:smartClean(d.smart),undo:null};
}
function cleanFinde(d){
  const base=defaultFinde();if(!d||!Array.isArray(d.parts)||d.parts.length!==2)return base;
  const m=d.meeting||{};
  return {parts:d.parts.map((p,i)=>part({...p,id:base.parts[i].id,kind:base.parts[i].kind,title:base.parts[i].title})),
    meeting:Object.fromEntries(Object.keys(base.meeting).map(k=>[k,str(m[k],150)])),
    wtWeek:/^\d{4}-\d{2}-\d{2}$/.test(d.wtWeek||'')?d.wtWeek:'',
    next:{theme:str(d.next?.theme,300),speaker:str(d.next?.speaker,150),congregation:str(d.next?.congregation,150)},
    total:d.total&&typeof d.total==='object'?{elapsed:Number(d.total.elapsed)||0,started:Number.isFinite(d.total.started)?d.total.started:null}:timer(),
    leadIn:Number(d.leadIn)||0,endedAt:Number.isFinite(d.endedAt)?d.endedAt:null,avisos:d.avisos&&typeof d.avisos==='object'?d.avisos:{},smart:smartClean(d.smart),undo:null};
}

/* ===================== datos de la versión anterior (solo lectura) ===================== */
function oldKind(p,parts,i){
  const k=p.kind;if(['opening','treasure','pearls','reading','student','studentTalk','living','study','conclusion'].includes(k))return k;
  if(p.role==='conclusion'||/^palabras de (conclusi|cierre)/i.test(p.title||''))return 'conclusion';
  if(/^palabras de (introduc|apertura)/i.test(p.title||''))return 'opening';
  let g='',pos=-1;for(let j=0;j<=i;j++){if(parts[j].section){g=parts[j].section;pos=0}else pos++}
  if(g==='TESOROS DE LA BIBLIA')return /lectura de la biblia/i.test(p.title)||pos===2?'reading':pos===1?'pearls':'treasure';
  if(g==='SEAMOS MEJORES MAESTROS')return /^discurso\b/i.test(p.title)?'studentTalk':'student';
  if(/estudio b[ií]blico/i.test(p.title))return 'study';
  return g?'living':'opening';
}
function migrateOld(){
  let semana=null,finde=null;
  try{
    const old=JSON.parse(localStorage.getItem('cronometro-reunion-v1')||'null');
    if(old&&Array.isArray(old.parts)&&old.parts.length){
      let group='';
      const parts=old.parts.map((p,i)=>{
        if(p.section)group=p.section;
        const kind=oldKind(p,old.parts,i),g=['opening','conclusion'].includes(kind)?'':group;
        const avKey=p.id+':participant';
        return part({title:p.title,min:p.min,group:g,kind,person:p.participant,companion:p.companion,reader:p.reader,
          notes:[p.presentation,p.supportNote].filter(x=>x&&x.trim()).join('\n\n'),guideText:p.guideText,guideUrl:p.guideUrl,lesson:p.lesson,lessonUrl:p.lessonUrl,
          lessonText:p.lessonText,ink:p.ink,counselMin:p.adviceMin,chips:(p.adviceTags||[]).map(t=>t.replace(/^good:/,'+').replace(/^better:/,'-')),
          id:avKey&&p.id?p.id:undefined});
      });
      const m=old.meeting||{};
      const opening=parts.find(p=>p.kind==='opening');if(opening&&m.openingWords&&!opening.notes)opening.notes=m.openingWords;
      const closing=parts.find(p=>p.kind==='conclusion');if(closing&&m.closingWords&&!closing.notes)closing.notes=m.closingWords;
      const avisos={};
      for(const [k,v] of Object.entries(old.notified||{})){
        if(k.startsWith('m:'))avisos[k]=v;
        else{const [id,role]=k.split(':');avisos[id+':'+(role==='participant'?'person':role)]=v}
      }
      semana={...defaultSemana(),week:str(old.programWeek,10),label:old.programWeek?'Semana del '+old.programWeek:'',
        meeting:{chairman:str(m.chairman),openingSong:str(m.openingSong),openingPrayer:str(m.openingPrayer),middleSong:str(m.middleSong),closingSong:str(m.closingSong),closingPrayer:str(m.closingPrayer)},
        parts,avisos};
    }
  }catch(e){console.warn('migración entre semana',e)}
  try{
    const w=JSON.parse(localStorage.getItem('cronometro-weekend-v1')||'null');
    if(w&&w.talk){
      const f=defaultFinde();
      Object.assign(f.parts[0],{theme:str(w.talk.theme,300),person:str(w.talk.speaker),song:str(w.talk.song),notes:str(w.talk.notes,8000)});
      f.next={theme:str(w.talk.nextTheme,300),speaker:str(w.talk.nextSpeaker,150),congregation:''};
      Object.assign(f.parts[1],{theme:str(w.watchtower?.theme,300),person:str(w.watchtower?.conductor),reader:str(w.watchtower?.reader),song:str(w.watchtower?.song),notes:str(w.watchtower?.notes,8000)});
      try{const av=JSON.parse(localStorage.getItem('presidencia-avisados-weekend')||'{}');
        if(av['talk:speaker'])f.avisos['talk:person']=av['talk:speaker'];
        if(av['watchtower:conductor'])f.avisos['wt:person']=av['watchtower:conductor'];
        if(av['watchtower:reader'])f.avisos['wt:reader']=av['watchtower:reader'];}catch(e){}
      finde=f;
    }
  }catch(e){console.warn('migración fin de semana',e)}
  return {semana,finde};
}

/* ===================== guardar y cargar ===================== */
let saveOK=true;
function read(key){try{return JSON.parse(localStorage.getItem(key)||'null')}catch(e){return null}}
function save(){
  try{
    localStorage.setItem(KEYS.semana,JSON.stringify({...S,undo:null}));
    localStorage.setItem(KEYS.finde,JSON.stringify({...F,undo:null}));
    localStorage.setItem(KEYS.ui,JSON.stringify({view:UI.view,locked:UI.locked}));
    localStorage.setItem(KEYS.hermanos,JSON.stringify(H));
    localStorage.setItem(KEYS.historial,JSON.stringify(HIST));
    localStorage.setItem(KEYS.programa,JSON.stringify(PROG));
    localStorage.setItem(KEYS.yo,YO);
    localStorage.setItem(PRO_KEY,JSON.stringify(proData()));
    saveOK=true;
  }catch(e){saveOK=false}
  $('#saveWarn').hidden=saveOK;
  if(saveOK)evoSchedule();
}
let S,F,UI,H=[],HIST=[],PROG={weeks:{},imported:''},YO='';
// Programa de la congregación guardado (semanas con nombres), validado al leerlo.
function cleanProg(d){
  const out={weeks:{},imported:typeof d?.imported==='string'?d.imported.slice(0,40):''};
  for(const [k,w] of Object.entries(d?.weeks||{})){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(k)||!w||!Array.isArray(w.parts))continue;
    const S1=v=>str(v,150);
    out.weeks[k]={week:k,label:S1(w.label),note:S1(w.note),chairman:S1(w.chairman),openingSong:S1(w.openingSong),openingPrayer:S1(w.openingPrayer),middleSong:S1(w.middleSong),closingSong:S1(w.closingSong),closingPrayer:S1(w.closingPrayer),
      parts:w.parts.slice(0,30).map(p=>({n:Number(p.n)||0,kind:S1(p.kind),section:S1(p.section),title:S1(p.title),min:Math.max(0,Math.min(180,Number(p.min)||0)),person:S1(p.person),companion:S1(p.companion),reader:S1(p.reader),detail:str(p.detail,2000),lesson:S1(p.lesson)}))};
  }
  return out;
}
const cleanH=a=>Array.isArray(a)?a.filter(x=>x&&typeof x.name==='string'&&x.name.trim()).map(x=>({name:str(x.name,120).trim(),phone:str(x.phone,40).trim()})).slice(0,1000):[];
const cleanHist=a=>Array.isArray(a)?a.filter(x=>x&&typeof x.name==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.d||'')).map(x=>({d:x.d,name:str(x.name,120),role:str(x.role,40),title:str(x.title,150),mk:str(x.mk,40)})).slice(-4000):[];
(function load(){
  H=cleanH(read(KEYS.hermanos));HIST=cleanHist(read(KEYS.historial));PROG=cleanProg(read(KEYS.programa));
  try{YO=str(localStorage.getItem(KEYS.yo),120)}catch(e){YO=''}
  const s=read(KEYS.semana),f=read(KEYS.finde);
  if(!s&&!f){const m=migrateOld();S=cleanSemana(m.semana);F=cleanFinde(m.finde);UI={view:'semana',locked:false,migrated:!!(m.semana||m.finde)}}
  else{S=cleanSemana(s);F=cleanFinde(f);const u=read(KEYS.ui)||{};UI={view:u.view==='finde'?'finde':'semana',locked:!!u.locked}}
  UI.open=null;UI.fingerMark=false;UI.color='yellow';
})();
const M=()=>UI.view==='finde'?F:S;

/* ===================== hermanos, teléfonos e historial ===================== */
const norm=n=>(n||'').trim().toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\./g,'').replace(/\s+/g,' ').trim();
const hermano=name=>H.find(x=>norm(x.name)===norm(name));
function addHermano(name,phone){
  name=(name||'').trim();if(!name)return null;
  let x=hermano(name);if(!x){x={name,phone:''};H.push(x);H.sort((a,b)=>a.name.localeCompare(b.name,'es'))}
  if(phone!=null&&String(phone).trim())x.phone=String(phone).trim();
  return x;
}
// Teléfono para wa.me: solo cifras; los móviles españoles de 9 cifras llevan 34 delante.
function waNumber(phone){
  let d=String(phone||'').replace(/[^\d+]/g,'');if(!d)return '';
  if(d.startsWith('+'))return d.slice(1).replace(/\D/g,'');
  if(d.startsWith('00'))return d.slice(2);
  if(/^[6789]\d{8}$/.test(d))return '34'+d;
  return d;
}
const todayISO=()=>{const t=new Date();return [t.getFullYear(),String(t.getMonth()+1).padStart(2,'0'),String(t.getDate()).padStart(2,'0')].join('-')};
function mondayISO(t=new Date()){const m=new Date(t.getFullYear(),t.getMonth(),t.getDate()-(t.getDay()+6)%7);return [m.getFullYear(),String(m.getMonth()+1).padStart(2,'0'),String(m.getDate()).padStart(2,'0')].join('-')}
// Lo que hizo cada persona en una reunión (para el historial).
function assignments(m,actual=false){
  const out=[],mt=m.meeting||{},add=(name,role,title)=>{name=(name||'').trim();if(name)out.push({name,role,title})};
  add(mt.chairman,'Presidente','Presidencia');add(mt.openingPrayer,'Oración','Oración inicial');add(mt.closingPrayer,'Oración','Oración final');
  for(const p of m.parts){
    if(p.kind==='opening'||p.kind==='conclusion'||(actual&&(!p.t.done||p.proSkipped)))continue;
    add(p.person,PERSON_LABEL[p.kind]||'Participante',p.title);add(p.companion,'Acompañante',p.title);add(p.reader,'Lector',p.title);
  }
  return out;
}
function recordHistory(m){
  const list=assignments(m,true);if(!list.length)return;
  const d=todayISO(),mk=(m===F?'finde:':'semana:')+(m===S&&S.week?S.week:mondayISO());
  HIST=HIST.filter(x=>x.mk!==mk);
  for(const a of list)HIST.push({d,mk,...a});
  HIST=HIST.slice(-4000);
}
function lastFor(name){
  const n=norm(name);if(!n)return null;
  for(let i=HIST.length-1;i>=0;i--)if(norm(HIST[i].name)===n)return HIST[i];
  return null;
}
function ago(iso){
  const [y,mo,d]=iso.split('-').map(Number),days=Math.round((new Date().setHours(0,0,0,0)-new Date(y,mo-1,d))/864e5);
  if(days<=0)return 'hoy';if(days===1)return 'ayer';if(days<7)return 'hace '+days+' días';
  const w=Math.round(days/7);if(w<9)return 'hace '+w+(w===1?' semana':' semanas');
  const mth=Math.round(days/30.4);return 'hace '+mth+(mth===1?' mes':' meses');
}
const shortDate=iso=>{const [y,m,d]=iso.split('-').map(Number);return d+' '+MONTHS_S[m-1]};
const MONTHS_L=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const MONTHS_S=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
function lastText(name){const l=lastFor(name);return l?'Última vez '+ago(l.d)+' · '+(l.role==='Acompañante'||l.role==='Lector'?l.role.toLowerCase()+' en ':'')+l.title+' ('+shortDate(l.d)+')':(name&&name.trim()?'Sin partes registradas todavía':'')}
function nameList(){
  let dl=document.getElementById('dl-hermanos');
  if(!dl){dl=h('datalist',{id:'dl-hermanos'});document.body.append(dl)}
  dl.replaceChildren(...H.map(x=>h('option',{value:x.name})));
}

/* ===================== reglas de la reunión ===================== */
const isCounsel=p=>COUNSEL_KINDS.includes(p.kind)&&p.counselMin>0;
const running=m=>m.parts.find(p=>p.t.started!=null)||null;
const inCounsel=m=>m.parts.find(p=>p.c.started!=null)||null;
const nextPart=m=>m.parts.find(p=>!p.t.done)||null;
const firstLiving=m=>m===S?m.parts.find(p=>!p.proSkipped&&(p.kind==='living'||p.kind==='study'))||null:null;
// Consejo pendiente: asignación terminada cuyo consejo aún no ha empezado.
const pendingCounsel=m=>m===S&&!m.endedAt?m.parts.find(p=>isCounsel(p)&&p.t.done&&p.c.started==null&&!p.c.done)||null:null;
const meetingStarted=m=>m.total.started!=null||val(m.total)>0;
function numbered(m,p){
  if(UI.view==='finde'||['opening','conclusion'].includes(p.kind))return p.title;
  const list=m.parts.filter(x=>!['opening','conclusion'].includes(x.kind));
  return (list.indexOf(p)+1)+'. '+p.title;
}
// Las palabras de introducción y de conclusión las da siempre el presidente.
function who(p){
  if(p.kind==='opening'||p.kind==='conclusion')return (S.meeting.chairman||'').trim()||p.person||'';
  return p.person?(p.person+(p.companion?' y '+p.companion:'')):'';
}
function remember(m){m.undo=JSON.stringify({total:m.total,endedAt:m.endedAt,leadIn:m.leadIn,edge:smartData(m).edge,direct:smartData(m).direct,t:m.parts.map(p=>[p.t,p.c,!!p.proSkipped]),omissions:(smartData(m).incidents||[]).filter(x=>x.type==='Omisión')})}
function undo(){
  const m=M();if(!m.undo)return toast('No hay nada que deshacer.');
  const u=JSON.parse(m.undo);m.total=u.total;m.endedAt=u.endedAt;m.leadIn=u.leadIn;smartData(m).edge=u.edge||0;smartData(m).direct=!!u.direct;m.parts.forEach((p,i)=>{if(u.t[i]){p.t=u.t[i][0];p.c=u.t[i][1];p.proSkipped=!!u.t[i][2]}});if(u.omissions)smartData(m).incidents=[...(smartData(m).incidents||[]).filter(x=>x.type!=='Omisión'),...u.omissions];m.undo=null;
  save();render();toast('Deshecho.');
}
function lock(on){if(!on&&smartAnyLive())return toast('La preparación está protegida durante la reunión.');UI.locked=on;save();render()}
function startMeeting(){
  const m=M();if(m.endedAt||m.total.started!=null||smartAnyLive())return;if(!smartPreflight(m))return;
  remember(m);smartResetClock(m);
  if(!val(m.total)&&!m.leadIn)m.leadIn=smartData(m).opening;
  m.total.started=now();m.endedAt=null;
  UI.locked=true;UI.showAll=false;UI.proDetail=false;save();render();wake();scrollTo(0,0);
  toast('Reunión en marcha. Pulsa Inicio cuando empiece la primera parte.');
}
function startPart(p){
  const m=M(),cur=running(m),coun=inCounsel(m),pend=pendingCounsel(m),expected=nextPart(m);
  if(!m.parts.includes(p)||p.t.done||p.t.started!=null||m.endedAt)return;
  if(coun||pend){toast('Finaliza el consejo o elige «Pasar sin consejo» antes de continuar.');return}
  if(!meetingStarted(m)&&!smartPreflight(m))return;
  if(cur&&cur!==p){toast('Finaliza la asignación en curso antes de iniciar otra.');return}
  if(expected&&expected!==p&&!confirm('¿Iniciar «'+p.title+'» fuera de orden? Lo siguiente es «'+expected.title+'».'))return;
  remember(m);
  if(m.total.started==null){if(!val(m.total)){m.leadIn=0;smartData(m).direct=true}m.total.started=now();UI.locked=true;UI.showAll=false}
  p.t.done=false;p.t.started=now();m.endedAt=null;
  UI.open=p.id;UI.proDetail=false;save();render();scrollToOpen();wake();
}
function finishPart(p){
  const m=M();if(!m.parts.includes(p)||p.t.started==null)return;remember(m);stop(p.t);p.t.done=true;smartEdge(m);
  // Con consejo: se para la asignación y espera a que pulses «Consejo».
  if(m===S&&isCounsel(p)){p.c.done=false;UI.open=p.id;save();render();return}
  openNext(p);
}
function startCounsel(p){const m=M();if(pendingCounsel(m)!==p||running(m)||inCounsel(m))return;remember(m);p.c.started=now();p.c.done=false;if(m.total.started==null)m.total.started=now();UI.open=p.id;save();render();wake()}
function skipCounsel(p){const m=M();if(pendingCounsel(m)!==p||!confirm('¿Pasar a la siguiente asignación sin dar consejo?'))return;remember(m);stop(p.c);p.c.done=true;smartEdge(m);openNext(p)}
function finishCounsel(p){const m=M();if(inCounsel(m)!==p)return;remember(m);stop(p.c);p.c.done=true;smartEdge(m);openNext(p)}
function openNext(p){
  const m=M(),i=m.parts.indexOf(p),n=m.parts.slice(i+1).find(x=>!x.t.done)||null;
  UI.open=n?n.id:p.id;UI.proDetail=false;save();render();if(n)scrollToOpen();
}
function pausePart(p){const m=M();if(p.t.started==null)return;remember(m);stop(p.t);save();render()}
function resetPart(p){if(smartAnyLive())return toast('No se puede reiniciar durante la reunión. Usa Deshacer si te has equivocado.');if(!confirm('¿Poner a cero el tiempo de «'+p.title+'»?'))return;const m=M();remember(m);p.t=timer();p.c=timer();p.proSkipped=false;smartData(m).incidents=(smartData(m).incidents||[]).filter(x=>x.type!=='Omisión'||x.part!==p.id);save();render()}
function endMeeting(){
  const m=M();if(m.endedAt||!meetingStarted(m))return;if((nextPart(m)||running(m)||inCounsel(m)||pendingCounsel(m))&&!confirm('Todavía quedan asignaciones o consejos. ¿Finalizar igualmente?'))return;remember(m);
  for(const p of m.parts){if(p.t.started!=null){stop(p.t);p.t.done=true}if(p.c.started!=null){stop(p.c);p.c.done=true}if(isCounsel(p)&&p.t.done)p.c.done=true}
  stop(m.total);m.endedAt=now();m.undo=null;recordHistory(m);evoArchive(m,'Finalizada');save();render();wake();proCloseSummary(m);
}
function resetTimes(){
  if(smartAnyLive())return toast('Termina la reunión antes de reiniciar los tiempos.');
  if(!confirm('¿Poner a cero todos los tiempos de esta reunión? Los nombres y notas se conservan.'))return;
  const m=M();evoProtect('Antes de poner a cero');evoArchive(m,'Antes de poner a cero');remember(m);m.total=timer();m.endedAt=null;m.leadIn=0;smartResetClock(m);m.parts.forEach(p=>{p.t=timer();p.c=timer();p.proSkipped=false});smartData(m).incidents=[];UI.open=null;save();render();
}
function newMeeting(){
  if(smartAnyLive())return toast('Termina la reunión antes de preparar otra.');
  if(!confirm('¿Preparar una reunión nueva? Se borran nombres, notas, cuadernos, avisos y tiempos de '+(UI.view==='finde'?'fin de semana':'entre semana')+'.'))return;
  {const m=M();evoProtect('Antes de nueva reunión');evoArchive(m,'Reunión anterior');if(meetingStarted(m)&&!m.endedAt)recordHistory(m)}
  if(UI.view==='finde')freshFinde();
  else {const prior=smartData(S);S=defaultSemana();S.smart=smartClean({templates:prior.templates,opening:prior.opening,middle:prior.middle,closing:prior.closing,transition:prior.transition})}
  hzNewView();UI.open=null;UI.locked=false;save();render();if(UI.view==='finde')autoWT();toast(UI.view==='finde'&&F.parts[0].person?'Reunión nueva preparada. El próximo discurso ya es el de esta semana.':'Reunión nueva preparada.');
}
// Ritmo: lo previsto hasta ahora frente al reloj total.
function pace(m){
  if(!meetingStarted(m)||m.endedAt)return null;
  let plan=(m.leadIn||0)*60000;
  if(!m.parts.some(p=>p.t.started!=null||p.t.done))return Math.max(0,val(m.total)-plan);
  for(const p of m.parts){
    const planned=p.min*60000+(isCounsel(p)?p.counselMin*60000:0);
    if(p.t.done&&(!isCounsel(p)||p.c.done||UI.view==='finde'))plan+=planned;
    else if(p.t.started!=null||p.t.done){plan+=Math.min(val(p.t),p.min*60000)+(p.c.started!=null?Math.min(val(p.c),p.counselMin*60000):0);break}
    else break;
  }
  return val(m.total)-plan;
}

/* ===================== avisos ===================== */
function people(){
  const m=M(),list=[];const add=(key,name,role)=>{name=(name||'').trim();if(name)list.push({key,name,role})};
  const mt=m.meeting||{};
  add('m:chairman',mt.chairman,'Presidente');add('m:openingPrayer',mt.openingPrayer,'Oración inicial');
  for(const p of m.parts){
    if(p.kind==='opening'||p.kind==='conclusion')continue;
    add(p.id+':person',p.person,numbered(m,p));
    add(p.id+':companion',p.companion,numbered(m,p)+' · acompañante');
    add(p.id+':reader',p.reader,numbered(m,p)+' · lector');
  }
  add('m:closingPrayer',mt.closingPrayer,'Oración final');
  if(m===F)add('next:speaker',F.next?.speaker,'Discurso de la próxima semana');
  return list;
}
const avisado=(key,name)=>!!name&&M().avisos[key]===name.trim();
// Mensaje para WhatsApp según lo que le toca a cada persona.
function messageFor(key,name){
  const first=name.trim().split(/\s+/)[0],m=M();
  const when=UI.view==='semana'?'en la reunión de entre semana'+(S.label?' ('+S.label+')':''):'en la reunión del fin de semana';
  let what='tienes una parte '+when;
  if(key==='next:speaker'){
    const n=F.next||{},[y,mo,d]=mondayISO().split('-').map(Number),sat=new Date(y,mo-1,d+12);
    return 'Hola, '+first+'. Te recuerdo que la próxima semana (fin de semana del '+sat.getDate()+' de '+MONTHS_L[sat.getMonth()]+') tienes el discurso público en nuestra congregación'+(n.theme?': «'+n.theme+'»':'')+'. ¡Muchas gracias!';
  }
  if(key==='m:chairman')what='te toca presidir '+when.replace(/^en /,'');
  else if(key==='m:openingPrayer')what='tienes la oración inicial '+when;
  else if(key==='m:closingPrayer')what='tienes la oración final '+when;
  else{
    const [id,role]=key.split(':'),p=m.parts.find(x=>x.id===id);
    if(p){
      const part='«'+p.title+'» ('+p.min+' min)';
      if(role==='companion')what='acompañas a '+(p.person||'tu compañero')+' en '+part+' '+when;
      else if(role==='reader')what='eres el lector en «'+p.title+'» '+when;
      else if(p.kind==='talk')what='tienes el discurso público '+when+(p.theme?': «'+p.theme+'»':'');
      else if(p.kind==='wt')what='diriges el Estudio de La Atalaya '+when+(p.theme?': «'+p.theme+'»':'');
      else what='tienes la parte '+part+' '+when+(p.companion?', con '+p.companion:'')+(p.lesson?'. Lección: '+p.lesson:'');
    }
  }
  return 'Hola, '+first+'. Te recuerdo que '+what+'. ¡Muchas gracias!';
}
function sendWhatsApp(key,name){
  let x=hermano(name);
  if(!x||!x.phone){
    const ph=prompt('Teléfono de '+name.trim()+' para WhatsApp\n(se guarda para la próxima vez; déjalo vacío para elegir el contacto en WhatsApp)','');
    if(ph&&ph.trim()){x=addHermano(name,ph);save();nameList()}
  }
  const num=x&&x.phone?waNumber(x.phone):'';
  const url='https://wa.me/'+num+'?text='+encodeURIComponent(messageFor(key,name));
  const w=window.open(url,'_blank');if(!w)location.href=url;
}
// «Avisar» abre WhatsApp con el mensaje y lo marca; tocar «✓ Avisado» lo desmarca.
function avisar(key,name){if(!avisado(key,name))sendWhatsApp(key,name);toggleAviso(key,name)}
function toggleAviso(key,name){const m=M();if(avisado(key,name))delete m.avisos[key];else m.avisos[key]=name.trim();save();render()}
function avisoBtn(key,name){
  if(!name||UI.locked)return null;
  const state=smartStatus(key,name);
  return h('button',{type:'button',class:'aviso '+state+(state!=='pending'?' done':''),'aria-label':'Aviso: '+name,onclick:e=>{e.stopPropagation();smartNotice(key,name)}},state==='confirmed'?'✓ Confirmado':state==='sent'?'✓ Avisado':'💬 Avisar');
}

/* ===================== pantalla ===================== */
const rows=new Map();let openRefs=null;
function render(){
  const m=M();
  document.body.classList.toggle('locked',UI.locked);
  document.body.dataset.view=UI.view;
  $('#tabSemana').setAttribute('aria-selected',String(UI.view==='semana'));
  $('#tabFinde').setAttribute('aria-selected',String(UI.view==='finde'));
  $('#lockBtn').innerHTML=UI.locked?'🔒<span class="hide-s"> Bloqueada</span>':'🔓<span class="hide-s"> Bloquear</span>';
  $('#lockBtn').setAttribute('aria-label',UI.locked?'Preparación bloqueada. Toca para desbloquear':'Bloquear la preparación');
  $('#lockBtn').setAttribute('aria-pressed',String(UI.locked));
  $('#guideBtn').hidden=false;
  $('#guideBtn').innerHTML=UI.view==='semana'?'📖 Guía<span class="hide-s"> de la semana</span>':'📖 <span class="hide-s">La </span>Atalaya';
  const pl=people(),done=pl.filter(x=>avisado(x.key,x.name)).length;
  $('#avisosBtn').innerHTML='<span class="hide-s">Avisos </span><span class="show-s">✓ </span>'+done+'/'+pl.length;
  $('#avisosBtn').hidden=!pl.length;
  $('#weekLabel').textContent=UI.view==='semana'?(S.label||(S.week?'Semana del '+S.week:'Sin guía cargada')):'Fin de semana';
  const main=$('#program');main.replaceChildren();rows.clear();openRefs=null;
  document.body.classList.remove('atril-on','pro-focus');
  hzHeader(m);
  if(!smartAnyLive()){
    if(hzSection==='inicio'){hzHome(main,m);tick();return}
    if(hzSection==='mas'){hzMore(main);tick();return}
    main.append(hzProgramIntro(m),hzMeetingWrap(m));
  }else{
    if(!m.endedAt)main.append(smartForecastCard(m));
    main.append(meetingCard(m));
  }
  let group=null;const shown=new Set();
  if(atril()){if(proData().focus&&!UI.proDetail)proFocusRender(main,m);else renderAtril(main,m);tick();return}
  if(UI.showAll&&meetingStarted(m)&&!m.endedAt)main.prepend(h('button',{type:'button',class:'atril-back',onclick:()=>{UI.showAll=false;UI.proDetail=false;render();scrollTo(0,0)}},'⤢ Volver a la vista de reunión'));
  for(const p of m.parts){
    // Canción intermedia: al terminar «Seamos mejores maestros», antes de «Nuestra vida cristiana».
    if(UI.view==='semana'&&p===firstLiving(m)&&S.meeting.middleSong)main.append(h('p',{class:'song-line'},'♫ Canción '+songT(S.meeting.middleSong)));
    if(UI.view==='semana'&&p.group&&p.group!==group){group=p.group;if(!shown.has(group)){shown.add(group);const g=GROUPS[p.group]||{name:p.group,tone:'living'};main.append(h('h2',{class:'group tone-'+g.tone},g.name))}}
    if(UI.view==='semana'&&!p.group&&group&&p.kind==='conclusion')group=null;
    main.append(UI.open===p.id?openCard(m,p):row(m,p));
    if(UI.view==='finde'&&p.kind==='talk'&&UI.open!==p.id){const nb=nextTalkBox(false);if(nb)main.append(nb)}
  }
  if(UI.view==='semana'&&S.meeting.closingSong)main.append(h('p',{class:'song-line'},'♫ Canción '+songT(S.meeting.closingSong)+(S.meeting.closingPrayer?' · Oración: '+S.meeting.closingPrayer:'')));
  tick();
}
function row(m,p){
  const g=GROUPS[p.group];
  const state=p.proSkipped?'skipped':p.t.started!=null?'live':p.c.started!=null?'live':p.t.done?'done':'';
  const badge=h('span',{class:'badge'});
  const tone=g?g.tone:UI.view==='finde'?(p.kind==='talk'?'teaching':'living'):'opening';
  const el=h('button',{type:'button',class:'row '+(state?'is-'+state:'')+' tone-'+tone,onclick:()=>{UI.open=p.id;render();scrollToOpen()}},
    // Título arriba y nombre debajo: así el nombre se ve entero aunque el título sea largo.
    h('span',{class:'row-main'},h('span',{class:'row-title'},numbered(m,p)),
      who(p)?h('span',{class:'name'},who(p)):h('span',{class:'name empty'},UI.locked?'':'Sin asignar')),
    badge);
  rows.set(p.id,{p,badge});
  return el;
}
// Repinta sin quitarte el teclado: si has pasado a otro campo, espera a que termines.
let renderLater=false;
const typing=()=>['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)&&!document.activeElement.closest('dialog');
function softRender(){setTimeout(()=>{if(typing())renderLater=true;else render()},0)}
document.addEventListener('focusout',()=>setTimeout(()=>{if(renderLater&&!typing()){renderLater=false;render()}},60));
/* ---------- Títulos de las canciones (songs.json lo publica GitHub desde jw.org) ---------- */
let SONGS={};
try{SONGS=JSON.parse(localStorage.getItem('mp2-canciones')||'{}')||{}}catch(e){SONGS={}}
const songTitle=n=>{const k=String(n||'').trim().replace(/^0+/,'');return /^\d{1,3}$/.test(k)&&typeof SONGS[k]==='string'?SONGS[k]:''};
const songT=n=>{const t=songTitle(n);return t?n+' · '+t:String(n||'')};
async function loadSongs(){
  try{
    const r=await fetch('songs.json',{cache:'no-store'});if(!r.ok)return;
    const d=await r.json(),out={};
    for(const [k,v] of Object.entries(d.songs||{}))if(/^\d{1,3}$/.test(k)&&typeof v==='string'&&v.length<120)out[k]=v;
    if(Object.keys(out).length<50)return;
    const changed=JSON.stringify(out)!==JSON.stringify(SONGS);SONGS=out;
    try{localStorage.setItem('mp2-canciones',JSON.stringify(out))}catch(e){}
    if(changed&&!typing())render();
  }catch(e){}
}
function field(label,value,onInput,opts={}){
  if(UI.locked){if(!value)return null;return h('div',{class:'ro'+(opts.name?' is-name':'')},h('small',{},label),h('div',{class:opts.long?'ro-long':''},opts.song?songT(value):value))}
  const id='f'+Math.random().toString(36).slice(2,8);
  const input=opts.long?h('textarea',{id,rows:opts.rows||3,placeholder:opts.placeholder||''}):h('input',{id,type:opts.type||'text',inputmode:opts.type==='number'?'numeric':null,placeholder:opts.placeholder||'',autocomplete:'off'});
  input.value=value||'';
  input.addEventListener('input',()=>{onInput(input.value);save();if(opts.rerenderOnBlur)input.dataset.dirty='1'});
  let hint=null;
  if(opts.name){
    input.setAttribute('list','dl-hermanos');input.setAttribute('autocapitalize','words');
    input.addEventListener('change',()=>{const v=input.value.trim();if(v&&v.length>2&&!hermano(v)){addHermano(v);save();nameList()}});
  }
  if(opts.song){
    input.setAttribute('inputmode','numeric');
    hint=h('span',{class:'song-hint'},songTitle(value));
    input.addEventListener('input',()=>{hint.textContent=songTitle(input.value)});
  }
  input.addEventListener('change',()=>{if(opts.rerender)softRender()});
  return h('label',{class:'field'+(opts.name?' is-name':'')+(opts.small?' small':''),for:id},h('small',{},label),input,hint);
}
function meetingCard(m){
  const mt=m.meeting;
  const set=k=>v=>{mt[k]=v};
  const box=h('section',{class:'meeting'});
  if(UI.locked){
    const line=[mt.chairman&&['Presidente',mt.chairman],mt.openingSong&&['Canción',mt.openingSong],mt.openingPrayer&&['Oración',mt.openingPrayer]].filter(Boolean);
    if(!line.length)return h('span');
    box.classList.add('compact');
    for(const [k,v] of line)box.append(h('span',{class:'chip-info'},h('small',{},k),h('b',{class:k==='Canción'?'':'red'},k==='Canción'?songT(v):v)));
    return box;
  }
  const grid=h('div',{class:'meeting-grid'});
  const add=(label,k,name)=>{const f=field(label,mt[k],set(k),{name,rerender:true,song:/Song$/.test(k)});grid.append(h('div',{class:'mf'},f,name?avisoBtn('m:'+k,mt[k]):null))};
  add('Presidente','chairman',true);add('Canción inicial','openingSong');add('Oración inicial','openingPrayer',true);
  if(UI.view==='semana')add('Canción intermedia','middleSong');
  add('Canción final','closingSong');
  add('Oración final','closingPrayer',true);
  box.append(h('h2',{class:'meeting-title'},'Datos de la reunión'),grid);
  return box;
}
// Anuncio del discurso público de la próxima semana.
function nextTalkBox(editable){
  const n=F.next||(F.next={theme:'',speaker:'',congregation:''});
  const has=n.theme||n.speaker;
  if(UI.locked||!editable){
    if(!has)return null;
    return h('section',{class:'next-talk'},h('small',{},'📣 Próxima semana · discurso público'),
      n.theme?h('p',{class:'nt-theme'},'«'+n.theme+'»'):null,
      h('p',{class:'nt-who'},h('span',{class:'name'},n.speaker||''),n.congregation?h('span',{class:'nt-cong'},' · '+n.congregation):null));
  }
  const set=k=>v=>{n[k]=v};
  return h('section',{class:'next-talk editing'},h('small',{},'📣 Próxima semana · para anunciar'),
    field('Tema',n.theme,set('theme'),{placeholder:'Tema del próximo discurso'}),
    h('div',{class:'two'},h('div',{class:'person'},field('Discursante',n.speaker,set('speaker'),{name:true,placeholder:'Nombre',rerender:true}),avisoBtn('next:speaker',n.speaker)),field('Congregación',n.congregation,set('congregation'),{placeholder:'Opcional'})));
}
// Recordatorio discreto: a quién falta avisar (solo antes de empezar).
function pending(m){const keep=UI.view;UI.view=m===F?'finde':'semana';try{return people().filter(x=>!avisado(x.key,x.name))}finally{UI.view=keep}}
function pendingBanner(){
  const m=M();if(meetingStarted(m)||m.endedAt||UI.dismissPending===UI.view)return null;
  const list=pending(m);if(!list.length)return null;
  const other=UI.view==='semana'?F:S,oth=meetingStarted(other)?[]:pending(other);
  const names=list.slice(0,3).map(x=>x.name.split(/\s+/)[0]).join(', ')+(list.length>3?'…':'');
  return h('div',{class:'pending-banner'},
    h('div',{},h('b',{},'💬 Faltan '+list.length+' por avisar'),h('small',{},names+(oth.length?' · y '+oth.length+' del '+(UI.view==='semana'?'fin de semana':'entre semana'):''))),
    h('button',{type:'button',class:'mini',onclick:showAvisos},'Avisar'),
    h('button',{type:'button',class:'x','aria-label':'Ocultar',onclick:()=>{UI.dismissPending=UI.view;render()}},'✕'));
}
/* ===================== programa de la congregación ===================== */
const progWeek=w=>PROG.weeks[w]||null;
const curStart=()=>{const [y,m,d]=mondayISO().split('-').map(Number);return new Date(y,m-1,d).getTime()};
const hasNames=m=>!!(m.meeting.chairman||m.parts.some(p=>p.person));
// Construye la semana con el programa (estructura real de la congregación) y añade de la guía de jw.org
// el texto de cada parte y los enlaces de las lecciones cuando están disponibles.
function weekFromProgram(w,g){
  const gp=(g&&Array.isArray(g.parts))?g.parts:[],used=new Set();
  const match=p=>{
    const t=norm(p.title).slice(0,14);
    let i=gp.findIndex((x,j)=>!used.has(j)&&norm(x.title).slice(0,14)===t);
    if(i<0&&['opening','conclusion','pearls','reading','study','treasure'].includes(p.kind))i=gp.findIndex((x,j)=>!used.has(j)&&x.kind===p.kind);
    if(i>=0){used.add(i);return gp[i]}return null;
  };
  const parts=w.parts.map(p=>{
    const kind=p.kind==='student'&&/an[aá]lisis con el auditorio/i.test(p.detail)?'living':p.kind;
    const x=match(p)||{};
    return part({title:p.title,min:p.min,group:['opening','conclusion'].includes(kind)?'':p.section,kind,
      person:['opening','conclusion'].includes(kind)?'':p.person,companion:p.companion,reader:p.reader,
      guideText:x.guideText||p.detail||'',guideUrl:x.guideUrl||'',lesson:x.lesson||p.lesson||'',lessonUrl:x.lessonUrl||'',counselMin:1});
  });
  if(!parts.some(p=>p.kind==='opening'))parts.unshift(part({title:'Palabras de introducción',min:1,kind:'opening'}));
  if(!parts.some(p=>p.kind==='conclusion'))parts.push(part({title:'Palabras de conclusión',min:3,kind:'conclusion'}));
  return {...defaultSemana(),week:w.week,label:w.label+(w.note?' · '+w.note:''),parts,
    meeting:{chairman:w.chairman,openingSong:w.openingSong,openingPrayer:w.openingPrayer,middleSong:w.middleSong,closingSong:w.closingSong,closingPrayer:w.closingPrayer}};
}
async function fetchGuide(week){try{const r=await fetch('guide-'+week+'.json',{cache:'no-store'});if(!r.ok)return null;const g=await r.json();return g&&g.schema===1&&Array.isArray(g.parts)?g:null}catch(e){return null}}
async function loadProgramWeek(week,quiet){
  const w=progWeek(week);if(!w)return false;
  const g=await fetchGuide(week);
  if(smartAnyLive())return false;
  evoProtect('Antes de cargar programa');evoArchive(S,'Programa anterior');
  if(meetingStarted(S)&&!S.endedAt)recordHistory(S);
  // Se conservan las notas de la conclusión si ya eran de esta semana.
  const keep=S.week===week?S.parts.find(p=>p.kind==='conclusion'):null;
  const priorSmart=smartData(S),sameWeek=S.week===week;S=weekFromProgram(w,g);S.smart=sameWeek?smartClean(priorSmart):smartClean({templates:priorSmart.templates,opening:priorSmart.opening,middle:priorSmart.middle,closing:priorSmart.closing,transition:priorSmart.transition});smartResetClock(S);
  if(keep){const c=S.parts.find(p=>p.kind==='conclusion');for(const k of ['review','nextMeeting','announcements','notes'])c[k]=keep[k]}
  UI.open=null;save();render();if(!quiet)toast('Semana cargada con los nombres del programa.');
  return true;
}
// Al abrir la app: si lo guardado es de una semana pasada, prepara la semana actual sola.
let ensuring=false;
async function ensureWeek(){
  if(ensuring||smartAnyLive())return;ensuring=true;
  try{
    const cur=mondayISO(),start=curStart();
    const sIdle=!meetingStarted(S)||!!S.endedAt;
    const sStale=(S.week&&S.week<cur)||(!S.week&&S.endedAt&&S.endedAt<start);
    if(sIdle&&sStale){
      if(progWeek(cur)){await loadProgramWeek(cur,true);toast('Semana nueva preparada con el programa.')}
      else{
        const g=await fetchGuide(cur);
        if(smartAnyLive())return;
        if(g){applyGuide(g,false,true);toast('Semana nueva: guía cargada.')}
        else{evoProtect('Antes de cambio semanal');evoArchive(S,'Semana anterior');const prior=smartData(S);S=defaultSemana();S.smart=smartClean({templates:prior.templates,opening:prior.opening,middle:prior.middle,closing:prior.closing,transition:prior.transition});save();render();toast('Semana nueva. Carga la guía cuando esté publicada.')}
      }
    }else if(!meetingStarted(S)&&progWeek(S.week||cur)&&(!S.week||S.week>=cur)&&!hasNames(S)){
      await loadProgramWeek(S.week||cur,true);
    }
    const fIdle=!meetingStarted(F)||!!F.endedAt;
    const fStale=(F.wtWeek&&F.wtWeek<cur)||(!F.wtWeek&&F.endedAt&&F.endedAt<start);
    if(fIdle&&fStale){evoProtect('Antes de cambio semanal');evoArchive(F,'Semana anterior');freshFinde();save();if(UI.view==='finde')render()}
    await autoWT();
  }finally{ensuring=false}
}
function nextPresidency(){
  if(!YO)return null;const cur=mondayISO(),me=norm(YO);
  return Object.values(PROG.weeks).filter(w=>w.week>=cur&&norm(w.chairman)===me).sort((a,b)=>a.week<b.week?-1:1)[0]||null;
}
function showPrograma(){
  if(smartAnyLive())return toast('El programa no se cambia durante la reunión.');
  if(UI.locked){if(!confirm('La preparación está bloqueada. ¿Desbloquearla?'))return;UI.locked=false;save();render()}
  const weeks=Object.values(PROG.weeks).sort((a,b)=>a.week<b.week?-1:1);
  const status=h('p',{class:'hint'},weeks.length?'Guardado: '+weeks.length+' semanas, del '+weeks[0].label.split(' · ')[0]+' al '+weeks[weeks.length-1].label.split(' · ')[0]+'.':'Elige el PDF del programa que te envían (o pega el texto). La app reconoce cada semana con sus nombres.');
  const file=h('input',{type:'file',accept:'application/pdf,.pdf,text/plain,.txt',hidden:true});
  const pick=h('button',{type:'button',class:'btn start'},'📄 Elegir el PDF del programa');
  const paste=h('textarea',{class:'select',rows:4,placeholder:'…o pega aquí el texto del programa'});
  const read=h('button',{type:'button',class:'mini'},'Leer el texto pegado');
  const preview=h('div',{class:'prog-preview'});
  const meSel=h('select',{class:'select'});
  const saveB=h('button',{type:'button',class:'btn start',disabled:true},'Guardar programa');
  let found=null;
  const paintMe=list=>{
    const chairs=[...new Set(list.map(w=>w.chairman).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
    meSel.replaceChildren(h('option',{value:''},'— Elige tu nombre (opcional) —'),...chairs.map(c=>h('option',{value:c},c)));
    const mine=chairs.find(c=>norm(c)===norm(YO));if(mine)meSel.value=mine;
  };
  const show=(list,isNew)=>{
    preview.replaceChildren(h('ul',{class:'guide-preview'},...list.map(w=>h('li',{class:norm(w.chairman)&&norm(w.chairman)===norm(meSel.value||YO)?'mine':''},h('b',{},w.label.split(' · ')[0]),' · ',w.chairman?h('span',{class:'red'},w.chairman):h('i',{},'sin nombres')))));
    if(isNew)saveB.disabled=false;
  };
  async function parse(textP){
    status.textContent='Leyendo…';saveB.disabled=true;
    try{
      const text=await textP;const w=parseProgram(text);const list=Object.values(w).sort((a,b)=>a.week<b.week?-1:1);
      if(!list.length)throw Error('No he reconocido ninguna semana. ¿Es el programa de Vida y Ministerio?');
      found=w;status.textContent='Reconocidas '+list.length+' semanas. Revisa y pulsa «Guardar programa».';paintMe(list);show(list,true);
    }catch(e){status.textContent=e.message||'No se pudo leer el archivo.'}
  }
  pick.onclick=()=>file.click();
  file.onchange=()=>{const f=file.files[0];if(!f)return;if(f.size>15e6)return status.textContent='El archivo es demasiado grande.';parse(/pdf$/i.test(f.type)||/\.pdf$/i.test(f.name)?pdfToText(f):f.text())};
  read.onclick=()=>{if(paste.value.trim())parse(Promise.resolve(paste.value))};
  meSel.onchange=()=>show(found?Object.values(found).sort((a,b)=>a.week<b.week?-1:1):weeks,false);
  paintMe(weeks);if(weeks.length)show(weeks,false);
  meSel.addEventListener('change',()=>{YO=meSel.value;save();render()});
  const d=dialog('📄 Programa de la congregación',h('div',{},status,pick,file,preview,h('label',{class:'field'},h('small',{},'Yo soy'),meSel),h('details',{class:'paste'},h('summary',{},'Pegar el texto'),paste,read)),[saveB]);
  saveB.onclick=async()=>{
    if(!found)return;
    PROG={weeks:{...PROG.weeks,...found},imported:new Date().toISOString()};YO=meSel.value||YO;
    // Quita semanas muy antiguas (más de 6 meses).
    const old=new Date();old.setMonth(old.getMonth()-6);const lim=progISOlocal(old);
    for(const k of Object.keys(PROG.weeks))if(k<lim)delete PROG.weeks[k];
    let n=0;for(const w of Object.values(found)){for(const nm of [w.chairman,w.openingPrayer,w.closingPrayer,...w.parts.flatMap(p=>[p.person,p.companion,p.reader])])if(nm&&nm.length>2&&!hermano(nm)){addHermano(nm);n++}}
    save();nameList();d.close();
    const cur=mondayISO(),target=S.week&&S.week>=cur?S.week:cur;
    if(progWeek(target)&&(!meetingStarted(S)||S.endedAt))await loadProgramWeek(target,true);
    render();toast('Programa guardado: '+Object.keys(found).length+' semanas.'+(progWeek(target)?' Esta semana ya tiene los nombres.':''));
  };
}
const progISOlocal=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');

/* ===================== tarjeta de preparación ===================== */
function openPart(p){hzProgram();UI.open=p.id;render();scrollToOpen()}
function focusMeeting(){hzProgram();hzDataOpen=true;UI.open=null;render();requestAnimationFrame(()=>{const i=[...document.querySelectorAll('.meeting input')].find(x=>!x.value)||document.querySelector('.meeting input');if(i){i.scrollIntoView({block:'center'});i.focus()}})}
function prepSteps(){return smartPrepSteps()}
function prepCard(){
  const m=M();if(meetingStarted(m)||m.endedAt)return null;
  const steps=prepSteps(),all=steps.every(s=>s.done),np=nextPresidency();
  const mineLine=null;
  if(all)return h('section',{class:'prep done'},mineLine,h('div',{class:'prep-ok'},h('b',{},'✓ Todo listo para la reunión'),UI.locked?null:h('button',{type:'button',class:'mini',onclick:()=>lock(true)},'🔒 Bloquear')));
  return h('section',{class:'prep'},mineLine,h('h2',{class:'prep-title'},'Preparación'),
    h('div',{class:'prep-steps'},...steps.map((s,i)=>h('button',{type:'button',class:'prep-step'+(s.done?' ok':''),onclick:s.go},
      h('span',{class:'prep-dot'},s.done?'✓':String(i+1)),h('span',{class:'prep-text'},h('b',{},s.label),h('small',{},s.sub))))));
}

/* ===================== vista de reunión (atril) ===================== */
const atril=()=>{const m=M();return meetingStarted(m)&&m.total.started!=null&&!m.endedAt&&!UI.showAll};
function renderAtril(main,m){
  document.body.classList.add('atril-on');
  const cur=running(m)||inCounsel(m)||pendingCounsel(m)||m.parts.find(p=>p.id===UI.open&&!p.t.done)||nextPart(m);
  if(cur)UI.open=cur.id;
  const i=cur?m.parts.indexOf(cur):m.parts.length,doneN=m.parts.filter(p=>p.t.done).length;
  main.append(h('div',{class:'atril-top'},h('span',{class:'atril-prog'},'Parte '+Math.min(doneN+1,m.parts.length)+' de '+m.parts.length),
    h('div',{class:'pro-actions'},proData().focus?h('button',{class:'mini',onclick:()=>{UI.proDetail=false;render()}},'Volver a concentración'):null,h('button',{type:'button',class:'mini',onclick:()=>{UI.showAll=true;render()}},'☰ Ver programa'))));
  if(!cur){main.append(h('section',{class:'atril-end'},h('p',{},'Todas las partes terminadas.'),m===S&&S.meeting.closingSong?h('p',{class:'song-line'},'♫ Canción '+songT(S.meeting.closingSong)+(S.meeting.closingPrayer?' · Oración: '+S.meeting.closingPrayer:'')):null));return}
  if(m===S&&cur===firstLiving(m)&&S.meeting.middleSong&&!cur.t.done&&cur.t.started==null&&!val(cur.t))main.append(h('p',{class:'song-line'},'♫ Antes: canción '+songT(S.meeting.middleSong)));
  if(m===F&&cur.kind==='wt'&&!val(cur.t)&&cur.t.started==null){const nb=nextTalkBox(false);if(nb)main.append(nb)}
  main.append(openCard(m,cur));
  const nx=m.parts.slice(i+1).find(p=>!p.t.done);
  // La tarjeta ya dice qué viene después; al final, se recuerda la canción y la oración.
  if(!nx&&m===S&&S.meeting.closingSong)main.append(h('p',{class:'atril-next'},'Después: canción '+songT(S.meeting.closingSong)+(S.meeting.closingPrayer?' y oración ('+S.meeting.closingPrayer+')':'')));
}

function ring(cls){
  const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('class',cls);svg.setAttribute('aria-hidden','true');
  const a=document.createElementNS(NS,'circle'),b=document.createElementNS(NS,'circle');
  for(const c of [a,b]){c.setAttribute('cx',50);c.setAttribute('cy',50);c.setAttribute('r',45)}
  a.setAttribute('class','track');b.setAttribute('class','arc');svg.append(a,b);return {svg,arc:b};
}
function openCard(m,p){
  const g=GROUPS[p.group],weekend=UI.view==='finde';
  const card=h('article',{class:'card tone-'+(g?g.tone:weekend?(p.kind==='talk'?'teaching':'living'):'opening'),id:'open'});
  const head=h('header',{class:'card-head',onclick:e=>{if(e.target.closest('input,textarea,button,a'))return;UI.open=null;render()}},
    h('div',{},h('h3',{},numbered(m,p)),p.theme&&UI.locked?h('p',{class:'theme'},'«'+p.theme+'»'):null,who(p)?h('p',{class:'name big'},who(p)):null),
    h('span',{class:'card-min'},p.min+' min'),h('span',{class:'chev','aria-hidden':'true'},'⌃'));
  // Reloj
  const r=ring('clock-ring');
  const big=h('strong',{class:'clock-big'}),lab=h('small',{class:'clock-label'}),sub=h('p',{class:'clock-sub'});
  const startB=h('button',{type:'button',class:'btn start',onclick:guard(()=>startPart(p))},'▶ Inicio');
  const endB=h('button',{type:'button',class:'btn end',onclick:guard(()=>finishPart(p))},'■ Fin');
  const counselB=h('button',{type:'button',class:'btn start counsel-b',onclick:guard(()=>startCounsel(p))},'▶ Consejo');
  const counselEndB=h('button',{type:'button',class:'btn end counsel-b',onclick:guard(()=>finishCounsel(p))},'■ Fin del consejo');
  const skipB=h('button',{type:'button',onclick:()=>skipCounsel(p)},'⏭ Pasar sin consejo');
  const c2=ring('clock-ring'),cBig=h('strong',{class:'clock-big'}),cLab=h('small',{class:'clock-label'},'CONSEJO'),cSub=h('p',{class:'clock-sub'});
  const counselDial=h('div',{class:'dial-wrap counsel-dial'},h('div',{class:'dial'},c2.svg,h('div',{class:'dial-text'},cLab,cBig)),cSub);
  const more=h('details',{class:'more'},h('summary',{'aria-label':'Más opciones'},'⋯'),
    h('div',{class:'more-box'},
      skipB,
      h('button',{type:'button',onclick:()=>pausePart(p)},'Ⅱ Pausa'),
      h('button',{type:'button',onclick:undo},'↶ Deshacer'),
      h('button',{type:'button',class:'danger',onclick:()=>resetPart(p)},'↺ Poner a cero')));
  more.addEventListener('click',e=>{if(e.target.closest('.more-box button'))more.open=false});
  const mainDial=h('div',{class:'dial-wrap main-dial'},h('div',{class:'dial'},r.svg,h('div',{class:'dial-text'},lab,big)),sub);
  const clock=h('div',{class:'clock'},h('div',{class:'dials'},mainDial,COUNSEL_KINDS.includes(p.kind)?counselDial:null),h('div',{class:'controls'},startB,endB,counselB,counselEndB,more));
  // Contenido
  const body=h('div',{class:'card-body'});
  if(!UI.locked&&!m.endedAt)body.append(h('details',{class:'hz-extra'},h('summary',{},'Herramientas de esta parte'),smartQuickActions(m,p),proLibraryTools(p)));else body.append(smartQuickActions(m,p));
  const set=k=>v=>{p[k]=v};
  if(weekend&&!UI.locked)body.append(field('Tema',p.theme,set('theme'),{}));
  if(weekend&&p.kind==='talk'){const nb=nextTalkBox(true);if(nb)body.append(nb)}
  if(weekend&&p.kind==='wt'&&p.guideUrl)body.append(h('a',{class:'lesson-link',href:p.guideUrl,target:'_blank',rel:'noopener'},'📖 Abrir el artículo en jw.org ↗'));
  const personRow=(label,k,avKey)=>{const f=field(label,p[k],set(k),{name:true,rerender:true});if(f)body.append(h('div',{class:'person'},f,avisoBtn(avKey,p[k])))};
  if(p.kind!=='opening'&&p.kind!=='conclusion'){
    // Bloqueada, los nombres ya están en la cabecera; solo se muestra el lector.
    if(!UI.locked)personRow(PERSON_LABEL[p.kind]||'Participante','person',p.id+':person');
    if(p.kind==='student'&&!UI.locked)personRow('Acompañante','companion',p.id+':companion');
    if(p.kind==='study'||p.kind==='wt')personRow('Lector','reader',p.id+':reader');
  }
  if(weekend){const f=field('Canción',p.song,set('song'),{song:true});if(f)body.append(f)}
  if(!UI.locked)body.append(h('details',{class:'hz-extra'},h('summary',{},'Duración y consejo'),h('div',{class:'two'},field('Minutos',String(p.min),v=>{p.min=Math.max(0,Math.min(180,parseInt(v,10)||0))},{type:'number',small:true,rerender:true}),
    isCounsel(p)||COUNSEL_KINDS.includes(p.kind)?field('Consejo (min)',String(p.counselMin),v=>{p.counselMin=Math.max(0,Math.min(10,parseInt(v,10)||0))},{type:'number',small:true,rerender:true}):null)));
  if(p.kind==='conclusion'){
    // Palabras de conclusión, en tres bloques.
    const blocks=[['1 · Repaso de la reunión','review','Ideas principales de hoy'],['2 · Próxima reunión','nextMeeting','Lectura, partes y quién participa'],['3 · Anuncios','announcements','Avisos para la congregación']];
    const box=h('div',{class:'conclusion-parts'});
    for(const [label,k,ph] of blocks){const f=field(label,p[k],set(k),{long:true,rows:3,placeholder:ph});if(f)box.append(f)}
    if(p.notes){const f=field('Otras notas',p.notes,set('notes'),{long:true,rows:2});if(f)box.append(f)}
    if(box.children.length)body.append(box);
    if(smartData(m).notes)body.append(h('section',{class:'smart-conclusion-bloc'},h('b',{},'Bloc del presidente'),h('p',{class:'archive-note'},smartData(m).notes)));
  }else{
    const notes=field('Notas para presentar',p.notes,set('notes'),{long:true,rows:4,placeholder:'Lo que quieres decir al presentar esta parte'});
    if(notes)body.append(notes);
  }
  if(p.guideText)body.append(h('details',{class:'guide-text'},h('summary',{},'Texto de la guía'),h('div',{class:'ro-long'},p.guideText),p.guideUrl?h('a',{href:p.guideUrl,target:'_blank',rel:'noopener'},'Abrir en jw.org ↗'):null));
  if(COUNSEL_KINDS.includes(p.kind))body.append(counselArea(p));
  // Siguiente
  const i=m.parts.indexOf(p),n=m.parts.slice(i+1).find(x=>!x.t.done);
  if(n)body.append(smartNextCard(m,p));
  card.append(head,h('div',{class:'card-grid'},body,clock));
  openRefs={p,big,lab,sub,arc:r.arc,startB,endB,card,counselB,counselEndB,skipB,counselDial,cBig,cLab,cSub,cArc:c2.arc};
  return card;
}

/* ===================== consejo: fichas, subrayado y cuaderno ===================== */
const GOOD=['Buena introducción','Contacto visual','Naturalidad','Tono conversacional','Uso de la Biblia','Buen ejemplo','Preguntas eficaces','Conclusión clara','Buen ritmo','Ajustado al tiempo'];
const BETTER=['Más contacto visual','Ritmo más pausado','Más volumen','Leer con más expresión','Explicar el texto','Aplicación práctica','Ajustarse al tiempo'];
function counselArea(p){
  const box=h('section',{class:'counsel'+(p.c.started!=null?' active':'')});
  box.append(h('h4',{},'Consejo'+(p.lesson?' · '+p.lesson:'')));
  if(p.lessonUrl)box.append(h('a',{class:'lesson-link',href:p.lessonUrl,target:'_blank',rel:'noopener'},'Ver la lección ↗'));
  const summary=h('p',{class:'chip-summary'});
  const paintSummary=()=>{const g=p.chips.filter(c=>c.startsWith('+')).map(c=>c.slice(1)),b=p.chips.filter(c=>c.startsWith('-')).map(c=>c.slice(1));
    summary.textContent=(g.length?'Encomiar: '+g.join(', ')+'. ':'')+(b.length?'Mejorar: '+b.join(', ')+'.':'');summary.hidden=!summary.textContent};
  for(const [label,list,sign] of [['Encomiar',GOOD,'+'],['Mejorar',BETTER,'-']]){
    const r=h('div',{class:'chips '+(sign==='+'?'good':'better')},h('span',{class:'chips-label'},label));
    for(const t of list){
      const tag=sign+t;
      const b=h('button',{type:'button',class:'chip','aria-pressed':String(p.chips.includes(tag))},t);
      b.onclick=()=>{const i=p.chips.indexOf(tag);if(i>=0)p.chips.splice(i,1);else p.chips.push(tag);b.setAttribute('aria-pressed',String(i<0));save();paintSummary()};
      r.append(b);
    }
    box.append(r);
  }
  paintSummary();box.append(summary);
  // Texto de la lección con subrayado
  if(!UI.locked)box.append(field('Texto de la lección (pégalo aquí)',p.lessonText,v=>{p.lessonText=v},{long:true,rows:3,rerender:true}));
  if(p.lessonText)box.append(markable(p));
  box.append(inkPad(p));
  return box;
}
function hash(t){let x=5381;for(let i=0;i<t.length;i++)x=((x<<5)+x+t.charCodeAt(i))|0;return t.length+':'+x}
function markable(p){
  const wrap=h('div',{class:'markable-wrap'});
  const tools=h('div',{class:'mark-tools'});
  for(const [c,n] of [['yellow','Amarillo'],['green','Verde'],['pink','Rosa']]){
    const b=h('button',{type:'button',class:'swatch c-'+c,'aria-label':'Subrayar en '+n,'aria-pressed':String(UI.color===c)});
    b.onclick=()=>{UI.color=c;tools.querySelectorAll('.swatch').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))};tools.append(b);
  }
  const finger=h('button',{type:'button',class:'mini','aria-pressed':String(UI.fingerMark)},UI.fingerMark?'Dedo: subrayando':'Con el dedo');
  finger.onclick=()=>{UI.fingerMark=!UI.fingerMark;finger.setAttribute('aria-pressed',String(UI.fingerMark));finger.textContent=UI.fingerMark?'Dedo: subrayando':'Con el dedo';text.classList.toggle('finger',UI.fingerMark)};
  const clear=h('button',{type:'button',class:'mini'},'Quitar subrayado');
  clear.onclick=()=>{if(p.marks.length&&confirm('¿Quitar todo el subrayado?')){p.marks=[];save();paint()}};
  tools.append(finger,clear);
  wrap.append(h('p',{class:'hint'},'Con el Apple Pencil, desliza sobre el texto para subrayar. Toca un subrayado para quitarlo.'),tools);
  const text=h('div',{class:'lesson-text'+(UI.fingerMark?' finger':'')});
  wrap.append(text);
  const marksValid=()=>p.marksOf===hash(p.lessonText)?p.marks:[];
  function paint(preview){
    let list=marksValid().slice();if(preview)list=addMark(list,preview);
    text.replaceChildren();let at=0;const t=p.lessonText;
    for(const mk of list){if(mk.s>at)text.append(t.slice(at,mk.s));text.append(h('mark',{class:'c-'+mk.c},t.slice(mk.s,mk.e)));at=mk.e}
    if(at<t.length)text.append(t.slice(at));
  }
  function addMark(list,n){const out=[];for(const x of list){if(x.e<=n.s||x.s>=n.e){out.push(x);continue}if(x.s<n.s)out.push({...x,e:n.s});if(x.e>n.e)out.push({...x,s:n.e})}out.push(n);return out.sort((a,b)=>a.s-b.s).slice(0,400)}
  const W=/[\p{L}\p{N}]/u;
  function snap(a,b){const t=p.lessonText;let s=Math.min(a,b),e=Math.max(a,b);while(s>0&&W.test(t[s-1]))s--;while(e<t.length&&W.test(t[e]))e++;while(s<e&&/\s/.test(t[s]))s++;while(e>s&&/\s/.test(t[e-1]))e--;return [s,e]}
  function offsetAt(x,y){
    let node=null,off=0;
    if(document.caretRangeFromPoint){const r=document.caretRangeFromPoint(x,y);if(r){node=r.startContainer;off=r.startOffset}}
    else if(document.caretPositionFromPoint){const r=document.caretPositionFromPoint(x,y);if(r){node=r.offsetNode;off=r.offset}}
    if(!node||!text.contains(node)||node.nodeType!==3)return null;
    const w=document.createTreeWalker(text,NodeFilter.SHOW_TEXT);let total=0,n;
    while((n=w.nextNode())){if(n===node)return total+off;total+=n.length}return null;
  }
  let start=null,last=null,pid=null;
  const wants=e=>e.pointerType==='pen'||(UI.fingerMark&&(e.pointerType==='touch'||e.pointerType==='mouse'));
  text.addEventListener('touchstart',e=>{if(UI.fingerMark||[...e.touches].some(t=>t.touchType==='stylus'))e.preventDefault()},{passive:false});
  text.addEventListener('pointerdown',e=>{if(!wants(e)||pid!==null)return;const o=offsetAt(e.clientX,e.clientY);if(o===null)return;e.preventDefault();pid=e.pointerId;start=last=o;try{text.setPointerCapture(e.pointerId)}catch(err){}});
  text.addEventListener('pointermove',e=>{if(e.pointerId!==pid)return;e.preventDefault();const o=offsetAt(e.clientX,e.clientY);if(o!==null)last=o;const [s,en]=snap(start,last);if(en>s)paint({s,e:en,c:UI.color})});
  const end=e=>{if(e.pointerId!==pid)return;pid=null;
    if(Math.abs(last-start)<2){const hit=marksValid().find(x=>start>=x.s&&start<x.e);if(hit){p.marks=marksValid().filter(x=>x!==hit);p.marksOf=hash(p.lessonText)}}
    else{const [s,en]=snap(start,last);if(en>s){p.marks=addMark(marksValid(),{s,e:en,c:UI.color});p.marksOf=hash(p.lessonText)}}
    save();paint()};
  text.addEventListener('pointerup',end);text.addEventListener('pointercancel',end);
  paint();
  return wrap;
}
function inkPad(p){
  const box=h('details',{class:'ink'},h('summary',{},'✎ Cuaderno para el consejo'));
  const tools=h('div',{class:'ink-tools'}),canvas=h('canvas',{'aria-label':'Notas a mano de '+(p.person||p.title)}),status=h('p',{class:'hint',role:'status'});
  box.append(h('p',{class:'hint'},'Escribe con el Apple Pencil. Con el dedo te desplazas fuera del cuaderno.'),tools,canvas,status);
  const ctx=canvas.getContext('2d');let mode='pen',undoStack=[],active=null,before=null,points=0,size={w:0,h:0};
  const LIMIT=20000,STEP=.0012;
  const btn=(t,f)=>{const b=h('button',{type:'button',class:'mini'},t);b.onclick=f;tools.append(b);return b};
  const penB=btn('Lápiz',()=>{mode='pen';paint()}),eraB=btn('Goma',()=>{mode='eraser';paint()});
  const undoB=btn('Deshacer trazo',()=>{if(!undoStack.length)return;p.ink=undoStack.pop();save();paint()});
  btn('Borrar',()=>{if(!p.ink.length||!confirm('¿Borrar el cuaderno de este estudiante?'))return;undoStack.push(JSON.parse(JSON.stringify(p.ink)));p.ink=[];save();paint()});
  function setup(){const r=canvas.getBoundingClientRect();if(!r.width)return false;const k=window.devicePixelRatio||1,W=Math.round(r.width*k),H=Math.round(r.height*k);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    ctx.setTransform(k,0,0,k,0,0);ctx.strokeStyle='#2f4744';ctx.fillStyle='#2f4744';ctx.lineWidth=2.2;ctx.lineCap='round';ctx.lineJoin='round';size={w:r.width,h:r.height};return true}
  function paint(){if(!setup())return;const {w,h:hh}=size;ctx.clearRect(0,0,w,hh);
    for(const s of p.ink){if(!s.length)continue;ctx.beginPath();s.forEach((q,i)=>i?ctx.lineTo(q[0]*w,q[1]*hh):ctx.moveTo(q[0]*w,q[1]*hh));if(s.length===1){ctx.arc(s[0][0]*w,s[0][1]*hh,1.1,0,7);ctx.fill()}else ctx.stroke()}
    penB.setAttribute('aria-pressed',String(mode==='pen'));eraB.setAttribute('aria-pressed',String(mode==='eraser'));undoB.disabled=!undoStack.length}
  const pt=(e,r)=>[Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*1e4)/1e4,Math.round(Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))*1e4)/1e4];
  const near=(s,q)=>s.some((a,i)=>{const b=s[i+1]||a,dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/l)):0;return Math.hypot(q[0]-a[0]-t*dx,q[1]-a[1]-t*dy)<.025});
  canvas.addEventListener('touchstart',e=>{if([...e.touches].some(t=>t.touchType==='stylus'))e.preventDefault()},{passive:false});
  canvas.addEventListener('touchmove',e=>{if(active!==null)e.preventDefault()},{passive:false});
  canvas.onpointerdown=e=>{if(e.pointerType==='touch'||active!==null)return;e.preventDefault();
    points=p.ink.reduce((n,s)=>n+s.length,0);if(mode==='pen'&&points>=LIMIT){status.textContent='Cuaderno lleno. Borra algún trazo.';return}
    setup();before=JSON.parse(JSON.stringify(p.ink));active=e.pointerId;try{canvas.setPointerCapture(e.pointerId)}catch(err){}
    const r=canvas.getBoundingClientRect(),q=pt(e,r);
    if(mode==='pen'){p.ink.push([q]);points++;ctx.beginPath();ctx.arc(q[0]*size.w,q[1]*size.h,1.1,0,7);ctx.fill()}else{p.ink=p.ink.filter(s=>!near(s,q));paint()}};
  canvas.onpointermove=e=>{if(active!==e.pointerId)return;e.preventDefault();const r=canvas.getBoundingClientRect();
    const list=typeof e.getCoalescedEvents==='function'&&e.getCoalescedEvents().length?e.getCoalescedEvents():[e];
    if(mode==='eraser'){const n=p.ink.length;for(const ev of list){const q=pt(ev,r);p.ink=p.ink.filter(s=>!near(s,q))}if(p.ink.length!==n)paint();return}
    const s=p.ink[p.ink.length-1];if(!s)return;
    for(const ev of list){if(points>=LIMIT)break;const q=pt(ev,r),l=s[s.length-1];if(l&&Math.abs(q[0]-l[0])<STEP&&Math.abs(q[1]-l[1])<STEP)continue;s.push(q);points++;
      ctx.beginPath();ctx.moveTo(l[0]*size.w,l[1]*size.h);ctx.lineTo(q[0]*size.w,q[1]*size.h);ctx.stroke()}};
  const fin=e=>{if(active!==e.pointerId)return;active=null;if(JSON.stringify(before)!==JSON.stringify(p.ink)){undoStack.push(before);if(undoStack.length>20)undoStack.shift();save();status.textContent=saveOK?'Guardado':'No se pudo guardar'}before=null;paint()};
  canvas.onpointerup=fin;canvas.onpointercancel=fin;canvas.onlostpointercapture=fin;
  box.addEventListener('toggle',()=>{if(box.open)requestAnimationFrame(paint)});
  if(p.ink.length)box.open=true;
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(box.open&&active===null)paint()}).observe(canvas);
  return box;
}

/* ===================== reloj y barra (4 veces por segundo) ===================== */
const C=2*Math.PI*45;
function tick(){
  const m=M();
  // Total y ritmo
  $('#totalTime').textContent=fmt(val(m.total));
  $('#totalBox').classList.toggle('live',m.total.started!=null);
  const d=meetingStarted(m)&&!m.endedAt?smartForecast(m).delta:null,paceEl=$('#pace');
  if(d==null){paceEl.textContent=m.endedAt?'Terminada':'';paceEl.className='pace'}
  else if(Math.abs(d)<30000){paceEl.textContent='a tiempo';paceEl.className='pace ok'}
  else if(d>0){paceEl.textContent='+'+fmt(d)+' previsto';paceEl.className='pace late'}
  else{paceEl.textContent=fmt(-d)+' antes (prev.)';paceEl.className='pace early'}
  // Filas
  for(const {p,badge} of rows.values()){
    const pend=isCounsel(p)&&p.t.done&&p.c.started==null&&!p.c.done&&!M().endedAt;
    badge.textContent=p.proSkipped?'Omitida':p.t.started!=null?'● '+fmt(Math.max(0,p.min*60000-val(p.t))):p.c.started!=null?'Consejo '+fmt(val(p.c)):pend?'Consejo pendiente':p.t.done?'✓ '+fmt(val(p.t))+(p.c.done&&val(p.c)?' + '+fmt(val(p.c)):''):p.min+' min';
  }
  // Tarjeta abierta
  if(openRefs){
    const o=openRefs,p=o.p;
    const pend=isCounsel(p)&&p.t.done&&p.c.started==null&&!p.c.done&&!M().endedAt;
    const cRun=p.c.started!=null,showCounsel=isCounsel(p)&&(p.t.done||cRun);
    // Reloj de la asignación
    const limit=p.min*60000,el=val(p.t),left=limit-el,over=limit>0&&left<0;
    if(p.t.done){
      o.lab.textContent='ASIGNACIÓN';o.big.textContent=fmt(el);
      o.sub.textContent=limit?(over?'+'+fmt(-left)+' de más':'Dentro de los '+p.min+' min'):'';
      o.arc.setAttribute('stroke-dashoffset',String(over?0:C*Math.min(1,el/(limit||1))));
    }else{
      o.big.textContent=(over?'+':'')+fmt(Math.abs(left));
      o.lab.textContent=over?'EXCESO':(p.t.started==null&&el>0?'EN PAUSA · QUEDAN':'QUEDAN');
      o.sub.textContent='Llevas '+fmt(el)+' de '+p.min+' min';
      o.arc.setAttribute('stroke-dashoffset',String(over?0:C*(limit>0?Math.min(1,el/limit):0)));
    }
    o.arc.setAttribute('stroke-dasharray',C);
    o.card.classList.toggle('main-over',over);
    o.card.classList.toggle('main-warn',!p.t.done&&p.t.started!=null&&!over&&limit>0&&left<=Math.min(60000,limit/4));
    // Reloj del consejo (aparece al terminar la asignación)
    o.card.classList.toggle('has-counsel',showCounsel);
    if(o.counselDial){
      o.counselDial.hidden=!showCounsel;
      const cl=p.counselMin*60000,ce=val(p.c),cleft=cl-ce,cover=cl>0&&cleft<0;
      o.cBig.textContent=p.c.done||pend?fmt(ce):(cover?'+':'')+fmt(Math.abs(cleft));
      o.cLab.textContent=pend?'CONSEJO':p.c.done?'CONSEJO DADO':cover?'EXCESO CONSEJO':'CONSEJO';
      o.cSub.textContent=pend?p.counselMin+' min previstos':p.c.done?(cover?'+'+fmt(-cleft)+' de más':'Dentro del tiempo'):'Llevas '+fmt(ce)+' de '+p.counselMin+' min';
      o.cArc.setAttribute('stroke-dasharray',C);o.cArc.setAttribute('stroke-dashoffset',String(cover?0:C*(cl>0?Math.min(1,ce/cl):0)));
      o.card.classList.toggle('counsel-over',cover);
      o.card.classList.toggle('counsel-warn',cRun&&!cover&&cleft<=15000);
    }
    // Botones según el momento
    o.startB.hidden=showCounsel;o.endB.hidden=showCounsel;
    o.startB.disabled=p.t.started!=null||p.t.done;
    o.startB.textContent=(!p.t.done&&el>0&&p.t.started==null)?'▶ Continuar':'▶ Inicio';
    o.endB.disabled=p.t.started==null;
    o.counselB.hidden=!pend;o.counselEndB.hidden=!cRun;o.skipB.hidden=!pend;
  }
  paintBar(m);smartTick(m);proTick(m);
}
function paintBar(m){
  const cur=running(m),coun=inCounsel(m),nxt=nextPart(m),pend=pendingCounsel(m);
  const phase=$('#barPhase'),title=$('#barTitle'),time=$('#barTime'),btn=$('#barBtn');
  let action=null;
  if(m.endedAt&&!cur&&!coun){phase.textContent='REUNIÓN TERMINADA';title.textContent='Total '+fmt(val(m.total));time.textContent='';btn.hidden=true;btn.onclick=null;return}
  if(cur){const l=cur.min*60000-val(cur.t);phase.textContent='EN CURSO'+(who(cur)?' · '+who(cur):'');title.textContent=numbered(m,cur);time.textContent=(l<0?'+':'')+fmt(Math.abs(l));time.className='bar-time'+(l<0?' over':l<60000?' warn':'');action=['Finalizar asignación','end',()=>finishPart(cur)]}
  else if(coun){const l=coun.counselMin*60000-val(coun.c);phase.textContent='CONSEJO · '+who(coun);title.textContent=numbered(m,coun);time.textContent=(l<0?'+':'')+fmt(Math.abs(l));time.className='bar-time'+(l<0?' over':'');action=['■ Fin del consejo','end',()=>finishCounsel(coun)]}
  else if(pend){phase.textContent='ASIGNACIÓN TERMINADA · '+fmt(val(pend.t));title.textContent=numbered(m,pend)+(who(pend)?' · '+who(pend):'');time.textContent=fmt(pend.counselMin*60000);time.className='bar-time muted';action=['Iniciar consejo','start',()=>startCounsel(pend)]}
  else if(!meetingStarted(m)){phase.textContent='ANTES DE EMPEZAR';title.textContent=m.meeting.openingSong?'Canción '+songT(m.meeting.openingSong)+' y oración':'Canción y oración inicial';time.textContent='';action=['▶ Empezar reunión','start',startMeeting]}
  else if(nxt){phase.textContent=(m.total.started!=null?'SIGUIENTE':'EN PAUSA')+(nxt===firstLiving(m)&&S.meeting.middleSong?' · antes, canción '+S.meeting.middleSong:'')+(m===F&&nxt.kind==='wt'&&m.parts[0].t.done&&(F.next?.theme||F.next?.speaker)?' · antes, anuncia el próximo discurso':'');title.textContent=numbered(m,nxt)+(who(nxt)?' · '+who(nxt):'');time.textContent=fmt(nxt.min*60000);time.className='bar-time muted';action=['Iniciar asignación','start',()=>startPart(nxt)]}
  else{phase.textContent='FIN DEL PROGRAMA';title.textContent='Total '+fmt(val(m.total));time.textContent='';action=['Finalizar reunión','end',endMeeting]}
  btn.hidden=false;btn.textContent=action[0];btn.className='bar-btn '+action[1];btn.onclick=guard(action[2]);
}
let lastTap=0;
function guard(fn){return()=>{const t=now();if(t-lastTap<900)return;lastTap=t;fn()}}
function freshFinde(){const nx=F.next||{},prior=smartData(F);F=defaultFinde();F.smart=smartClean({templates:prior.templates,opening:prior.opening,middle:prior.middle,closing:prior.closing,transition:prior.transition});if(nx.theme||nx.speaker){Object.assign(F.parts[0],{theme:nx.theme||'',person:nx.speaker||''});F.next.congregation='';F.parts[0].notes=nx.congregation?'Congregación: '+nx.congregation:''}}
function scrollToOpen(){requestAnimationFrame(()=>{const c=$('#open');if(!c)return;const top=c.getBoundingClientRect().top+scrollY-$('#top').offsetHeight-10;scrollTo({top:Math.max(0,top),behavior:'auto'})})}

/* ===================== diálogos ===================== */
function dialog(title,content,actions=[]){
  const d=h('dialog',{class:'dlg'},h('h2',{},title),content,h('div',{class:'dlg-actions'},...actions,h('button',{type:'button',class:'btn ghost',onclick:()=>{d.close()}},'Cerrar')));
  d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();return d;
}
function showSummary(){
  const m=M(),list=h('ul',{class:'summary'});
  for(const p of m.parts){const real=val(p.t),diff=real-p.min*60000;list.append(h('li',{},h('span',{},numbered(m,p)),h('b',{},fmt(real)),h('em',{class:Math.abs(diff)<15000?'ok':diff>0?'late':'early'},Math.abs(diff)<15000?'a tiempo':(diff>0?'+':'−')+fmt(Math.abs(diff)))))}
  dialog('Resumen de la reunión',h('div',{},h('p',{class:'big-total'},'Total '+fmt(val(m.total))),list));
}
function showAvisos(){smartNotices()}
async function showGuide(){
  if(smartAnyLive())return toast('La guía no se cambia durante la reunión.');
  if(UI.locked){if(!confirm('La preparación está bloqueada. ¿Desbloquearla para cargar la semana?'))return;UI.locked=false;save();render()}
  const status=h('p',{class:'hint'},'Buscando semanas…'),select=h('select',{class:'select'}),preview=h('ul',{class:'guide-preview'});
  const keep=h('input',{type:'checkbox',checked:true}),keepL=h('label',{class:'check'},keep,' Conservar los nombres ya escritos');
  const apply=h('button',{type:'button',class:'btn start',disabled:true},'Cargar esta semana');
  const progB=h('button',{type:'button',class:'mini',onclick:()=>{d.close();showPrograma()}},Object.keys(PROG.weeks).length?'📄 Cambiar el programa de la congregación':'📄 Cargar el programa de la congregación (con nombres)');
  const d=dialog('📖 Semana',h('div',{},status,select,preview,keepL,h('div',{class:'h-tools'},progB)),[apply]);
  let data=null,fromProg=false;
  async function load(week){
    data=null;apply.disabled=true;preview.replaceChildren();status.textContent='Cargando…';
    const pw=progWeek(week);fromProg=!!pw;keepL.hidden=fromProg;
    if(pw){
      for(const p of pw.parts)preview.append(h('li',{},p.title+' · '+p.min+' min'+(p.kind==='opening'||p.kind==='conclusion'?(pw.chairman?' · '+pw.chairman:''):p.person?' · '+p.person:'')));
      status.textContent='Del programa de la congregación, con los nombres. Canciones '+[pw.openingSong,pw.middleSong,pw.closingSong].filter(Boolean).join(' · ');apply.disabled=false;return;
    }
    try{const g=await fetchGuide(week);if(!g||g.parts.length<6)throw Error('No se pudo descargar. La primera vez necesitas conexión.');
      data=g;for(const p of g.parts)preview.append(h('li',{},p.title+' · '+p.min+' min'));
      status.textContent='Guía de jw.org (sin nombres). Canciones '+[g.meeting?.openingSong,g.meeting?.middleSong,g.meeting?.closingSong].filter(Boolean).join(' · ');apply.disabled=false}
    catch(e){status.textContent=e.message}
  }
  const opts=new Map();
  try{const r=await fetch('guide-index.json',{cache:'no-store'});if(r.ok){const idx=await r.json();for(const w of (idx.weeks||[]))if(/^\d{4}-\d{2}-\d{2}$/.test(w.week))opts.set(w.week,w.label||w.week)}}catch(e){}
  for(const w of Object.values(PROG.weeks))opts.set(w.week,w.label.split(' · ')[0]+' · con nombres');
  const list=[...opts.entries()].sort((a,b)=>a[0]<b[0]?-1:1);
  if(!list.length){status.textContent='Aún no hay semanas: carga el programa de la congregación o revisa Actions en GitHub.';return}
  for(const [w,l] of list)select.append(h('option',{value:w},l));
  const cur=mondayISO();select.value=opts.has(S.week)&&S.week>=cur?S.week:opts.has(cur)?cur:(list.find(x=>x[0]>=cur)||list[list.length-1])[0];
  select.onchange=()=>load(select.value);await load(select.value);
  apply.onclick=async()=>{
    if(meetingStarted(S)&&!S.endedAt&&!confirm('Esta reunión tiene tiempos. ¿Ponerlos a cero y cargar la semana?'))return;
    if(fromProg){await loadProgramWeek(select.value);d.close();return}
    if(!data)return;applyGuide(data,keep.checked);d.close();
  };
}
function applyGuide(g,keepNames,quiet){
  evoProtect('Antes de cargar guía');evoArchive(S,'Guía anterior');
  if(meetingStarted(S)&&!S.endedAt)recordHistory(S);
  const slot=parts=>{const c={};return parts.map(p=>{const k=['student','studentTalk'].includes(p.kind)?'teaching':p.kind;const n=c[k]||0;c[k]=n+1;return k+':'+n})};
  const oldSlots=slot(S.parts),old=new Map(S.parts.map((p,i)=>[oldSlots[i],p])),newSlots=slot(g.parts);
  let group='';
  const parts=g.parts.map((src,i)=>{
    if(src.section)group=src.section;
    const kind=src.kind||'living',prior=keepNames?old.get(newSlots[i]):null;
    const sameLesson=prior&&prior.lesson===(src.lesson||'');
    return part({title:src.title,min:src.min,group:['opening','conclusion'].includes(kind)?'':group,kind,guideText:src.guideText,guideUrl:src.guideUrl,lesson:src.lesson,lessonUrl:src.lessonUrl,
      person:prior?.person,companion:prior?.companion,reader:prior?.reader,notes:prior?.notes,review:prior?.review,nextMeeting:prior?.nextMeeting,announcements:prior?.announcements,counselMin:prior?.counselMin??1,
      lessonText:sameLesson?prior.lessonText:'',marks:sameLesson?prior.marks:[],marksOf:sameLesson?prior.marksOf:'',id:prior?.id});
  });
  const gm=g.meeting||{},sameWeek=S.week===g.week,smartOld=smartData(S);
  S={...S,smart:sameWeek?smartOld:smartClean({templates:smartOld.templates,opening:smartOld.opening,middle:smartOld.middle,closing:smartOld.closing,transition:smartOld.transition}),week:g.week,label:g.label||('Semana del '+g.week),parts,total:timer(),endedAt:null,leadIn:0,undo:null,
    meeting:{...S.meeting,openingSong:str(gm.openingSong),middleSong:str(gm.middleSong),closingSong:str(gm.closingSong)}};
  if(!keepNames){smartData(S).confirmed={};smartData(S).messages={};S.meeting.chairman='';S.meeting.openingPrayer='';S.meeting.closingPrayer='';S.avisos={}}
  smartResetClock(S);UI.open=null;save();render();if(!quiet)toast('Guía cargada. Escribe los nombres y bloquea cuando esté lista.');
}

/* ===================== pasar al iPhone y copias ===================== */
function exportData(){
  const strip=m=>({...m,undo:null,total:timer(),endedAt:null,leadIn:0,smart:{...smartData(m),edge:0,direct:false,incidents:[]},parts:m.parts.map(p=>({...p,proSkipped:false,t:timer(),c:timer()}))});
  return {app:'mi-presidencia',version:2,exported:new Date().toISOString(),semana:strip(S),finde:strip(F),hermanos:H,historial:HIST,programa:PROG,yo:YO,pro:proData()};
}
async function shareFile(name){
  const blob=new Blob([JSON.stringify(exportData())],{type:'application/json'});
  try{const file=new File([blob],name,{type:'application/json'});if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'Mi Presidencia'});return}}
  catch(e){if(e&&e.name==='AbortError')return}
  const a=h('a',{href:URL.createObjectURL(blob),download:name});document.body.append(a);a.click();a.remove();
}
function importFile(){
  if(smartAnyLive())return toast('Termina la reunión antes de importar.');
  const input=h('input',{type:'file',accept:'.json,application/json'});
  input.onchange=async()=>{
    const f=input.files[0];if(!f)return;
    if(f.size>3e6)return toast('El archivo es demasiado grande.');
    try{
      const d=JSON.parse(await f.text());
      if(d.app!=='mi-presidencia'||d.version!==2)throw Error('Este archivo no es de Mi Presidencia.');
      if(meetingStarted(S)||meetingStarted(F)){if(!confirm('Hay una reunión con tiempos en este dispositivo. ¿Sustituir por lo recibido?'))return}
      else if(!confirm('¿Sustituir la preparación de este dispositivo por la recibida?'))return;
      evoProtect('Antes de recibir preparación');evoArchive(S,'Preparación anterior');evoArchive(F,'Preparación anterior');
      S=cleanSemana(d.semana);F=cleanFinde(d.finde);
      for(const x of cleanH(d.hermanos))addHermano(x.name,x.phone);
      const seen=new Set(HIST.map(x=>x.mk+'|'+norm(x.name)+'|'+x.role+'|'+x.title));
      for(const x of cleanHist(d.historial))if(!seen.has(x.mk+'|'+norm(x.name)+'|'+x.role+'|'+x.title))HIST.push(x);
      HIST.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
      if(d.programa){const np=cleanProg(d.programa);PROG={weeks:{...PROG.weeks,...np.weeks},imported:np.imported||PROG.imported}}
      if(typeof d.yo==='string'&&d.yo&&!YO)YO=str(d.yo,120);
      if(d.pro){const incoming=proClean(d.pro),local=proData(),byId=new Map(local.library.map(x=>[x.id,x]));for(const x of incoming.library)if(!byId.has(x.id)||byId.get(x.id).at<x.at)byId.set(x.id,x);local.library=[...byId.values()].slice(-200);local.profiles={...incoming.profiles,...local.profiles};}
      UI.open=null;save();render();toast('Reunión recibida.');
    }catch(e){toast(e.message||'No se pudo leer el archivo.')}
  };
  input.click();
}
function showHermanos(){
  if(smartAnyLive())return toast('La agenda está protegida mientras presides.');
  let order='az',q='';
  const search=h('input',{type:'search',class:'select',placeholder:'Buscar…'});
  const sortB=h('button',{type:'button',class:'mini'},'Ordenar: más tiempo sin parte');
  const list=h('ul',{class:'hermanos'});
  const nName=h('input',{type:'text',class:'select',placeholder:'Nombre y apellido',autocapitalize:'words'}),nPhone=h('input',{type:'tel',class:'select',placeholder:'Teléfono'});
  const addB=h('button',{type:'button',class:'mini',onclick:()=>{if(!nName.value.trim())return;addHermano(nName.value,nPhone.value);nName.value='';nPhone.value='';save();nameList();paint()}},'＋ Añadir');
  const fromProgram=h('button',{type:'button',class:'mini',onclick:()=>{let n=0;for(const m of [S,F])for(const a of assignments(m))if(!hermano(a.name)){addHermano(a.name);n++}save();nameList();paint();toast(n?'Añadidos '+n+' nombres del programa.':'Todos los nombres ya estaban.')}},'Añadir los nombres del programa');
  function paint(){
    list.replaceChildren();
    let rows=H.filter(x=>!q||norm(x.name).includes(norm(q)));
    if(order==='old')rows=[...rows].sort((a,b)=>{const la=lastFor(a.name)?.d||'0000',lb=lastFor(b.name)?.d||'0000';return la<lb?-1:la>lb?1:a.name.localeCompare(b.name,'es')});
    if(!rows.length)list.append(h('li',{class:'hint'},H.length?'Nadie coincide con la búsqueda.':'Aún no hay nadie. Añade nombres abajo o con «Añadir los nombres del programa».'));
    for(const x of rows){
      const ph=h('input',{type:'tel',class:'phone',value:x.phone,placeholder:'Teléfono',inputmode:'tel'});
      ph.addEventListener('input',()=>{x.phone=ph.value.trim();save()});
      const last=lastFor(x.name);
      const del=h('button',{type:'button',class:'del','aria-label':'Quitar a '+x.name,onclick:()=>{if(!confirm('¿Quitar a '+x.name+' de la lista? Su historial se conserva.'))return;H=H.filter(y=>y!==x);save();nameList();paint()}},'✕');
      const hist=HIST.filter(y=>norm(y.name)===norm(x.name)).slice(-6).reverse();
      const more=hist.length?h('details',{class:'hist'},h('summary',{},last?'Última: '+ago(last.d)+' · '+last.title:''),h('ul',{},...hist.map(y=>h('li',{},shortDate(y.d)+' '+y.d.slice(0,4)+' · '+y.title+(y.role==='Acompañante'||y.role==='Lector'?' ('+y.role.toLowerCase()+')':''))))):h('small',{class:'hint'},'Sin partes registradas');
      list.append(h('li',{},h('div',{class:'h-main'},h('button',{class:'pro-profile-link',onclick:()=>{const dialogEl=document.querySelector('dialog[open]');dialogEl?.close();proProfile(x.name)}},x.name+' ›'),more),ph,del));
    }
  }
  search.oninput=()=>{q=search.value;paint()};
  sortB.onclick=()=>{order=order==='az'?'old':'az';sortB.textContent=order==='az'?'Ordenar: más tiempo sin parte':'Ordenar: A-Z';paint()};
  paint();
  dialog('👥 Teléfonos',h('div',{},h('p',{class:'hint'},'Con el teléfono guardado, «Avisar» abre WhatsApp directamente en su chat. El historial se guarda al pulsar «Finalizar reunión».'),
    h('div',{class:'h-tools'},search,sortB),list,
    h('div',{class:'h-add'},nName,nPhone,addB),h('div',{class:'h-tools'},fromProgram)));
}
/* ---------- La Atalaya de la semana (fin de semana) ---------- */
let wtCache=null;
async function wtWeeks(){
  if(wtCache)return wtCache;
  const r=await fetch('watchtower.json',{cache:'no-store'});if(!r.ok)throw Error('Todavía no está publicada La Atalaya. Revisa Actions en GitHub.');
  const d=await r.json();const weeks=(d.weeks||[]).filter(w=>/^\d{4}-\d{2}-\d{2}$/.test(w.week)&&typeof w.title==='string');
  if(!weeks.length)throw Error('Aún no hay artículos publicados.');
  return wtCache=weeks;
}
function applyWT(w){
  const p=F.parts[1];p.theme=str(w.title,300);p.song=str(w.openingSong,150);p.guideUrl=/^https:\/\/www\.jw\.org\//.test(w.url||'')?w.url:'';
  F.meeting.closingSong=str(w.closingSong,150);F.wtWeek=w.week;
}
// Rellena solo si no se ha escrito otra cosa a mano y la reunión no ha empezado.
async function autoWT(){
  try{
    if(meetingStarted(F))return;
    const week=mondayISO(),p=F.parts[1];
    if(F.wtWeek===week)return;
    if(p.theme&&!F.wtWeek)return;
    const w=(await wtWeeks()).find(x=>x.week===week);if(!w||meetingStarted(F)||smartAnyLive())return;
    applyWT(w);save();if(UI.view==='finde')render();
    if(UI.view==='finde')toast('La Atalaya de esta semana cargada.');
  }catch(e){}
}
async function showWT(){
  if(smartAnyLive())return toast('La Atalaya no se cambia durante la reunión.');
  if(UI.locked){if(!confirm('La preparación está bloqueada. ¿Desbloquearla para cargar La Atalaya?'))return;UI.locked=false;save();render()}
  const status=h('p',{class:'hint'},'Buscando…'),select=h('select',{class:'select'}),info=h('div',{class:'wt-info'});
  const apply=h('button',{type:'button',class:'btn start',disabled:true},'Cargar este artículo');
  const d=dialog('📖 La Atalaya de la semana',h('div',{},status,select,info),[apply]);
  let weeks=[];
  const show=()=>{const w=weeks.find(x=>x.week===select.value);info.replaceChildren();if(!w)return;
    info.append(h('p',{class:'nt-theme'},'«'+w.title+'»'),h('p',{class:'hint'},'Canciones '+[w.openingSong,w.closingSong].filter(Boolean).map(songT).join(' y ')));apply.disabled=false};
  try{
    weeks=await wtWeeks();status.textContent='Elige la semana:';
    for(const w of weeks){const [y,m,dd]=w.week.split('-').map(Number),end=new Date(y,m-1,dd+6);select.append(h('option',{value:w.week},'Semana del '+dd+' '+MONTHS_S[m-1]+' al '+end.getDate()+' '+MONTHS_S[end.getMonth()]))}
    const cur=mondayISO();select.value=weeks.some(w=>w.week===cur)?cur:weeks[weeks.length-1].week;select.onchange=show;show();
  }catch(e){status.textContent=e.message;select.hidden=true}
  apply.onclick=()=>{const w=weeks.find(x=>x.week===select.value);if(!w)return;
    if(meetingStarted(F)&&!confirm('Esta reunión tiene tiempos. ¿Cargar igualmente?'))return;
    applyWT(w);save();render();d.close();toast('La Atalaya cargada.')};
}
function showMenu(){
  if(smartAnyLive()){const d=dialog('Durante la reunión',h('div',{class:'menu-list'},h('button',{class:'menu-item',onclick:()=>{d.close();smartQuickNotes()}},'✎ Bloc del presidente'),h('button',{class:'menu-item',onclick:()=>{d.close();smartRead()}},'Modo lectura'),h('button',{class:'menu-item',onclick:()=>{d.close();proIncidentsDialog()}},'Resolver imprevistos'),h('button',{class:'menu-item',onclick:()=>{d.close();proToggleFocus()}},proData().focus?'Cambiar a vista detallada':'Modo concentración'),h('button',{class:'menu-item',onclick:()=>{d.close();undo()}},'↶ Deshacer último cambio de tiempo'),h('button',{class:'menu-item danger',onclick:()=>{d.close();endMeeting()}},'Finalizar reunión…')));return}
  const b=(t,f,cls)=>h('button',{type:'button',class:'menu-item'+(cls?' '+cls:''),onclick:()=>{d.close();f()}},t);
  const list=h('div',{class:'menu-list'},
    b('📤 Enviar preparación por archivo',()=>shareFile('Mi-Presidencia-reunion.json')),
    b('📥 Recibir preparación por archivo',importFile),
    b('💾 Copias y recuperación',evoBackups),
    b('📚 Historial de presidencias',evoHistory),
    b('🔄 Sincronizar dispositivos',evoSyncDialog),
    b('🎨 Apariencia y pantalla dividida',evoAppearance),
    b('📋 Preparación guiada',smartContinue),
    b('📚 Biblioteca de textos',()=>proLibrary()),
    b('Asistente de preparación',proAssistant),
    b('Calendario de presidencias',proCalendar),
    b('Fichas de participantes',proProfileList),
    b('Evaluación personal',proEvaluations),
    b(proData().focus?'Modo concentración: activado':'Modo concentración: desactivado',proToggleFocus),
    b('✎ Bloc del presidente',smartQuickNotes),
    b('⏱ Previsión de horario',smartTimeSettings),
    b('Modo lectura',()=>smartRead()),
    b('📄 Programa de la congregación',showPrograma),
    b('👥 Teléfonos e historial',showHermanos),
    b('↶ Deshacer último cambio de tiempo',undo),
    b('⏱ Poner a cero los tiempos',resetTimes,'danger'),
    b('🗒 Preparar reunión nueva',newMeeting,'danger'),
    h('a',{class:'menu-item subtle',href:'clasica.html'},'Abrir la versión anterior'),
    h('p',{class:'hint'},'Versión '+VERSION+(saveOK?' · guardado en este dispositivo':' · ¡no se puede guardar!')));
  const d=dialog('Opciones',list);
}

/* ===================== pantalla encendida ===================== */
let lockObj=null;
async function wake(){
  const want=!document.hidden&&(S.total.started!=null||F.total.started!=null);
  try{
    if(want&&!lockObj&&navigator.wakeLock){lockObj=await navigator.wakeLock.request('screen');lockObj.addEventListener('release',()=>{lockObj=null})}
    else if(!want&&lockObj){await lockObj.release();lockObj=null}
  }catch(e){lockObj=null}
}

/* ===================== arranque ===================== */
$('#tabSemana').onclick=()=>smartSwitch('semana');
$('#tabFinde').onclick=()=>smartSwitch('finde');
$('#lockBtn').onclick=()=>lock(!UI.locked);
$('#guideBtn').onclick=()=>UI.view==='semana'?showGuide():showWT();
$('#avisosBtn').onclick=showAvisos;
$('#menuBtn').onclick=showMenu;
$('#hzNav')?.querySelectorAll('button').forEach(b=>b.onclick=()=>hzGoto(b.dataset.section));
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();wake();ensureWeek()}});
setInterval(()=>{if(!document.hidden)tick()},250);
window.addEventListener('pagehide',()=>{save();evoBackup('Al cerrar');});
// Al abrir, si hay una parte en marcha, se abre esa.
{if(smartLive(S)){UI.view='semana';UI.locked=true}else if(smartLive(F)){UI.view='finde';UI.locked=true}const m=M(),cur=running(m)||inCounsel(m)||pendingCounsel(m);if(cur)UI.open=cur.id}
proData();evoInit();nameList();render();wake();ensureWeek();loadSongs();
if(UI.migrated)toast('Tu preparación se ha traído de la versión anterior.');
// Sin conexión y actualizaciones seguras (nunca durante una reunión)
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){
  const had=!!navigator.serviceWorker.controller;let reloading=false,reg=null;
  const busy=()=>S.total.started!=null||F.total.started!=null||!!document.querySelector('dialog[open]')||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);
  const apply=()=>{if(reg&&reg.waiting&&!busy())reg.waiting.postMessage('skipWaiting')};
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had||reloading)return;reloading=true;save();location.reload()});
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>{reg=r;apply();
    r.addEventListener('updatefound',()=>{const w=r.installing;w?.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)apply()})});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){r.update().catch(()=>{});apply()}});
    setInterval(apply,30000);r.update().catch(()=>{});
  }).catch(()=>{});
}
