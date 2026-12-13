'use strict';
// Caché para usar Mi Presidencia sin conexión.
// La app nueva es imprescindible; la versión anterior (clasica.html y sus archivos) se guarda si se puede.
const CACHE='cronometro-reunion-v65',BASE=new URL('./',self.location.href);
const ASSETS=['./index.html','./mp.js?v=65','./mp.css?v=65','./manifest.webmanifest'];
const OPTIONAL=['./icon.svg','./icon-180.png','./icon-192.png','./icon-512.png','./clasica.html','./actualizar.html','./heartbeat.js?v=65','./robust.js?v=65','./big-clock.js?v=65','./mejoras.css?v=65','./apariencia.css?v=65','./facil.js?v=65','./unica.js?v=65','./avisos.js?v=65','./resaltar.js?v=65','./seguro.js?v=65','./sencillo.js?v=65','./claro.js?v=65','./basico.js?v=65','./basico.css?v=65','./claro.css?v=65','./distintivo.css?v=65','./clarity.js?v=65','./presidencia.css?v=65','./presidencia.js?v=65','./weekday.html','./weekend.html','./portal.css?v=65','./home.js?v=65','./weekend.js?v=65','./app.css?v=65','./polish.css?v=65','./colour.css?v=65','./outline-model.js?v=65','./outline-view.js?v=65','./model.js?v=65','./timers.js?v=65','./storage.js?v=65','./app.js?v=65','./programs.js?v=65','./inline-edit.js?v=65','./sections.js?v=65','./lesson-panel.js?v=65','./support.js?v=65','./offline.js?v=65','./menu.js?v=65','./ink.js?v=65','./new-meeting.js?v=65','./guide-import.js?v=65','./guide-index.json'];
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
