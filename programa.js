/* Mi Presidencia · Programa de la congregación (Vida y Ministerio)
   Lee el programa impreso (PDF o texto pegado) y saca, semana a semana,
   las partes con sus nombres, canciones y oraciones. Sin conexión: todo se hace en el dispositivo. */
'use strict';
const PROG_MONTHS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const progNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
const progMonth=s=>PROG_MONTHS.indexOf(progNorm(s));
const progISO=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const progClean=s=>String(s||'').replace(/\s+/g,' ').replace(/\s+([.,;:)])/g,'$1').trim();
// Nombre al final de una línea (quita puntos sueltos del final: «José M. Méndez B.» se conserva).
const progName=s=>progClean(s).replace(/^[-–:·]\s*/,'').slice(0,120);

const MONTH_RE='(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)';
const WEEK_HEAD=new RegExp('^(\\d{1,2})(?:\\s+de\\s+'+MONTH_RE+')?(?:\\s+de\\s+(\\d{4}))?\\s*(?:-|–|a)\\s*(\\d{1,2})\\s+de\\s+'+MONTH_RE+'(?:\\s+de\\s+(\\d{4}))?\\s*(?:\\|\\s*(.*?))?(?:\\s+semana\\s+\\d+)?\\s*$','i');

function parseProgram(text){
  const lines=String(text||'').replace(/\r/g,'').split('\n').map(progClean).filter(Boolean);
  // Año del documento: «NOVIEMBRE Y DICIEMBRE DE 2026», «Impreso el 24/11/2026» o el año de hoy.
  let docYear=null;
  for(const l of lines){const m=l.match(/\bde\s+(20\d\d)\b/i)||l.match(/\/(20\d\d)\b/);if(m){docYear=+m[1];break}}
  if(!docYear)docYear=new Date().getFullYear();
  const weeks={};let w=null,section='',lastPart=null,firstMonth=null,afterConclusion=false;
  const SECTIONS={'tesoros de la biblia':'TESOROS DE LA BIBLIA','seamos mejores maestros':'SEAMOS MEJORES MAESTROS','nuestra vida cristiana':'NUESTRA VIDA CRISTIANA'};
  for(const raw of lines){
    const l=raw.replace(/^(\d+)\.(?=\S)/,'$1. ');
    const head=l.match(WEEK_HEAD);
    if(head){
      const [,d1,m1,y1,d2,m2,y2,reading]=head;
      let month=progMonth(m1||m2);if(month<0)month=progMonth(m2);
      if(!m1&&+d1>+d2)month=(month+11)%12;
      if(firstMonth==null)firstMonth=month;
      let year=+(y1||y2||docYear);
      if(!y1&&!y2&&month<firstMonth-6)year=docYear+1;
      if(!y1&&y2&&m1&&progMonth(m1)>progMonth(m2))year=+y2-1;
      const start=new Date(year,month,+d1);
      const monday=new Date(start.getFullYear(),start.getMonth(),start.getDate()-(start.getDay()+6)%7);
      const end=new Date(monday.getFullYear(),monday.getMonth(),monday.getDate()+6);
      const label=monday.getDate()+(monday.getMonth()!==end.getMonth()?' de '+PROG_MONTHS[monday.getMonth()]:'')+'-'+end.getDate()+' de '+PROG_MONTHS[end.getMonth()]+(reading?' · '+progClean(reading).replace(/\b([A-ZÁÉÍÓÚÑ])([A-ZÁÉÍÓÚÑ]+)\b/g,(x,a,b)=>a+b.toLowerCase()):'');
      w={week:progISO(monday),label,chairman:'',openingSong:'',openingPrayer:'',middleSong:'',closingSong:'',closingPrayer:'',parts:[],note:''};
      weeks[w.week]=w;section='';lastPart=null;afterConclusion=false;continue;
    }
    if(!w)continue;
    if(/^programa de la reuni[oó]n|^impreso el|^(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+y\s+/i.test(l))continue;
    const sec=SECTIONS[progNorm(l)];
    if(sec){section=sec;lastPart=null;continue}
    let m;
    if((m=l.match(/^canci[oó]n\s+(\d{1,3})\s+oraci[oó]n\s*(.*)$/i))){
      if(!w.openingSong&&!w.parts.length){w.openingSong=m[1];w.openingPrayer=progName(m[2])}
      else{w.closingSong=m[1];w.closingPrayer=progName(m[2])}
      lastPart=null;continue;
    }
    if((m=l.match(/^canci[oó]n\s+(\d{1,3})\s*$/i))){if(!w.middleSong)w.middleSong=m[1];lastPart=null;continue}
    if((m=l.match(/^palabras de introducci[oó]n\s*\((\d+)\s*mins?\.?\)\s*(.*)$/i))){
      w.chairman=progName(m[2]);w.parts.push({kind:'opening',title:'Palabras de introducción',min:+m[1],person:w.chairman});lastPart=null;continue;
    }
    if((m=l.match(/^palabras de conclusi[oó]n\s*\((\d+)\s*mins?\.?\)\s*(.*)$/i))){
      w.parts.push({kind:'conclusion',title:'Palabras de conclusión',min:+m[1],person:progName(m[2])||w.chairman});afterConclusion=true;lastPart=null;continue;
    }
    if((m=l.match(/^(\d{1,2})\.\s*(.+)\s*\((\d{1,3})\s*mins?\.?\)\s*(.*)$/i))){
      const [,n,t,min,who]=m;let title=progClean(t).replace(/\.$/,'');
      const kind=progKind(section,title);
      let lesson='';const lm=title.match(/\((th lecci[oó]n \d+)\)\.?$/i);
      if(lm){lesson=lm[1];title=title.replace(/\s*\(th lecci[oó]n \d+\)\.?$/i,'')}
      lastPart={n:+n,kind,section:['opening','conclusion'].includes(kind)?'':section,title,min:+min,person:progName(who),companion:'',reader:'',detail:'',lesson};
      w.parts.push(lastPart);continue;
    }
    if(/^visita|superintendente|asamblea|conmemoraci/i.test(l)&&!lastPart){w.note=progClean((w.note?w.note+' · ':'')+l);continue}
    if(lastPart){
      // Línea de detalle: ayudante, lector, lección…
      let rest=l;
      const am=rest.match(/^(.*?)\bAyudante:?\s*(.*)$/);
      if(am){lastPart.companion=progName(am[2]);rest=am[1]}
      const rm=rest.match(/^(.*?)\.?\s*\bLectura:?\s+([A-ZÁÉÍÓÚÑ].*)$/);
      if(rm&&lastPart.kind==='study'){lastPart.reader=progName(rm[2]);rest=rm[1]}
      if(!am&&['student'].includes(lastPart.kind)){
        // «… (lmd lección 12 punto 3). María Rega»: el nombre tras la última frase es el ayudante.
        const nm=rest.match(/^(.*\)\.)\s+([A-ZÁÉÍÓÚÑ][^\s.()]*\.?(?:\s+(?:de\s+|del\s+)?[A-ZÁÉÍÓÚÑ][^\s.()]*\.?){1,3})$/);
        if(nm){lastPart.companion=progName(nm[2]);rest=nm[1]}
      }
      const th=rest.match(/\((th lecci[oó]n \d+)\)/i);if(th&&!lastPart.lesson)lastPart.lesson=th[1];
      rest=progClean(rest).replace(/[.\s]+$/,'');
      if(rest)lastPart.detail=progClean((lastPart.detail?lastPart.detail+' ':'')+rest+'.');
      continue;
    }
  }
  // Solo semanas con contenido.
  for(const k of Object.keys(weeks))if(weeks[k].parts.filter(p=>p.n).length<3)delete weeks[k];
  return weeks;
}
function progKind(section,title){
  const t=progNorm(title);
  if(section==='TESOROS DE LA BIBLIA'){if(t.startsWith('lectura de la biblia'))return 'reading';if(t.startsWith('busquemos perlas'))return 'pearls';return 'treasure'}
  if(section==='SEAMOS MEJORES MAESTROS'){if(/^discurso\b/.test(t))return 'studentTalk';return 'student'}
  if(t.startsWith('estudio biblico de la congregacion'))return 'study';
  return 'living';
}

/* ---------- PDF → texto (pdf.js se carga solo al importar) ---------- */
function loadPdfJs(){
  if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
  return new Promise((ok,ko)=>{
    const s=document.createElement('script');s.src='pdfjs.js';
    s.onload=()=>{const lib=window.pdfjsLib;if(!lib)return ko(Error('No se pudo cargar el lector de PDF.'));lib.GlobalWorkerOptions.workerSrc='pdfjs.worker.js';ok(lib)};
    s.onerror=()=>ko(Error('No se pudo cargar el lector de PDF. La primera vez necesitas conexión.'));
    document.head.append(s);
  });
}
async function pdfToText(file){
  const lib=await loadPdfJs();
  const doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
  const out=[];
  for(let i=1;i<=Math.min(doc.numPages,40);i++){
    const page=await doc.getPage(i),tc=await page.getTextContent();
    const items=tc.items.filter(x=>x.str&&x.str.trim()).map(x=>({s:x.str,x:x.transform[4],y:x.transform[5],w:x.width||0,h:Math.abs(x.transform[3])||10}));
    out.push(...itemsToLines(items));
  }
  return out.join('\n');
}
// Agrupa los trozos de texto por renglón (misma altura) y los ordena de izquierda a derecha.
// Si una página tiene dos columnas (dos semanas lado a lado), se lee primero la izquierda.
function itemsToLines(items){
  const heads=items.filter(x=>WEEK_HEAD.test(progClean(x.s))||/^\d{1,2}\s*-\s*\d{1,2}\s+DE\s+/i.test(x.s));
  let split=null;
  for(const a of heads)for(const b of heads)if(Math.abs(a.y-b.y)<4&&b.x-a.x>150)split=Math.max(split||0,b.x-5);
  const cols=split?[items.filter(x=>x.x<split),items.filter(x=>x.x>=split)]:[items];
  const out=[];
  for(const col of cols){
    const sorted=[...col].sort((a,b)=>b.y-a.y||a.x-b.x),rows=[];
    for(const it of sorted){const r=rows.find(r=>Math.abs(r.y-it.y)<=Math.max(2.5,it.h*0.35));if(r)r.items.push(it);else rows.push({y:it.y,items:[it]})}
    rows.sort((a,b)=>b.y-a.y);
    for(const r of rows){
      r.items.sort((a,b)=>a.x-b.x);let line='',end=null;
      for(const it of r.items){if(end!=null&&it.x-end>it.h*0.15&&!/\s$/.test(line)&&!/^\s/.test(it.s))line+=' ';line+=it.s;end=it.x+it.w}
      out.push(line);
    }
  }
  return out;
}
if(typeof module!=='undefined')module.exports={parseProgram,itemsToLines};
