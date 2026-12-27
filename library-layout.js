(() => {
'use strict';
const q=(sel)=>document.querySelector(sel);
const all=(sel)=>Array.from(document.querySelectorAll(sel));
let view='library';
const allowed=new Set(['home','library','import','favorites','stats','backup','settings']);
function show(next, setTab=true, scroll=true){
 if(!allowed.has(next))next='home';
 view=next;document.body.dataset.view=next;
 all('[data-screen]').forEach(el=>{el.hidden=!el.dataset.screen.split(' ').includes(next)});
 all('.side-nav [data-view]').forEach(el=>{if(el.dataset.view===next)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')});
 const overview=q('#overviewTitle');overview.textContent=next==='stats'?'Estadísticas':'Centro Premium';
 q('#fullscreenHome').hidden=next!=='home'||!document.documentElement.requestFullscreen;
 q('#libraryHeading').textContent=next==='favorites'?'Favoritos':'Biblioteca musical';
 if(setTab&&(next==='favorites'||next==='library'))q('#tabs [data-tab="'+(next==='favorites'?'favorites':'all')+'"]').click();
 if(scroll)window.scrollTo({top:0,behavior:'auto'});
}
all('[data-view]').forEach(el=>el.addEventListener('click',()=>show(el.dataset.view)));
all('#tabs [data-tab]').forEach(el=>el.addEventListener('click',()=>{
 if(view==='library'||view==='favorites')show(el.dataset.tab==='favorites'?'favorites':'library',false,false);
}));
q('#emptyAction').addEventListener('click',()=>{if(view==='favorites'&&q('#tabs [data-tab="all"]').classList.contains('active'))show('library',false,false)});
all('[data-command]').forEach(el=>el.addEventListener('click',()=>document.getElementById(el.dataset.command)?.click()));
const themeKey='fh-library-theme-v1';
function theme(name){
 if(!['orange','silver','carbon'].includes(name))name='orange';
 document.body.dataset.theme=name;
 all('[data-theme-option]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.themeOption===name)));
 try{localStorage.setItem(themeKey,name)}catch{}
}
all('[data-theme-option]').forEach(el=>el.addEventListener('click',()=>theme(el.dataset.themeOption)));
let saved='orange';try{saved=localStorage.getItem(themeKey)||saved}catch{}
theme(saved);show('library',true,false);
const columns=q('#columnMode'),fs=q('#fullscreenDesk');
function setColumns(all){document.body.dataset.columns=all?'all':'compact';columns.setAttribute('aria-pressed',String(all));columns.textContent=all?'Vista compacta':'Detalles';try{localStorage.setItem('fh-library-columns',all?'all':'compact')}catch{}}
let mode='compact';try{mode=localStorage.getItem('fh-library-columns')||'compact'}catch{}setColumns(mode==='all');
columns.onclick=()=>setColumns(document.body.dataset.columns!=='all');
const fullButtons=[fs,q('#fullscreenHome')];
if(!document.documentElement.requestFullscreen)fullButtons.forEach(b=>b.hidden=true);
fullButtons.forEach(b=>b.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{b.textContent='Pantalla completa (F11)';}});
document.addEventListener('fullscreenchange',()=>{fullButtons.forEach(b=>b.textContent=document.fullscreenElement?'⛶ Salir pantalla completa':'⛶ Pantalla completa')});

const fontKey='fh-library-font-size-v1',range=q('#fontRange'),minus=q('#fontMinus'),plus=q('#fontPlus');
let fontSize=120;
function setFont(n){
 const value=Number(n);fontSize=Number.isFinite(value)?Math.min(150,Math.max(90,Math.round(value/5)*5)):120;
 document.documentElement.style.setProperty('--font-scale',String(fontSize/100));
 document.body.dataset.fontLarge=String(fontSize>=135);
 range.value=String(fontSize);q('#fontPercent').textContent=fontSize+'%';q('#fontSettingsPercent').textContent=fontSize+'%';
 minus.disabled=fontSize<=90;plus.disabled=fontSize>=150;window.dispatchEvent(new Event('fh-font-size-change'));
 try{localStorage.setItem(fontKey,String(fontSize))}catch{}
}
let initial=120;try{initial=Number(localStorage.getItem(fontKey)||120)}catch{}
setFont(initial);minus.onclick=()=>setFont(fontSize-5);plus.onclick=()=>setFont(fontSize+5);range.oninput=()=>setFont(range.value);q('#fontReset').onclick=()=>setFont(120);
window.addEventListener('storage',ev=>{if(ev.key===fontKey&&ev.newValue!==null&&Number(ev.newValue)!==fontSize)setFont(ev.newValue)});
})();
