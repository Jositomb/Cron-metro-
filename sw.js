'use strict';
// Caché para usar Mi Presidencia sin conexión.
// La app nueva es imprescindible; la versión anterior (clasica.html y sus archivos) se guarda si se puede.
const CACHE='cronometro-reunion-v69',BASE=new URL('./',self.location.href);
const ASSETS=['./index.html','./programa.js?v=69','./mp.js?v=69','./mp.css?v=69','./manifest.webmanifest'];
const OPTIONAL=['./pdfjs.js','./pdfjs.worker.js','./icon.svg','./icon-180.png','./icon-192.png','./icon-512.png','./clasica.html','./actualizar.html','./heartbeat.js?v=69','./robust.js?v=69','./big-clock.js?v=69','./mejoras.css?v=69','./apariencia.css?v=69','./facil.js?v=69','./unica.js?v=69','./avisos.js?v=69','./resaltar.js?v=69','./seguro.js?v=69','./sencillo.js?v=69','./claro.js?v=69','./basico.js?v=69','./basico.css?v=69','./claro.css?v=69','./distintivo.css?v=69','./clarity.js?v=69','./presidencia.css?v=69','./presidencia.js?v=69','./weekday.html','./weekend.html','./portal.css?v=69','./home.js?v=69','./weekend.js?v=69','./app.css?v=69','./polish.css?v=69','./colour.css?v=69','./outline-model.js?v=69','./outline-view.js?v=69','./model.js?v=69','./timers.js?v=69','./storage.js?v=69','./app.js?v=69','./programs.js?v=69','./inline-edit.js?v=69','./sections.js?v=69','./lesson-panel.js?v=69','./support.js?v=69','./offline.js?v=69','./menu.js?v=69','./ink.js?v=69','./new-meeting.js?v=69','./guide-import.js?v=69','./guide-index.json','./watchtower.json'];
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
  if(/^(?:guide-(?:index|\d{4}-\d{2}-\d{2})|watchtower)\.json$/.test(rel)){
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
