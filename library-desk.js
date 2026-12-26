(() => {
'use strict';
const e=id=>document.getElementById(id),db=window.FHMusicDB,ui=window.FHLibraryUI,audio=e('libraryAudio');
const node=(tag,text,cls)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;if(cls)a.className=cls;return a};
const files=new Map(),playlistKey='fh-library-playlists-v1',cmp=new Intl.Collator('es',{numeric:true,sensitivity:'base'}).compare;
let tracks=new Map(),filteredIds=[],lists=[],active='',current='',queue=[],url='',token=0,handleDb;
function loadLists(){try{const data=JSON.parse(localStorage.getItem(playlistKey)||'{}');lists=Array.isArray(data.lists)?data.lists.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string'&&Array.isArray(x.ids)):[];active=lists.some(x=>x.id===data.active)?data.active:lists[0]?.id||''}catch{lists=[];active=''}}
function persist(){try{localStorage.setItem(playlistKey,JSON.stringify({lists,active}))}catch{ui.status('No se pudieron guardar las listas.',true)}}
function selected(){return lists.find(x=>x.id===active)}
function button(text,label,fn){const b=node('button',text);b.type='button';b.title=label;b.setAttribute('aria-label',label);b.onclick=fn;return b}
function playlist(){
 const sel=e('playlistSelect');sel.replaceChildren();if(!lists.length){const opt=node('option','Sin listas');opt.value='';sel.append(opt)}else for(const l of lists){const opt=node('option',l.name);opt.value=l.id;sel.append(opt)}sel.value=active;
 const l=selected();e('renamePlaylist').disabled=e('deletePlaylist').disabled=!l;e('exportRekordbox').disabled=!l?.ids.length;e('addFiltered').disabled=!filteredIds.length;
 e('playlistCount').textContent=l?l.ids.length+' pistas':'Crea una lista para organizar tus pistas.';
 const container=e('playlistRows');container.replaceChildren();if(!l?.ids.length){container.append(node('p',l?'Lista vacía.':'Aún no tienes listas.','playlist-empty'));return}
 for(const [index,id] of l.ids.entries()){const r=tracks.get(id),v=r?db.values(r):null;const row=node('div',null,'playlist-row'),info=node('div');info.append(node('strong',v?.title||'Pista no disponible'),node('small',v?.artist||v?.genre||''));
 const play=button('▶','Reproducir '+(v?.title||'pista'),()=>playTrack(id,'playlist'));play.disabled=!r;const move=node('div',null,'move-buttons');const up=button('↑','Subir pista',()=>reorder(l,index,-1)),down=button('↓','Bajar pista',()=>reorder(l,index,1));up.disabled=index===0;down.disabled=index===l.ids.length-1;move.append(up,down);row.append(play,info,move,button('×','Quitar de la lista',()=>{l.ids=l.ids.filter(x=>x!==id);persist();playlist()}));container.append(row)}
}
function reorder(l,index,delta){const target=index+delta;if(target<0||target>=l.ids.length)return;[l.ids[index],l.ids[target]]=[l.ids[target],l.ids[index]];persist();playlist()}
function createList(){const name=prompt('Nombre de la nueva lista:')?.trim();if(!name)return null;const l={id:crypto.randomUUID?.()||String(Date.now()),name:name.slice(0,100),ids:[]};lists.push(l);active=l.id;persist();playlist();return l}
e('newPlaylist').onclick=createList;
e('playlistSelect').onchange=()=>{active=e('playlistSelect').value;persist();playlist()};
e('renamePlaylist').onclick=()=>{const l=selected();if(!l)return;const name=prompt('Nombre de la lista:',l.name)?.trim();if(name){l.name=name.slice(0,100);persist();playlist()}};
e('deletePlaylist').onclick=()=>{const l=selected();if(!l||!confirm('¿Eliminar la lista "'+l.name+'"? Las canciones del catálogo no se borrarán.'))return;lists=lists.filter(x=>x!==l);active=lists[0]?.id||'';persist();playlist()};
window.addEventListener('storage',ev=>{if(ev.key===playlistKey){loadLists();playlist()}});
function add(id){const l=selected()||createList();if(!l)return;if(l.ids.includes(id)){ui.status('La pista ya está en '+l.name+'.');return}l.ids.push(id);persist();playlist();ui.status('Añadida a '+l.name+'.')}
function facet(panel,countId,selectId,values,field,allLabel,missingLabel){
 const container=e(panel),select=e(selectId),groups=new Map();for(const v of values){const k=v[field]||'';if(!k)continue;groups.set(k,(groups.get(k)||0)+1)}
 const current=select.value,missing=values.filter(v=>!v[field]).length;
 e(countId).textContent=groups.size+' '+(field==='genre'?'géneros':'álbumes');
 container.replaceChildren();const make=(value,label,n)=>{const b=node('button',null,'facet-option');b.type='button';b.setAttribute('aria-pressed',String(current===value));b.append(node('span',label),node('span',String(n)));b.onclick=()=>{if(selectId==='genre')e('album').value='';select.value=value;select.dispatchEvent(new Event('change'))};return b};
 container.append(make('',allLabel,values.length));for(const [v,n] of [...groups].sort((a,b)=>cmp(a[0],b[0])))container.append(make(v,v,n));
 if(missing)container.append(node('p',missing+' '+missingLabel,'note'));
}
function render(rows,ids){tracks=new Map(rows.map(r=>[r.id,r]));filteredIds=ids;const vals=rows.map(db.values);facet('genreFacet','genreTotal','genre',vals,'genre','Todos los géneros','sin género');const genre=e('genre').value;facet('albumFacet','albumTotal','album',vals.filter(v=>!genre||v.genre===genre),'album','Todos los álbumes','sin álbum');playlist()}
function openHandles(){if(!handleDb)handleDb=new Promise((ok,no)=>{const r=indexedDB.open('FHMusicLibraryPlayback',1);r.onupgradeneeded=()=>r.result.createObjectStore('handles');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});return handleDb}
async function remember(id,file,handle){files.set(id,file);if(!handle)return;try{const d=await openHandles();await new Promise((ok,no)=>{const tx=d.transaction('handles','readwrite');tx.objectStore('handles').put(handle,id);tx.oncomplete=ok;tx.onerror=()=>no(tx.error)})}catch{}}
async function getHandle(id){try{const d=await openHandles();return await new Promise((ok,no)=>{const r=d.transaction('handles').objectStore('handles').get(id);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}catch{return null}}
const fileOpts={multiple:true,types:[{description:'Archivos MP3',accept:{'audio/mpeg':['.mp3']}}],excludeAcceptAllOption:true};
let picking=false;
async function pick(folder){if(picking)return;picking=true;try{
 if(folder&&typeof showDirectoryPicker==='function'){
  const root=await showDirectoryPicker({mode:'read'});ui.status('Preparando carpeta…');const entries=[];
  async function walk(dir,path){for await(const h of dir.values()){if(h.kind==='directory')await walk(h,path+'/'+h.name);else if(/\.mp3$/i.test(h.name)){try{const f=await h.getFile();Object.defineProperty(f,'webkitRelativePath',{value:path+'/'+f.name});entries.push({file:f,handle:h})}catch{}}}}
  await walk(root,root.name);await ui.loadFiles(entries);
 }else if(!folder&&typeof showOpenFilePicker==='function'){const handles=await showOpenFilePicker(fileOpts);const entries=[];for(const h of handles)entries.push({file:await h.getFile(),handle:h});await ui.loadFiles(entries)}
 else e(folder?'folder':'files').click();
 }catch(err){if(err.name!=='AbortError'){ui.status('Selecciona los archivos con el selector clásico.');e(folder?'folder':'files').click()}}finally{picking=false}}
function titleFor(id){const r=tracks.get(id);return r?db.values(r):null}
function updateButtons(){const i=queue.indexOf(current);e('playerPrev').disabled=i<=0;e('playerNext').disabled=i<0||i>=queue.length-1}
function clearAudio(){audio.pause();audio.removeAttribute('src');audio.load();if(url){URL.revokeObjectURL(url);url=''}}
function missing(){e('playerSubtitle').textContent='Archivo local no vinculado. Localízalo para escuchar.';e('linkAudio').hidden=false}
async function setAudio(id,f,revision){if(revision!==token||id!==current)return;clearAudio();url=URL.createObjectURL(f);audio.src=url;e('linkAudio').hidden=true;e('playerSubtitle').textContent=titleFor(id)?.artist||f.name;try{await audio.play()}catch{if(revision===token)e('playerSubtitle').textContent='Pulsa el control de reproducción para escuchar.'}}
async function playTrack(id,source='catalog',existingQueue=false){
 if(!tracks.has(id))return;const revision=++token;current=id;if(!existingQueue)queue=(source==='playlist'?selected()?.ids||[]:filteredIds).filter(x=>tracks.has(x));if(!queue.includes(id))queue=[id,...queue];const v=titleFor(id);e('playerTitle').textContent=v.title;e('playerSubtitle').textContent='Abriendo archivo…';e('linkAudio').hidden=true;clearAudio();updateButtons();
 try{let f=files.get(id);if(!f){const h=await getHandle(id);if(h){let p=await h.queryPermission({mode:'read'});if(p==='prompt')p=await h.requestPermission({mode:'read'});if(p==='granted'){f=await h.getFile();if(await db.identity(f)!==id)f=null;else files.set(id,f)}}}if(revision!==token)return;if(f)await setAudio(id,f,revision);else missing()}catch{if(revision===token)missing()}
}
function advance(n){const i=queue.indexOf(current),id=queue[i+n];if(id)playTrack(id,'catalog',true)}
e('playerPrev').onclick=()=>advance(-1);e('playerNext').onclick=()=>advance(1);audio.onended=()=>advance(1);
audio.onerror=()=>{if(current&&audio.getAttribute('src')){e('playerSubtitle').textContent='No se pudo reproducir este archivo.';e('linkAudio').hidden=false}};
async function linkFile(f,h,id,revision){if(await db.identity(f)!==id){ui.status('El archivo elegido no coincide con la huella de esta pista. Selecciona el MP3 original.',true);return}await remember(id,f,h);await setAudio(id,f,revision)}
e('linkAudio').onclick=async()=>{if(!current)return;const id=current,revision=token;try{if(typeof showOpenFilePicker==='function'){const [h]=await showOpenFilePicker({...fileOpts,multiple:false});if(h)await linkFile(await h.getFile(),h,id,revision)}else e('audioFile').click()}catch(err){if(err.name!=='AbortError')e('audioFile').click()}};
e('audioFile').onchange=async()=>{const f=e('audioFile').files[0],id=current,revision=token;e('audioFile').value='';if(!f||!id)return;try{await linkFile(f,null,id,revision)}catch{ui.status('No se pudo abrir el archivo.',true)}};
function mergeLists(data){if(!Array.isArray(data))return;for(const value of data){if(!value||typeof value.id!=='string'||typeof value.name!=='string'||!Array.isArray(value.ids))continue;const ids=value.ids.filter(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x));const old=lists.find(l=>l.id===value.id);if(old)old.ids=[...new Set([...old.ids,...ids])];else lists.push({id:value.id.slice(0,100),name:value.name.slice(0,100),ids:[...new Set(ids)]})}if(!active)active=lists[0]?.id||'';persist();playlist()}

e('addFiltered').onclick=()=>{if(!filteredIds.length)return;const l=selected()||createList();if(!l)return;const ids=filteredIds.filter(id=>!l.ids.includes(id));if(!ids.length){ui.status('Todas las pistas filtradas ya están en la lista.');return}if(!confirm('¿Añadir '+ids.length+' pistas a «'+l.name+'»?'))return;l.ids.push(...ids);persist();playlist();ui.status(ids.length+' pistas añadidas a '+l.name+'.')};
const rb=window.FHRekordbox,dialog=e('rekordboxDialog'),rootKey='fh-library-rekordbox-roots';
let roots=Object.create(null),exportItems=[],exportName='',missingCount=0;
try{Object.assign(roots,JSON.parse(localStorage.getItem(rootKey)||'{}'))}catch{}
function updateExport(){
 let ready=0;for(const item of exportItems){const val=item.manual?rb.cleanPath(item.input.value):rb.resolve(item.parts,roots);if(!item.manual)item.input.value=val;item.path=val;if(rb.valid(val)&&/\.mp3$/i.test(val))ready++}
 const blocked=missingCount>0||ready!==exportItems.length||!ready;
 e('rbM3U8').disabled=e('rbXML').disabled=blocked;e('rbStatus').textContent=ready+' de '+(exportItems.length+missingCount)+' pistas con ruta absoluta'+(missingCount?' · '+missingCount+' no están en el catálogo, quítalas de la lista o vuelve a importarlas.':'')+(blocked&&!missingCount?' · Completa las rutas pendientes.':'');
}
function openExport(){
 const l=selected();if(!l?.ids.length)return;exportName=l.name;exportItems=[];missingCount=0;
 for(const id of l.ids){const r=tracks.get(id);if(!r){missingCount++;continue}exportItems.push({record:r,v:db.values(r),parts:rb.split(r),path:'',manual:false})}
 e('rbListName').textContent=exportName+' · '+l.ids.length+' pistas · orden de la lista';
 const box=e('rbRoots'),pathBox=e('rbPaths');box.replaceChildren();pathBox.replaceChildren();
 const groups=[...new Set(exportItems.filter(x=>!x.parts.absolute).map(x=>x.parts.group))];
 for(const group of groups){const label=node('label',group?'Ruta completa de «'+group+'»':'Carpeta para archivos sin ruta registrada'),input=node('input');input.type='text';input.placeholder=group?'L:\\Música\\'+group:'L:\\Música';input.value=roots[group]||'';input.oninput=()=>{roots[group]=input.value;updateExport()};label.append(input);box.append(label)}
 if(!groups.length)box.append(node('p','Las pistas ya tienen rutas absolutas registradas.','note'));
 for(const item of exportItems){const label=node('label',item.v.title+' · '+(item.record.paths?.[0]||item.record.name)),input=node('input');input.type='text';input.placeholder='Ruta absoluta al MP3';item.input=input;input.oninput=()=>{item.manual=true;updateExport()};label.append(input);pathBox.append(label)}
 updateExport();dialog.showModal();
}
function saveExport(format){updateExport();if(e('rbM3U8').disabled)return;try{
 const data=format==='xml'?rb.buildXML(exportName,exportItems):rb.buildM3U(exportItems);
 const filename=(exportName.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').trim()||'Ferhugar_DJ')+'.'+format;
 const blob=new Blob([data],{type:format==='xml'?'application/xml;charset=utf-8':'audio/x-mpegurl;charset=utf-8'}),link=node('a');const addr=URL.createObjectURL(blob);link.href=addr;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(addr),1000);
 try{localStorage.setItem(rootKey,JSON.stringify(roots))}catch{}e('rbStatus').textContent='Archivo '+format.toUpperCase()+' generado con '+exportItems.length+' pistas. Las rutas deben coincidir con las de tu PC.';ui.status('Lista exportada: '+filename);
 }catch(err){e('rbStatus').textContent='No se pudo exportar: '+err.message}}
e('exportRekordbox').onclick=openExport;e('rbClose').onclick=()=>dialog.close();e('rbM3U8').onclick=()=>saveExport('m3u8');e('rbXML').onclick=()=>saveExport('xml');

window.FHLibraryDesk={render,pick,remember,play:playTrack,add,exportLists:()=>JSON.parse(JSON.stringify(lists)),mergeLists};
loadLists();playlist();updateButtons();ui.refresh();
})();
