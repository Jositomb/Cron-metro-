'use strict';
// Caché para usar Mi Presidencia sin conexión.
// La app nueva es imprescindible; la versión anterior (clasica.html y sus archivos) se guarda si se puede.
const CACHE='cronometro-reunion-v62',BASE=new URL('./',self.location.href);
const ASSETS=['./index.html','./mp.js?v=62','./mp.css?v=62','./manifest.webmanifest'];
const OPTIONAL=['./icon.svg','./icon-180.png','./icon-192.png','./icon-512.png','./clasica.html','./actualizar.html','./heartbeat.js?v=62','./robust.js?v=62','./big-clock.js?v=62','./mejoras.css?v=62','./apariencia.css?v=62','./facil.js?v=62','./unica.js?v=62','./avisos.js?v=62','./resaltar.js?v=62','./seguro.js?v=62','./sencillo.js?v=62','./claro.js?v=62','./basico.js?v=62','./basico.css?v=62','./claro.css?v=62','./distintivo.css?v=62','./clarity.js?v=62','./presidencia.css?v=62','./presidencia.js?v=62','./weekday.html','./weekend.html','./portal.css?v=62','./home.js?v=62','./weekend.js?v=62','./app.css?v=62','./polish.css?v=62','./colour.css?v=62','./outline-model.js?v=62','./outline-view.js?v=62','./model.js?v=62','./timers.js?v=62','./storage.js?v=62','./app.js?v=62','./programs.js?v=62','./inline-edit.js?v=62','./sections.js?v=62','./lesson-panel.js?v=62','./support.js?v=62','./offline.js?v=62','./menu.js?v=62','./ink.js?v=62','./new-meeting.js?v=62','./guide-import.js?v=62','./guide-index.json'];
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
  if(/^guide-(?:index|\d{4}-\d{2}-\d{2})\.json$/.test(rel)){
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
