'use strict';
// v61 · Lo básico a la vista, para usarla sin tener que recordar dónde está cada cosa.
//  · «Guía de la semana» siempre visible arriba (nunca se quita).
//  · Menú «Opciones» corto con lo de cada semana; todo lo demás dentro de «Más opciones».
//  · Los extras que no se usan (frases sugeridas, cuenta atrás, columna de progreso, aviso de
//    retraso) dejan de verse; un interruptor en «Más opciones» los recupera.
// No se borra ninguna función: solo cambia dónde está.
(()=>{
  const weekday=typeof state!=='undefined'&&typeof ProgramStore!=='undefined';
  const weekendPage=typeof weekendValidate==='function';
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
  const safe=(name,fn)=>{try{fn()}catch(e){console.error('v61 '+name,e)}};
  const EXTRAS='presidencia-extras';
  const extrasOn=()=>{try{return localStorage.getItem(EXTRAS)==='1'}catch(e){return false}};
  document.body.classList.toggle('extras-on',extrasOn());
  if(!weekday&&!weekendPage)return;

  /* ---------- Guía de la semana: siempre a mano ---------- */
  function openGuide(){
    const btn=document.getElementById('guideOpen');if(!btn)return;
    if(document.body.classList.contains('prep-locked')){
      if(!confirm('La preparación está bloqueada. ¿Desbloquearla para cargar la guía de la semana?'))return;
      window.setPreparationLock?.(false);
    }
    btn.dataset.v61Direct='1';
    btn.click();
    delete btn.dataset.v61Direct;
  }
  if(weekday)safe('guia',()=>{
    const guide=document.getElementById('guideOpen');if(!guide)return;
    guide.textContent='📖 Guía de la semana';
    // Desde el menú también pasa por el aviso del candado.
    guide.addEventListener('click',e=>{
      if(guide.dataset.v61Direct)return;
      if(document.body.classList.contains('prep-locked')){e.preventDefault();e.stopImmediatePropagation();openGuide()}
    },true);
    const quick=el('button','guide-quick','📖 Guía de la semana');
    quick.type='button';quick.onclick=openGuide;
    const bar=document.querySelector('.presidencia-bar');
    const lock=bar?.querySelector('.lock-toggle');
    if(lock)lock.before(quick);else bar?.prepend(quick);
  });

  /* ---------- Menú corto + «Más opciones» ---------- */
  function buildMore(menu,quickSelectors,anchorAfter){
    const quick=el('div','menu-quick');
    for(const s of quickSelectors){const n=menu.querySelector(s);if(n)quick.append(n)}
    const more=el('details','more-options');
    const sum=el('summary','','Más opciones');
    more.append(sum);
    // Interruptor de extras, lo primero dentro de «Más opciones».
    const extras=el('button','extras-toggle');extras.type='button';
    const paint=()=>{const on=document.body.classList.contains('extras-on');extras.textContent=on?'Extras visibles: sí (frases, cuenta atrás…)':'Extras visibles: no (frases, cuenta atrás…)';extras.setAttribute('aria-pressed',String(on))};
    extras.onclick=()=>{const on=!document.body.classList.contains('extras-on');document.body.classList.toggle('extras-on',on);try{localStorage.setItem(EXTRAS,on?'1':'0')}catch(e){}paint()};
    paint();
    const inner=el('div','more-options-body');
    inner.append(extras);
    for(const child of [...menu.children]){
      if(child===quick||child===more||child.classList.contains('tools-menu-heading'))continue;
      inner.append(child);
    }
    // Quita bloques que hayan quedado vacíos (solo con su título).
    inner.querySelectorAll('.menu-group').forEach(g=>{if(!g.querySelector('button,label,details,select,input,small.storage-info'))g.remove()});
    more.append(inner);
    if(anchorAfter)anchorAfter.after(quick);else menu.prepend(quick);
    quick.after(more);
    return {quick,more};
  }
  if(weekday)safe('menu',()=>{
    const menu=document.getElementById('toolsMenu');if(!menu)return;
    const heading=menu.querySelector('.tools-menu-heading');
    buildMore(menu,['#guideOpen','.notify-menu','#edit','#summaryOpen','#undoMenu','#stopTotal'],heading);
    // El botón del menú dice lo que es.
    const toggle=document.getElementById('toolsToggle');
    if(toggle&&!toggle.querySelector('.v61-label')){
      toggle.setAttribute('aria-label','Opciones');
      const lab=el('span','v61-label','Opciones');toggle.append(lab);
    }
  });
  if(weekendPage)safe('menu-finde',()=>{
    const menu=document.querySelector('.weekend-footer');if(!menu)return;
    buildMore(menu,['#finishWeekend','.notify-menu'],null);
    const sum=document.querySelector('.weekend-tools>summary');
    if(sum)sum.textContent='☰ Opciones de la reunión';
  });
})();
