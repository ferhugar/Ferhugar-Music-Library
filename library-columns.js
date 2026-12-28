(() => {
'use strict';
const table=document.querySelector('.tracks-panel table'),wrap=document.querySelector('.tracks-panel .tablewrap'),headers=[...table.querySelectorAll('th[data-col]')];
const config={
 title:[90,156,520,3],artist:[74,118,400,2],duration:[48,65,155,0],album:[65,100,430,2],cover:[66,82,140,0],genre:[55,80,330,1],room:[53,84,330,1],era:[50,65,180,0],bpm:[43,55,120,0],key:[58,73,230,0],camelot:[58,66,125,0],bitrate:[52,68,170,0],lufs:[47,58,140,0],state:[68,88,200,0],actions:[106,123,220,0]
};
const compact=new Set(['title','artist','duration','album','genre','room','era','bpm','camelot','bitrate','actions']);
const storageKey='fh-library-column-widths-v1';
let saved=Object.create(null),widths=Object.create(null),drag=null,frame=0;
try{const data=JSON.parse(localStorage.getItem(storageKey)||'{}');for(const k of Object.keys(config)){if(Number.isFinite(data[k]))saved[k]=data[k]}}catch{}
const visible=k=>document.body.dataset.columns==='all'||compact.has(k);
const active=()=>innerWidth>560;
const normalize=(k,v)=>Math.round(Math.max(config[k][0],Math.min(config[k][2],v)));
function persist(){try{localStorage.setItem(storageKey,JSON.stringify(saved))}catch{}}
function defaults(keys){
 const scale=Number(getComputedStyle(document.documentElement).getPropertyValue('--font-scale'))||1.2;
 const ratio=Math.max(.85,Math.min(1.3,scale/1.2)),avail=Math.max(0,wrap.clientWidth-2);
 const base=Object.fromEntries(keys.map(k=>[k,normalize(k,config[k][1]*ratio)]));
 let total=keys.reduce((sum,k)=>sum+base[k],0),min=keys.reduce((sum,k)=>sum+config[k][0],0);
 if(total>avail&&avail>min){const factor=(avail-min)/(total-min);for(const k of keys)base[k]=normalize(k,config[k][0]+(base[k]-config[k][0])*factor)}
 else if(avail>total){const weight=keys.reduce((sum,k)=>sum+config[k][3],0);if(weight)for(const k of keys)base[k]=normalize(k,base[k]+(avail-total)*config[k][3]/weight)}
 return base;
}
function apply(){
 const enabled=active(),keys=headers.map(h=>h.dataset.col).filter(k=>enabled&&visible(k));
 const visibleKeys=new Set(keys);
 for(const th of headers){th.classList.toggle('column-hidden',enabled&&!visibleKeys.has(th.dataset.col))}
 for(const td of table.querySelectorAll('tbody td[data-col]'))td.classList.toggle('column-hidden',enabled&&!visibleKeys.has(td.dataset.col));
 if(!enabled){table.removeAttribute('data-resizable');table.style.width='';headers.forEach(h=>h.style.width='');return}
 if(!wrap.clientWidth)return;
 const auto=defaults(keys);
 for(const k of keys)widths[k]=normalize(k,Number.isFinite(saved[k])?saved[k]:auto[k]);
 for(const h of headers){const k=h.dataset.col;if(!visibleKeys.has(k))continue;h.style.width=widths[k]+'px';const handle=h.querySelector('.column-resize');if(handle)handle.setAttribute('aria-valuenow',String(widths[k]))}
 table.dataset.resizable='true';table.style.width=keys.reduce((sum,k)=>sum+widths[k],0)+'px';
}
function freeze(){for(const h of headers){const k=h.dataset.col;if(visible(k)&&Number.isFinite(widths[k]))saved[k]=widths[k]}}
function resize(k,v){saved[k]=normalize(k,v);apply();persist()}
function autofit(k){
 if(!active()||!visible(k))return;freeze();
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');let best=config[k][0];
 if(ctx){const cells=[...table.querySelectorAll('[data-col="'+k+'"]')];for(const cell of cells){const target=cell.querySelector('.column-label,.tracktitle')||cell;const cs=getComputedStyle(target);ctx.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;best=Math.max(best,ctx.measureText(target.textContent.trim()).width+24)}}
 if(k==='actions')best=config[k][1];resize(k,Math.min(best,config[k][2]));
}
for(const h of headers){
 const k=h.dataset.col,handle=document.createElement('span');handle.className='column-resize';handle.tabIndex=0;handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','vertical');handle.setAttribute('aria-label','Ajustar ancho de '+h.textContent.trim());handle.setAttribute('aria-valuemin',String(config[k][0]));handle.setAttribute('aria-valuemax',String(config[k][2]));handle.title='Arrastra para cambiar el ancho. Doble clic: ajustar al contenido. También puedes usar las flechas del teclado.';h.append(handle);
 handle.addEventListener('pointerdown',ev=>{if(!active()||ev.button!==0)return;ev.preventDefault();freeze();drag={k,start:ev.clientX,width:widths[k],pointer:ev.pointerId};handle.setPointerCapture(ev.pointerId);handle.classList.add('dragging');document.body.classList.add('column-dragging')});
 handle.addEventListener('pointermove',ev=>{if(drag?.pointer===ev.pointerId&&drag.k===k){saved[k]=normalize(k,drag.width+ev.clientX-drag.start);apply()}});
 const stop=ev=>{if(drag?.pointer!==ev.pointerId)return;drag=null;handle.classList.remove('dragging');document.body.classList.remove('column-dragging');persist()};
 handle.addEventListener('pointerup',stop);handle.addEventListener('pointercancel',stop);handle.addEventListener('lostpointercapture',stop);
 handle.addEventListener('dblclick',ev=>{ev.preventDefault();autofit(k)});
 handle.addEventListener('keydown',ev=>{if(!['ArrowLeft','ArrowRight','Enter','Home'].includes(ev.key))return;ev.preventDefault();if(ev.key==='Enter'){autofit(k);return}freeze();resize(k,ev.key==='Home'?config[k][0]:widths[k]+(ev.key==='ArrowRight'?(ev.shiftKey?30:10):-(ev.shiftKey?30:10)))});
}
document.getElementById('fitColumns').onclick=()=>{saved=Object.create(null);persist();apply()};
function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(apply)}
window.addEventListener('resize',schedule);window.addEventListener('fh-font-size-change',schedule);
new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['data-columns','data-view']});
if(typeof ResizeObserver==='function')new ResizeObserver(schedule).observe(wrap);
window.FHLibraryColumns={apply};apply();
})();
