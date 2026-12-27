'use strict';
// Caché para usar Mi Presidencia sin conexión.
// La app nueva es imprescindible; la versión anterior (clasica.html y sus archivos) se guarda si se puede.
const CACHE='cronometro-reunion-v75',BASE=new URL('./',self.location.href);
const ASSETS=['./index.html','./programa.js?v=75','./mp.js?v=75','./mp.css?v=75','./evolution.css?v=75','./evolution.js?v=75','./smart.js?v=75','./smart.css?v=75','./pro.js?v=75','./pro.css?v=75','./manifest.webmanifest'];
const OPTIONAL=['./pdfjs.js','./pdfjs.worker.js','./icon.svg','./icon-180.png','./icon-192.png','./icon-512.png','./clasica.html','./actualizar.html','./heartbeat.js?v=75','./robust.js?v=75','./big-clock.js?v=75','./mejoras.css?v=75','./apariencia.css?v=75','./facil.js?v=75','./unica.js?v=75','./avisos.js?v=75','./resaltar.js?v=75','./seguro.js?v=75','./sencillo.js?v=75','./claro.js?v=75','./basico.js?v=75','./basico.css?v=75','./claro.css?v=75','./distintivo.css?v=75','./clarity.js?v=75','./presidencia.css?v=75','./presidencia.js?v=75','./weekday.html','./weekend.html','./portal.css?v=75','./home.js?v=75','./weekend.js?v=75','./app.css?v=75','./polish.css?v=75','./colour.css?v=75','./outline-model.js?v=75','./outline-view.js?v=75','./model.js?v=75','./timers.js?v=75','./storage.js?v=75','./app.js?v=75','./programs.js?v=75','./inline-edit.js?v=75','./sections.js?v=75','./lesson-panel.js?v=75','./support.js?v=75','./offline.js?v=75','./menu.js?v=75','./ink.js?v=75','./new-meeting.js?v=75','./guide-import.js?v=75','./guide-index.json','./watchtower.json','./songs.json'];
const ALL=[...ASSETS,...OPTIONAL];
async function store(cache,path,required){
  const url=new URL(path,BASE),fresh=new URL(url);
  if(!fresh.searchParams.has('v'))fresh.searchParams.set('sw',CACHE);
  try{const r=await fetch(new Request(fresh.href,{cache:'no-store'}));if(!r.ok)throw Error(path+' '+r.status);await cache.put(url.href,r)}
  catch(e){if(required)throw e}
}
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(async c=>{
  await Promise.all(ASSETS.map(p=>store(c,p,true)));
  await Promise.all(OPTIONAL.map(p=>store(c,p,false)));
})));
// Solo se activa una versión nueva cuando la página lo pide (sin reunión en marcha).
self.addEventListener('message',e=>{if(e.data==='skipWaiting')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('cronometro-reunion-v')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.origin!==BASE.origin||!url.pathname.startsWith(BASE.pathname)||url.pathname.endsWith('/version.json'))return;
  const rel=url.pathname.slice(BASE.pathname.length)||'index.html';
  if(/^(?:guide-(?:index|\d{4}-\d{2}-\d{2})|watchtower|songs)\.json$/.test(rel)){
    e.respondWith(caches.open(CACHE).then(async c=>{
      try{const r=await fetch(e.request);if(r.ok){await c.put(new URL(rel,BASE).href,r.clone());return r}}catch(err){}
      return (await c.match(e.request,{ignoreSearch:true}))||new Response('Sin guía disponible sin conexión',{status:503});
    }));return;
  }
  if(!ALL.some(p=>p.replace('./','').split('?')[0]===rel))return;
  e.respondWith(caches.open(CACHE).then(async c=>{
    if(e.request.mode==='navigate'){const page=await c.match(new URL(rel,BASE).href,{ignoreSearch:true});return page||fetch(e.request)}
    const exact=await c.match(e.request);if(exact)return exact;
    try{return await fetch(e.request)}catch(err){const any=await c.match(e.request,{ignoreSearch:true});if(any)return any;throw err}
  }));
});
