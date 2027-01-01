(() => {
'use strict';
const db=window.FHMusicDB,e=id=>document.getElementById(id);
let tracks=[],tab='all',page=0,editId='',editBaseline={},busy=false,stop=false,timer,refreshVersion=0,editCover='',baselineCover='',coverJob=0;
const pageSize=50,locale='es-ES',nf=new Intl.NumberFormat(locale,{maximumFractionDigits:1}),fmt=(v,u='')=>typeof v==='number'&&Number.isFinite(v)?nf.format(v)+(u?' '+u:''):'—';
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const coll=new Intl.Collator(locale,{numeric:true,sensitivity:'base'}), $=(tag,text,cls)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;if(cls)a.className=cls;return a};
const status=(m,error=false)=>{e('status').textContent=m;e('status').classList.toggle('error',error)};
const fullSize=n=>n>=1e9?fmt(n/1e9,'GB'):n>=1e6?fmt(n/1e6,'MB'):n>=1000?fmt(n/1000,'KB'):fmt(n,'B');
const duration=n=>Number.isFinite(n)&&n>=0?Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0'):'—';
function choices(id,items,blank){
 const sel=e(id),current=sel.value;const opt=(v,t)=>{const o=$('option',t);o.value=v;return o};sel.replaceChildren(opt('',blank),...items.map(v=>opt(v,v)));if(items.includes(current))sel.value=current;
}
function renderStats(){
 const vv=tracks.map(db.values);
 e('total').textContent=nf.format(tracks.length);
 e('analyzed').textContent=nf.format(tracks.filter(r=>r.analysis?.at).length);
 e('ready').textContent=nf.format(vv.filter(v=>v.bpm&&v.camelot).length);
 e('size').textContent=fullSize(tracks.reduce((sum,r)=>sum+r.size,0));
 choices('genre',[...new Set(vv.map(v=>v.genre).filter(Boolean))].sort(coll.compare),'Todos');
 choices('room',[...new Set(vv.map(v=>v.room).filter(Boolean))].sort(coll.compare),'Todas');
 choices('era',[...new Set(vv.map(v=>v.era).filter(Boolean))].sort(coll.compare),'Todas');
 const groups=(field,missing)=>{const group=new Map();for(const v of vv){const k=v[field]||missing;group.set(k,(group.get(k)||0)+1)}return [...group].sort((a,b)=>b[1]-a[1]).slice(0,7)};
 const drawBars=(id,entries)=>{const container=e(id);if(!container)return;container.replaceChildren();if(!tracks.length){container.append($('span','Sin datos todavía.','note'));return}
 for(const [name,n] of entries){const bar=$('div',null,'bar'),label=$('span',name),rail=$('div',null,'rail'),fill=$('div',null,'fill');label.title=name;fill.style.width=(100*n/tracks.length)+'%';rail.append(fill);bar.append(label,rail,$('span',nf.format(n)));container.append(bar)}};
 drawBars('bars',groups('genre','Sin género'));
 drawBars('eraBars',groups('era','Sin época'));
 const analyzed=tracks.filter(r=>r.analysis?.at).length;
 drawBars('analysisBars',[['Analizadas',analyzed],['Pendientes',tracks.length-analyzed],['Favoritas',tracks.filter(r=>r.favorite).length]]);
}
function filtered(){
 const q=norm(e('search').value).trim().split(/\s+/).filter(Boolean),g=e('genre').value,era=e('era').value,album=e('album').value,room=e('room').value;
 const list=tracks.map(r=>({r,v:db.values(r)})).filter(({r,v})=>{
  if(tab==='analyzed'&&!r.analysis?.at||tab==='pending'&&r.analysis?.at||tab==='favorites'&&!r.favorite)return false;
  if(g&&v.genre!==g||era&&v.era!==era||album&&v.album!==album||room&&v.room!==room)return false;
  return q.every(p=>norm([r.name,...(r.paths||[]),...Object.values(v)].join(' ')).includes(p));
 });
 const order=e('sort').value;
 list.sort((a,b)=>order==='title'?coll.compare(a.v.title,b.v.title):order==='artist'?coll.compare(a.v.artist||'zzz',b.v.artist||'zzz')||coll.compare(a.v.title,b.v.title):order==='bpm'?(a.v.bpm||Infinity)-(b.v.bpm||Infinity)||coll.compare(a.v.title,b.v.title):order==='bitrate'?(b.v.bitrate||0)-(a.v.bitrate||0):b.r.updatedAt-a.r.updatedAt);
 return list;
}
function renderRows(){
 const g=e('genre').value;choices('album',[...new Set(tracks.map(db.values).filter(v=>!g||v.genre===g).map(v=>v.album).filter(Boolean))].sort(coll.compare),'Todos');
 const list=filtered(),pages=Math.max(1,Math.ceil(list.length/pageSize));page=Math.max(0,Math.min(page,pages-1));
 e('count').textContent=nf.format(list.length)+' de '+nf.format(tracks.length)+' canciones';
 e('rows').replaceChildren();e('empty').hidden=!!list.length;e('pager').hidden=list.length<=pageSize;
 if(!list.length){e('emptyTitle').textContent=tracks.length?'No hay coincidencias':'Aún no hay canciones';e('emptyText').textContent=tracks.length?'Prueba otros filtros o cambia el texto de búsqueda.':'Importa tu primera carpeta MP3 o completa un análisis en Ferhugar Music. Tu catálogo se actualizará automáticamente en este navegador.';e('emptyAction').textContent=tracks.length?'Limpiar filtros':'Añadir música'}
 const fragment=document.createDocumentFragment();
 for(const {r,v} of list.slice(page*pageSize,(page+1)*pageSize)){
  const tr=$('tr');tr.dataset.trackId=r.id;tr.tabIndex=0;tr.draggable=true;tr.setAttribute('aria-selected','false');tr.setAttribute('aria-haspopup','menu');tr.title='Doble clic para reproducir · Botón derecho para opciones · Ctrl o Mayús para varias · Arrastra hacia Rekordbox';const column=(k,val)=>{const td=$('td',val);td.dataset.col=k;if(val)td.title=val;return td},main=column('title'),track=$('div',null,'track'),info=$('div');
  info.style.minWidth='0';info.title=[v.title,v.artist].filter(Boolean).join(' — ');info.append($('span',v.title,'tracktitle'),$('span',v.artist||r.name,'artist mobile-artist'),$('span',[v.genre||'Sin género',v.room||'',v.era||'',v.bpm?fmt(v.bpm,'BPM'):'',v.camelot||'',v.bitrate?fmt(v.bitrate,'kbps'):'',r.analysis?.at?'Analizada':'Pendiente'].filter(Boolean).join(' · '),'mobile-meta'));track.append(info);main.append(track);const cover=column('cover'),art=db.coverData(r.libraryMeta?.cover);if(art){const img=$('img',null,'album-thumbnail');img.src=art;img.alt='Carátula de '+v.title;img.loading='lazy';img.draggable=false;cover.title='Carátula de '+v.title;cover.append(img)}else{cover.textContent='—';cover.title='Sin carátula'}tr.append(main,column('artist',v.artist||'—'),column('duration',duration(v.duration)),column('album',v.album||'—'),cover,column('genre',v.genre||'—'),column('room',v.room||'—'),column('era',v.era||v.year||'—'));
  const tempo=column('bpm',fmt(v.bpm));tempo.title=r.overrides&&'bpm'in r.overrides?'Editado en catálogo':r.tags?.bpm?'Etiqueta ID3':'Estimación del analizador';tr.append(tempo,column('key',v.key||'—'));
  const key=column('camelot');key.append($('span',v.camelot||'—',v.camelot?'code':''));tr.append(key);
  const bitrate=column('bitrate',v.bitrate?fmt(v.bitrate,'kbps'):'—');bitrate.title=v.bitrateType;tr.append(bitrate,column('lufs',fmt(r.analysis?.lufs)));
  const state=column('state');state.append($('span',r.optimization?.checked?'Optimizada':r.analysis?.at?(r.analysis.state||'Analizada'):'Pendiente',r.optimization?.checked||r.analysis?.at?'state done':'state'));tr.append(state);
  const cell=column('actions'),action=$('div',null,'rowactions'),fav=$('button',r.favorite?'★':'☆','star'+(r.favorite?' on':'')),edit=$('button','✎','edit-track');
  fav.type='button';fav.title=r.favorite?'Quitar de favoritas':'Añadir a favoritas';fav.setAttribute('aria-label',fav.title);fav.onclick=async()=>{try{await db.favorite(r.id);await refresh()}catch(err){status(err.message,true)}};
  edit.type='button';edit.title='Ver ficha';edit.setAttribute('aria-label','Ver ficha de '+v.title);edit.onclick=()=>openDetail(r.id);const play=$('button','▶'),add=$('button','＋');play.type=add.type='button';play.title='Reproducir';add.title='Añadir a lista';play.setAttribute('aria-label','Reproducir '+v.title);add.setAttribute('aria-label','Añadir a lista '+v.title);play.onclick=()=>window.FHLibraryDesk?.play(r.id,'catalog');add.onclick=()=>window.FHLibraryDesk?.add(r.id);action.append(play,add,fav,edit);cell.append(action);tr.append(cell);fragment.append(tr)
 }
 e('rows').append(fragment);e('page').textContent='Página '+(page+1)+' de '+pages;e('prev').disabled=page===0;e('next').disabled=page>=pages-1;window.FHLibraryDesk?.render(tracks,list.map(({r})=>r.id));window.FHLibraryColumns?.apply();
}
async function refresh(){
 const version=++refreshVersion;
 try{const items=await db.all();if(version!==refreshVersion)return;const hold=window.FHLibraryDesk?.holdRefresh?.()||0;if(hold){clearTimeout(timer);timer=setTimeout(refresh,hold+30);return}tracks=items;e('sync').querySelector('span').textContent='Sincronización local activa';renderStats();renderRows()}
 catch(err){e('sync').querySelector('span').textContent='Catálogo no disponible';status('No se pudo abrir la base de datos: '+err.message,true)}
}
function schedule(){clearTimeout(timer);if(!busy)timer=setTimeout(refresh,240)}
window.addEventListener('fh-library-change',schedule);window.addEventListener('focus',schedule);document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()});
e('search').oninput=()=>{page=0;renderRows()};for(const id of ['genre','album','room','era','sort'])e(id).onchange=()=>{page=0;renderRows()};
for(const b of e('tabs').querySelectorAll('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;page=0;e('tabs').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));renderRows()};
e('prev').onclick=()=>{page--;renderRows()};e('next').onclick=()=>{page++;renderRows()};
e('emptyAction').onclick=()=>{if(!tracks.length){if(window.FHLibraryDesk)window.FHLibraryDesk.pick(false);else e('files').click();return}tab='all';e('tabs').querySelectorAll('button').forEach(b=>b.classList.toggle('active',b.dataset.tab==='all'));e('search').value=e('genre').value=e('album').value=e('room').value=e('era').value='';page=0;renderRows()};
e('pickFiles').onclick=()=>window.FHLibraryDesk?window.FHLibraryDesk.pick(false):e('files').click();e('pickFolder').onclick=()=>window.FHLibraryDesk?window.FHLibraryDesk.pick(true):e('folder').click();e('stop').onclick=()=>{stop=true;e('stop').disabled=true};
function lock(v){busy=v;for(const id of ['pickFiles','pickFolder','emptyAction','restore','backup','csv'])e(id).disabled=v;e('progress').hidden=!v}
async function loadFiles(fileList){
 const files=Array.from(fileList).map(x=>x.file?x:{file:x,handle:null}).filter(x=>/\.mp3$/i.test(x.file.name));if(!files.length){status('No se encontraron archivos MP3.');return}if(busy)return;
 let added=0,errors=0,processed=0;stop=false;e('stop').disabled=false;lock(true);e('progressBar').max=files.length;e('progressBar').value=0;
 status('Registrando etiquetas y huellas de archivo. No se modificarán los MP3.');
 try{for(const {file:f,handle} of files){if(stop)break;e('progressText').textContent=processed+' / '+files.length;try{const record=await db.capture(f);await window.FHLibraryDesk?.remember(record.id,f,handle);added++}catch(err){errors++;console.warn('Importación de pista',err)}processed++;e('progressBar').value=processed}}
 finally{lock(false);await refresh();status(added+' archivos registrados/actualizados'+(errors?' · '+errors+' no pudieron leerse':'')+(stop?' · Importación detenida':'')+'. Los archivos idénticos se consolidan por huella SHA-256.',errors>0)}
}
for(const id of ['files','folder'])e(id).onchange=async()=>{const files=Array.from(e(id).files);e(id).value='';await loadFiles(files)};
const labels={title:'Título',artist:'Artista',album:'Álbum',genre:'Género',year:'Año / fecha',era:'Época',bpm:'BPM',key:'Tonalidad',camelot:'Camelot'};
function showEditCover(){
 const img=e('coverPreview');img.hidden=!editCover;if(editCover)img.src=editCover;else img.removeAttribute('src');e('coverPlaceholder').hidden=!!editCover;e('removeCover').disabled=!editCover;
}
async function prepareCover(file){
 if(!file||!/^image\/(?:jpeg|png|webp|gif|bmp|avif)$/.test(file.type)||file.size>25*1024*1024)throw Error('Selecciona una imagen JPG, PNG, WebP, GIF, BMP o AVIF de hasta 25 MB.');
 const url=URL.createObjectURL(file);
 try{const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth||!img.naturalHeight)throw Error('No se pudo leer la imagen.');
 const scale=Math.min(1,480/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#101216';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
 let data=canvas.toDataURL('image/jpeg',.84);if(!db.coverData(data))data=canvas.toDataURL('image/jpeg',.55);if(!db.coverData(data))throw Error('La carátula es demasiado grande.');return data;
 }finally{URL.revokeObjectURL(url)}
}
e('chooseCover').onclick=()=>e('coverFile').click();
e('coverFile').onchange=async()=>{const f=e('coverFile').files[0],job=++coverJob;e('coverFile').value='';if(!f)return;e('coverMessage').textContent='Preparando imagen…';e('saveDetail').disabled=true;try{const data=await prepareCover(f);if(job!==coverJob)return;editCover=data;showEditCover();e('coverMessage').textContent='Lista para guardar.'}catch(err){if(job===coverJob)e('coverMessage').textContent=err.message}finally{if(job===coverJob)e('saveDetail').disabled=false}};
e('readCoverFromMp3').onclick=async()=>{const id=editId,job=++coverJob,button=e('readCoverFromMp3');button.disabled=true;e('saveDetail').disabled=true;e('coverMessage').textContent='Leyendo carátula incrustada…';try{const data=await window.FHLibraryDesk.extractCover(id);if(job!==coverJob||id!==editId)return;if(data){editCover=data;showEditCover();e('coverMessage').textContent='Carátula recuperada. Pulsa Guardar ficha.'}else e('coverMessage').textContent='Este MP3 no contiene una carátula legible.'}catch(err){if(job===coverJob)e('coverMessage').textContent=err.message}finally{button.disabled=false;if(job===coverJob)e('saveDetail').disabled=false}};
e('removeCover').onclick=()=>{coverJob++;editCover='';showEditCover();e('saveDetail').disabled=false;e('coverMessage').textContent='Carátula retirada al guardar.'};
e('detail').addEventListener('close',()=>{coverJob++;e('saveDetail').disabled=false});
async function openDetail(id){try{
 const r=await db.read(id);if(!r)throw Error('Pista no disponible.');
 editId=id;const v=db.values(r);editBaseline={};coverJob++;baselineCover=editCover=db.coverData(r.libraryMeta?.cover);showEditCover();e('coverMessage').textContent='';e('saveDetail').disabled=false;e('fileName').textContent=r.name;e('filePath').textContent='Ubicación registrada: '+(r.paths||[]).join(' · ')+' · '+fullSize(r.size);
 e('editFields').replaceChildren();for(const k of db.fields){const label=$('label'),name=$('span',labels[k],'label'),input=$('input');input.name=k;input.id='edit-'+k;input.maxLength=600;input.value=v[k]??'';editBaseline[k]=input.value;if(k==='bpm'){input.type='number';input.min='1';input.max='999';input.step='0.1'}if(k==='key')input.placeholder='Ej. Am, C, 8A';if(k==='camelot')input.placeholder='Ej. 8A';label.append(name,input);e('editFields').append(label)}
 const roomLabel=$('label'),roomName=$('span','Sala','label'),roomInput=$('input');roomInput.id='edit-room';roomInput.value=v.room||'';roomInput.maxLength=600;roomInput.placeholder='Nombre de la sala';roomInput.setAttribute('list','roomNames');roomLabel.append(roomName,roomInput);const genreLabel=e('edit-genre').parentElement;genreLabel.after(roomLabel);editBaseline.room=roomInput.value;e('roomNames').replaceChildren(...[...new Set(tracks.map(r=>db.values(r).room).filter(Boolean))].sort(coll.compare).map(name=>{const x=$('option');x.value=name;return x}));
 const metrics=[['Camelot',v.camelot||'—'],['Bitrate',v.bitrate?fmt(v.bitrate,'kbps'):'—'],['Duración',duration(v.duration)],['Sonoridad',fmt(r.analysis?.lufs,'LUFS')],['Pico verdadero',fmt(r.analysis?.tp,'dBTP')],['Factor de cresta',fmt(r.analysis?.crest,'dB')],['Pico de muestra',fmt(r.analysis?.sample,'dB')],['RMS',fmt(r.analysis?.rms,'dB')],['Ganancia sugerida',fmt(r.analysis?.suggested,'dB')],['Optimización',r.optimization?.checked?'Optimizada':r.analysis?.state||'Pendiente'],['Ganancia aplicada',fmt(r.optimization?.gain,'dB')]];
 e('metrics').replaceChildren(...metrics.map(([k,val])=>{const box=$('div');box.append($('strong',val),$('small',k));return box}));e('detail').showModal()
 }catch(err){status(err.message,true)}}
e('cancelEdit').onclick=()=>e('detail').close();e('editForm').onsubmit=async ev=>{ev.preventDefault();try{const r=await db.read(editId);if(!r)throw Error('Pista no encontrada.');const o={...r.overrides};for(const k of db.fields){const val=e('edit-'+k).value.trim();if(val!==editBaseline[k])o[k]=val}if(o.camelot&&!/^(?:[1-9]|1[0-2])[AB]$/i.test(o.camelot))throw Error('Indica un código Camelot válido, por ejemplo 8A.');if(o.key&&!db.keyCode(o.key))throw Error('Escribe una tonalidad válida, por ejemplo C, Am, F# menor o 8A.');const patch={};if(e('edit-room').value.trim()!==editBaseline.room)patch.room=e('edit-room').value.trim();if(editCover!==baselineCover)patch.cover=editCover;await db.edit(editId,o,patch);e('detail').close();await refresh();status('Ficha guardada en el catálogo.')}catch(err){status(err.message,true);alert(err.message)}};
e('removeTrack').onclick=async()=>{if(!confirm('¿Quitar esta pista del catálogo? El archivo MP3 no se borrará.'))return;try{await db.remove(editId);e('detail').close();await refresh();status('Registro eliminado. MP3 intacto.')}catch(err){status(err.message,true)}};
function download(content,type,name){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=$('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
const date=()=>new Date().toISOString().slice(0,10);
e('backup').onclick=async()=>{try{const tracks=await db.all();download(JSON.stringify({format:'ferhugar-music-library-v1',exportedAt:new Date().toISOString(),tracks,playlists:window.FHLibraryDesk?.exportLists()||[]},null,2),'application/json','Ferhugar_Music_Library_'+date()+'.json');status('Copia JSON preparada.')}catch(err){status(err.message,true)}};
e('restore').onclick=()=>e('backupFile').click();e('backupFile').onchange=async()=>{const f=e('backupFile').files[0];e('backupFile').value='';if(!f||busy)return;try{if(f.size>100*1024*1024)throw Error('Copia demasiado grande.');const a=JSON.parse(await f.text());if(!confirm('¿Combinar esta copia con la biblioteca actual? Se conservan las fichas más recientes.'))return;lock(true);e('stop').hidden=true;e('progressText').textContent='Combinando copia…';e('progressBar').removeAttribute('value');const n=await db.mergeBackup(a);window.FHLibraryDesk?.mergeLists(a.playlists);status(n+' registros incorporados o actualizados.')}catch(err){status(err.message,true)}finally{lock(false);e('stop').hidden=false;await refresh()}};
const quote=x=>{let s=String(x??'');if(typeof x==='string'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
e('csv').onclick=async()=>{try{const data=await db.all(),rows=[['Título','Artista','Álbum','Género','Sala','Año','Época','BPM','Tonalidad','Camelot','Bitrate kbps','Tipo bitrate','Duración s','LUFS','Pico verdadero dBTP','Pico muestra dB','RMS dB','Cresta dB','Estado','Archivo','Ruta','Favorita']];for(const r of data){const v=db.values(r);rows.push([v.title,v.artist,v.album,v.genre,v.room,v.year,v.era,v.bpm,v.key,v.camelot,v.bitrate,v.bitrateType,v.duration,r.analysis?.lufs,r.analysis?.tp,r.analysis?.sample,r.analysis?.rms,r.analysis?.crest,r.analysis?.state,r.name,(r.paths||[]).join(' | '),r.favorite?'Sí':'No'])}download('\ufeff'+rows.map(a=>a.map(quote).join(';')).join('\r\n'),'text/csv;charset=utf-8','Ferhugar_Music_Library_'+date()+'.csv');status('CSV preparado.')}catch(err){status(err.message,true)}};
window.FHLibraryUI={loadFiles,refresh,renderRows,status,openDetail,beginCoverScan(){if(busy)return false;busy=true;clearTimeout(timer);return true},async endCoverScan(){busy=false;await refresh()}};
refresh();
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();

