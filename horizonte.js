/* V76 Horizonte: navigation and presentation only; V75 models remain unchanged. */
'use strict';
let hzSection='inicio',hzDataOpen=false;
const hzLabels={inicio:'Inicio',programa:'Programa',mas:'Más'};
function hzGoto(section,scroll=true){
  if(!Object.prototype.hasOwnProperty.call(hzLabels,section))return;
  if(smartAnyLive())return;
  hzSection=section;UI.open=null;render();if(scroll)scrollTo(0,0)
}
function hzProgram(){if(!smartAnyLive())hzSection='programa'}
function hzNewView(){hzSection='inicio';hzDataOpen=false}
function hzHeader(m){
  const active=smartAnyLive();document.body.dataset.hz=active?'reunion':hzSection;
  document.body.classList.toggle('hz-live',active);document.body.classList.toggle('hz-ended',!active&&!!m.endedAt);
  const nav=$('#hzNav');if(nav){nav.hidden=active;for(const b of nav.querySelectorAll('button')){const on=b.dataset.section===hzSection;b.setAttribute('aria-selected',String(on));b.classList.toggle('selected',on)}}
  const text=$('#hzDate');if(text)text.textContent=new Date().toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'});
  const name=$('#hzName');if(name)name.textContent=UI.view==='semana'?'Entre semana':'Fin de semana';
}
function hzWeek(m){if(m===S)return m.label|| (m.week?'Semana del '+shortDate(m.week):'Elige la semana');return m.wtWeek?'Semana del '+shortDate(m.wtWeek):'Elige la semana'}
function hzTime(m){const ms=smartForecast(m).planned,mins=Math.round(ms/60000);return Math.floor(mins/60)?Math.floor(mins/60)+' h'+(mins%60?' '+mins%60+' min':''):mins+' min'}
function hzIcon(label){return {'Programa':'▤','La Atalaya':'▤','Nombres y canciones':'♬','Avisos':'✓','Notas y anuncios':'✎'}[label]||'·'}
function hzTile(icon,title,sub,fn,cls=''){
  return h('button',{class:'hz-tile '+cls,onclick:fn,type:'button'},h('span',{class:'hz-icon','aria-hidden':'true'},icon),h('span',{class:'hz-tile-copy'},h('b',{},title),sub?h('small',{},sub):null),h('span',{class:'hz-chevron','aria-hidden':'true'},'›'))
}
function hzHome(main,m){
  if(m.endedAt){
    main.append(h('section',{class:'hz-hero hz-ended'},h('div',{class:'hz-hero-copy'},h('small',{},hzWeek(m)),h('h1',{},'Reunión finalizada'),h('p',{},'Tiempo registrado · '+fmt(val(m.total))),h('button',{class:'hz-primary',onclick:()=>proCloseSummary(m)},'Ver resumen y próxima reunión')),h('div',{class:'hz-orbit hz-finished'},'✓')));
    main.append(h('div',{class:'hz-quick'},hzTile('◷','Historial','Reuniones anteriores',evoHistory),hzTile('▦','Evaluación','Tiempos reales y previstos',proEvaluations),hzTile('▦','Calendario','Próximas presidencias',proCalendar)));
    return;
  }
  const steps=prepSteps(),n=steps.filter(s=>s.done).length,total=steps.length,all=n===total;
  const title=all?'Todo preparado':'Prepara tu reunión';
  const pl=people(),sent=pl.filter(x=>avisado(x.key,x.name)).length;
  const np=UI.view==='semana'?nextPresidency():null;
  const partsCount=m.parts.length;
  const hero=h('section',{class:'hz-hero'},h('div',{class:'hz-hero-copy'},
    h('span',{class:'hz-status'},h('i',{}),all?'Todo listo':n?'En preparación':'Por preparar'),
    h('h1',{},title),h('p',{},hzWeek(m)),h('div',{class:'hz-hero-meta'},h('span',{},partsCount+' '+(partsCount===1?'parte':'partes')),h('span',{},hzTime(m))),
    h('button',{class:'hz-primary',onclick:all?()=>hzGoto('programa'):smartContinue},all?'Revisar programa':'Continuar preparación',h('span',{'aria-hidden':'true'},'›'))),
    h('div',{class:'hz-orbit',style:'--hz-progress:'+(n/total*100)+'%'},h('div',{class:'hz-orbit-inner'},h('strong',{},Math.round(n/total*100)+'%'),h('small',{},n+' de '+total))));
  main.append(hero);
  const prep=h('section',{class:'hz-section'},h('div',{class:'hz-section-head'},h('h2',{},'Preparación')),h('div',{class:'hz-steps'},...steps.map((s,i)=>h('button',{class:'hz-step'+(s.done?' complete':''),onclick:s.go,type:'button'},h('span',{class:'hz-step-mark hue-'+i,'aria-hidden':'true'},s.done?'✓':hzIcon(s.label)),h('span',{class:'hz-step-copy'},h('b',{},s.label),h('small',{},s.sub)),h('span',{class:'hz-chevron','aria-hidden':'true'},'›')))));
  main.append(prep);
  const quick=h('section',{class:'hz-section hz-shortcuts'},h('h2',{},'Accesos rápidos'),h('div',{class:'hz-quick'},hzTile('✎','Bloc',smartData(m).notes?'Con anotaciones':'Anotar ideas',smartQuickNotes),hzTile('▦','Calendario',np?(np.week===mondayISO()?'Presides esta semana':'Semana del '+shortDate(np.week)):'Próximas fechas',proCalendar),hzTile('▤','Biblioteca','Tus textos',()=>proLibrary()),hzTile('◎','Asistente','Preparar con ChatGPT',proAssistant)));
  main.append(quick);
  main.append(h('p',{id:'evoStatus',class:'hz-storage'},saveOK?(evoSync.enabled?'Sincronización configurada':'Guardado en este dispositivo'):'No se puede guardar'));
}
function hzMeetingWrap(m){
  const data=meetingCard(m);
  const dt=h('details',{class:'hz-data'},h('summary',{},h('span',{},'Datos de la reunión'),h('span',{class:'hz-data-caption'},m.meeting.chairman||'Presidente, canciones y oraciones')),data);
  dt.open=hzDataOpen;
  dt.addEventListener('toggle',()=>{hzDataOpen=dt.open});
  return dt
}
function hzProgramIntro(m){
  const count=m.parts.length;
  return h('section',{class:'hz-program-head'},h('div',{},h('h1',{},'Programa'),h('p',{},hzWeek(m))),h('div',{class:'hz-program-count'},h('strong',{},count),h('small',{},'partes')))
}
function hzMore(main){
  const add=(icon,title,sub,fn)=>hzTile(icon,title,sub,fn,'hz-menu-tile');
  const group=(title,rows,open=false)=>{const d=h('details',{class:'hz-more-group'},h('summary',{},title,h('span',{'aria-hidden':'true'},'⌄')),h('div',{class:'hz-menu-list'},...rows));d.open=open;return d};
  main.append(h('div',{class:'hz-page-title'},h('h1',{},'Más'),h('p',{},'Tus herramientas y ajustes')));
  main.append(group('Preparar',[
    add('▤','Programa de congregación','Importar PDF o texto',showPrograma),
    add('◎','Asistente','Instrucciones para ChatGPT',proAssistant),
    add('▤','Biblioteca personal','Guardar y reutilizar textos',()=>proLibrary()),
    add('▦','Calendario','Exportar próximas presidencias',proCalendar),
    add('✎','Bloc del presidente','Notas de la reunión',smartQuickNotes),
    add('◉','Modo lectura','Ver notas de una asignación',()=>smartRead())
  ],true));
  main.append(group('Historial y participantes',[
    add('◷','Historial de presidencias','Reuniones archivadas',evoHistory),
    add('▥','Evaluación personal','Comparar tiempos',proEvaluations),
    add('♙','Fichas de participantes','Notas e historial privados',proProfileList),
    add('☎','Agenda','Teléfonos y participantes',showHermanos)
  ]));
  main.append(group('Ajustes',[
    add('◐','Apariencia','Temas y pantalla dividida',evoAppearance),
    add('◷','Horario estimado','Canciones y transiciones',smartTimeSettings),
    add('◎','Modo concentración',proData().focus?'Activado':'Desactivado',proToggleFocus),
    add('↔','Sincronización','Configurar dispositivos',evoSyncDialog),
    add('↧','Copias y recuperación','Exportar o restaurar',evoBackups),
    add('⇧','Enviar preparación','Compartir por archivo',()=>shareFile('Mi-Presidencia-reunion.json')),
    add('⇩','Recibir preparación','Importar desde archivo',importFile)
  ]));
  main.append(group('Gestión de la reunión',[
    add('▤','Preparación guiada','Continuar los pasos pendientes',smartContinue),
    add('↶','Deshacer','Último cambio de tiempo',undo),
    add('↺','Poner tiempos a cero','Reiniciar la reunión',resetTimes),
    add('＋','Preparar reunión nueva','Comenzar otra preparación',newMeeting),
    h('a',{class:'hz-tile hz-menu-tile',href:'clasica.html'},h('span',{class:'hz-icon'},'↗'),h('span',{class:'hz-tile-copy'},h('b',{},'Versión clásica'),h('small',{},'Abrir la interfaz anterior')),h('span',{class:'hz-chevron'},'›'))
  ]));
  main.append(h('p',{id:'evoStatus',class:'hz-storage'},'Mi Presidencia · V'+VERSION+' · '+(saveOK?'Guardado local':'No se puede guardar')));
}
