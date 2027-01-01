(() => {
'use strict';
const e=id=>document.getElementById(id),db=window.FHMusicDB,ui=window.FHLibraryUI,audio=e('libraryAudio');
const node=(tag,text,cls)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;if(cls)a.className=cls;return a};
const files=new Map(),coverLookups=new Map(),playlistKey='fh-library-playlists-v1',cmp=new Intl.Collator('es',{numeric:true,sensitivity:'base'}).compare;
let tracks=new Map(),filteredIds=[],lists=[],active='',current='',previewId='',queue=[],url='',token=0,handleDb,previewTimer,refreshAfter=0,lastClick=null,lastGesture=null,playingId='';
const selectedTracks=new Set();let anchorTrack='';const pi=window.FHPlaylistImport;let importDraft=[];const pendingId=x=>typeof x==='string'&&/^pending:[a-z0-9-]+$/i.test(x);const realId=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);const makeId=()=>crypto.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2);
function loadLists(){try{const data=JSON.parse(localStorage.getItem(playlistKey)||'{}');lists=Array.isArray(data.lists)?data.lists.map(sanitizeList).filter(Boolean):[];active=lists.some(x=>x.id===data.active)?data.active:lists[0]?.id||''}catch{lists=[];active=''}}
function persist(){try{localStorage.setItem(playlistKey,JSON.stringify({lists,active}))}catch{ui.status('No se pudieron guardar las listas.',true)}}
function selected(){return lists.find(x=>x.id===active)}
function button(text,label,fn){const b=node('button',text);b.type='button';b.title=label;b.setAttribute('aria-label',label);b.onclick=fn;return b}
function playlist(){
 const sel=e('playlistSelect');sel.replaceChildren();if(!lists.length){const opt=node('option','Sin listas');opt.value='';sel.append(opt)}else for(const l of lists){const opt=node('option',l.name);opt.value=l.id;sel.append(opt)}sel.value=active;
 const l=selected();e('renamePlaylist').disabled=e('deletePlaylist').disabled=!l;e('exportRekordbox').disabled=!l?.ids.length;e('addFiltered').disabled=!filteredIds.length;
 const waiting=l?.ids.filter(id=>pendingId(id)).length||0;e('resolvePlaylist').hidden=!waiting;e('playlistCount').textContent=l?l.ids.length+' pistas'+(waiting?' · '+waiting+' pendientes':''):'Crea una lista para organizar tus pistas.';
 const container=e('playlistRows');container.replaceChildren();if(!l?.ids.length){container.append(node('p',l?'Lista vacía.':'Aún no tienes listas.','playlist-empty'));return}
 for(const [index,id] of l.ids.entries()){const r=tracks.get(id),v=r?db.values(r):null,pending=l.pending?.[id];const row=node('div',null,'playlist-row'+(pending?' playlist-pending':'')),info=node('div');info.append(node('strong',v?.title||(pending?pending.replace(/\\/g,'/').split('/').pop():'Pista no disponible')),node('small',pending?'Pendiente de importar':v?.artist||v?.genre||''));if(pending)info.title=pending;else if(r){row.title='Doble clic para reproducir';row.addEventListener('click',ev=>{if(!actionTarget(ev)){showPreview(id);handleClick(id,'playlist',ev)}});row.addEventListener('dblclick',ev=>{if(!actionTarget(ev))handleDouble(id,'playlist',ev)})}
 const play=button('▶','Reproducir '+(v?.title||'pista'),()=>playTrack(id,'playlist'));play.disabled=!r;const move=node('div',null,'move-buttons');const up=button('↑','Subir pista',()=>reorder(l,index,-1)),down=button('↓','Bajar pista',()=>reorder(l,index,1));up.disabled=index===0;down.disabled=index===l.ids.length-1;move.append(up,down);row.append(play,info,move,button('×','Quitar de la lista',()=>{l.ids=l.ids.filter(x=>x!==id);if(l.pending)delete l.pending[id];persist();playlist()}));container.append(row)}
}
function reorder(l,index,delta){const target=index+delta;if(target<0||target>=l.ids.length)return;[l.ids[index],l.ids[target]]=[l.ids[target],l.ids[index]];persist();playlist()}
function createList(){const name=prompt('Nombre de la nueva lista:')?.trim();if(!name)return null;const l={id:makeId(),name:name.slice(0,100),ids:[]};lists.push(l);active=l.id;persist();playlist();return l}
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
 container.replaceChildren();const make=(value,label,n)=>{const b=node('button',null,'facet-option');b.type='button';b.setAttribute('aria-pressed',String(current===value));b.append(node('span',label),node('span',String(n)));b.onclick=()=>{if(selectId==='genre')e('album').value='';select.value=value;select.dispatchEvent(new Event('change'))};if(field==='genre'&&value){b.title='Botón derecho: opciones del género';b.dataset.genre=value;b.setAttribute('aria-haspopup','menu');b.addEventListener('contextmenu',ev=>{ev.preventDefault();openGenreMenu(value,b,ev)});b.addEventListener('keydown',ev=>{if(isMenuKey(ev)){ev.preventDefault();openGenreMenu(value,b,ev,true)}})}return b};
 container.append(make('',allLabel,values.length));for(const [v,n] of [...groups].sort((a,b)=>cmp(a[0],b[0])))container.append(make(v,v,n));
 if(missing)container.append(node('p',missing+' '+missingLabel,'note'));
}
function render(rows,ids){closeContextMenu();tracks=new Map(rows.map(r=>[r.id,r]));filteredIds=ids;const vals=rows.map(db.values);facet('genreFacet','genreTotal','genre',vals,'genre','Todos los géneros','sin género');const genre=e('genre').value;facet('albumFacet','albumTotal','album',vals.filter(v=>!genre||v.genre===genre),'album','Todos los álbumes','sin álbum');resolvePending();playlist();renderSelection();updateCover()}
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
// Read the actual MP3 artwork using verified paths or a previously linked file.
async function extractCover(id,provided=null){
 const parser=window.FHMP3Cover;if(!parser)throw Error('Lector de carátulas no disponible.');
 const f=provided||files.get(id);if(f)return db.coverData(await parser.preview(await parser.fromBlob(f)));
 const row=tracks.get(id)||await db.read(id);if(!row)throw Error('Pista no disponible.');
 if(window.FHNative?.readCover){for(const p of nativeTrackPaths(id,row)){try{return db.coverData(await parser.preview(await window.FHNative.readCover(windowsPath(p),id)))}catch{}}}
 const h=await getHandle(id);if(h&&await h.queryPermission({mode:'read'})==='granted'){const local=await h.getFile();if(await db.identity(local)!==id)throw Error('El MP3 cambió.');return db.coverData(await parser.preview(await parser.fromBlob(local)))}
 throw Error('No se pudo localizar el MP3 original.');
}
async function recoverArtwork(id,provided=null){
 if(coverLookups.has(id))return coverLookups.get(id);
 const operation=(async()=>{const r=await db.read(id);if(!r)return {state:'missing'};if(r.libraryMeta?.coverAt||db.coverData(r.libraryMeta?.cover))return {state:'retained'};let data;try{data=await extractCover(id,provided)}catch{return {state:'missing'}}if(!data)return {state:'absent'};const out=await db.recoverCover(id,data);if(out.record&&tracks.has(id)){tracks.set(id,out.record);if((previewId||current)===id)updateCover()}return out})();
 coverLookups.set(id,operation);try{return await operation}finally{coverLookups.delete(id)}
}
function updateCover(){
 const id=previewId||current,r=tracks.get(id),img=e('playerCoverImage'),cover=db.coverData(r?.libraryMeta?.cover);
 img.hidden=!cover;e('playerCoverPlaceholder').hidden=!!cover;e('playerCover').disabled=!r;
 if(cover){if(img.getAttribute('src')!==cover)img.src=cover}else img.removeAttribute('src');
 const title=r?db.values(r).title:'';e('playerCover').title=r?'Editar carátula de '+title:'Selecciona una pista para añadir su carátula';
 const label=e('playerCoverLabel');label.hidden=!r||!current||id===current;label.textContent=label.hidden?'':'Carátula seleccionada: '+title;
 e('playerPlay').disabled=!r;updatePlayButton();
}
e('playerCover').onclick=()=>{const id=previewId||current;if(id&&tracks.has(id))ui.openDetail(id)};
function titleFor(id){const r=tracks.get(id);return r?db.values(r):null}
function showPreview(id){
 if(!tracks.has(id))return;previewId=id;updateCover();
 if(!current){e('playerTitle').textContent=titleFor(id).title;e('playerSubtitle').textContent='Seleccionada · Doble clic o ▶ para reproducir';}
 clearTimeout(previewTimer);const r=tracks.get(id);if(!r.libraryMeta?.coverAt&&!db.coverData(r.libraryMeta?.cover))previewTimer=setTimeout(()=>{if((previewId||current)===id)void recoverArtwork(id).catch(()=>{})},220);
}
function updateButtons(){const i=queue.indexOf(current);e('playerPrev').disabled=i<=0;e('playerNext').disabled=i<0||i>=queue.length-1}
function releaseUrl(value){if(!value)return;if(value.startsWith('blob:'))URL.revokeObjectURL(value);else if(window.FHNative?.releaseAudio)void window.FHNative.releaseAudio(value).catch(()=>{})}
function clearAudio(){audio.pause();audio.removeAttribute('src');audio.load();releaseUrl(url);url='';playingId=''}
function missing(reason){e('playerSubtitle').textContent='No se pudo abrir el MP3. '+(reason||'Localiza el archivo original.');e('playerSubtitle').title=e('playerSubtitle').textContent;e('linkAudio').hidden=false}
function explanation(err){return String(err?.message||err||'').replace(/^Error invoking remote method '[^']+': Error: /,'').slice(0,200)}
async function startAudio(id,source,revision,artist){
 if(revision!==token||id!==current){releaseUrl(source);return}
 clearAudio();url=source;audio.src=url;playingId=id;e('linkAudio').hidden=true;e('playerSubtitle').textContent=artist||titleFor(id)?.artist||'Reproduciendo';e('playerSubtitle').title=e('playerSubtitle').textContent;
 try{await audio.play();return true}catch(err){if(revision===token){if(err?.name==='NotAllowedError'){e('playerSubtitle').textContent='Pulsa ▶ en el reproductor para escuchar.';return true}missing(explanation(err)||'Comprueba el formato del archivo.')}return false}
}
async function setAudio(id,f,revision){if(revision!==token||id!==current)return;void recoverArtwork(id,f).catch(()=>{});return startAudio(id,URL.createObjectURL(f),revision,titleFor(id)?.artist||f.name)}
async function playTrack(id,source='catalog',existingQueue=false){
 if(!tracks.has(id)){ui.status('La pista no está disponible en el catálogo.',true);return}
 const revision=++token;current=previewId=id;clearTimeout(previewTimer);let failure='';
 try{
  const row=tracks.get(id),v=titleFor(id);e('playerTitle').textContent=v.title;e('playerSubtitle').textContent='Abriendo MP3…';e('playerSubtitle').title='';e('linkAudio').hidden=true;updateCover();clearAudio();
  if(!existingQueue)queue=(source==='playlist'?selected()?.ids||[]:filteredIds).filter(x=>tracks.has(x));if(!queue.includes(id))queue=[id,...queue];updateButtons();
  // Native streaming avoids moving the whole MP3 through IPC and blob URLs.
  const paths=nativeTrackPaths(id,row);
  if(window.FHNative?.openAudio){for(const path of paths){if(revision!==token)return;try{const address=await window.FHNative.openAudio(windowsPath(path),id);if(revision!==token){releaseUrl(address);return}void recoverArtwork(id).catch(()=>{});if(await startAudio(id,address,revision,v.artist||row.name))return;if(revision!==token)return;failure='El reproductor no pudo decodificar el archivo.'}catch(err){failure=explanation(err)}}}
  if(revision!==token)return;let f=files.get(id);
  if(!f&&window.FHNative?.readTrack){for(const path of paths){if(revision!==token)return;try{const data=await window.FHNative.readTrack(windowsPath(path),id);f=new File([data],row.name,{type:'audio/mpeg'});files.set(id,f);break}catch(err){failure=explanation(err)}}}
  if(!f){const h=await getHandle(id);if(h){let p=await h.queryPermission({mode:'read'});if(p==='prompt')p=await h.requestPermission({mode:'read'});if(p==='granted'){f=await h.getFile();if(await db.identity(f)!==id){f=null;failure='El MP3 cambió. Vuelve a importarlo.'}else files.set(id,f)}}}
  if(revision!==token)return;if(f){await setAudio(id,f,revision);return}clearAudio();missing(failure||'No hay una ruta local disponible.');
 }catch(err){if(revision===token){missing(explanation(err));console.warn('Reproductor',err)}}
}
function updatePlayButton(){const b=e('playerPlay'),pause=(previewId||current)===playingId&&!!url&&audio.paused===false;b.textContent=pause?'⏸':'▶';b.title=pause?'Pausar reproducción':'Reproducir pista seleccionada';b.setAttribute('aria-label',b.title)}
audio.onplay=audio.onpause=updatePlayButton;
e('playerPlay').onclick=()=>{const id=previewId||current;if(!id)return;if(id===playingId&&url){if(audio.paused)void audio.play().catch(err=>missing(explanation(err)));else audio.pause();return}void playTrack(id,'catalog')};
function advance(n){const i=queue.indexOf(current),id=queue[i+n];if(id)playTrack(id,'catalog',true)}
e('playerPrev').onclick=()=>advance(-1);e('playerNext').onclick=()=>advance(1);audio.onended=()=>advance(1);
audio.onerror=()=>{if(current&&url&&audio.getAttribute('src'))missing('Error de audio '+(audio.error?.code||'')+'. '+(audio.error?.message||'Comprueba el MP3 original.'))};
async function linkFile(f,h,id,revision){if(await db.identity(f)!==id){ui.status('El archivo elegido no coincide con la huella de esta pista. Selecciona el MP3 original.',true);return}await remember(id,f,h);await setAudio(id,f,revision)}
e('linkAudio').onclick=async()=>{if(!current)return;const id=current,revision=token;try{if(typeof showOpenFilePicker==='function'){const [h]=await showOpenFilePicker({...fileOpts,multiple:false});if(h)await linkFile(await h.getFile(),h,id,revision)}else e('audioFile').click()}catch(err){if(err.name!=='AbortError')e('audioFile').click()}};
e('audioFile').onchange=async()=>{const f=e('audioFile').files[0],id=current,revision=token;e('audioFile').value='';if(!f||!id)return;try{await linkFile(f,null,id,revision)}catch{ui.status('No se pudo abrir el archivo.',true)}};
function sanitizeList(value){if(!value||typeof value.id!=='string'||typeof value.name!=='string'||!Array.isArray(value.ids))return null;const pending=Object.create(null),ids=[];for(const id of value.ids){if(realId(id)){ids.push(id);continue}if(pendingId(id)){const path=pi.localPath(value.pending?.[id]);if(path){ids.push(id);pending[id]=path.slice(0,2000)}}}return {id:value.id.slice(0,100),name:value.name.slice(0,100),ids:[...new Set(ids)],pending}}
function mergeLists(data){if(!Array.isArray(data))return;for(const value of data){const incoming=sanitizeList(value);if(!incoming)continue;const old=lists.find(l=>l.id===incoming.id);if(old){old.ids=[...new Set([...old.ids,...incoming.ids])];old.pending={...(old.pending||{}),...incoming.pending}}else lists.push(incoming)}if(!active)active=lists[0]?.id||'';resolvePending();persist();playlist()}
function resolvePending(allowName=false,only=null){
 if(!lists.some(l=>l.ids.some(pendingId)))return;
 const ix=pi.indexRecords([...tracks.values()],resolveTrack);let changed=false;
 for(const l of lists){if(!l.pending||only&&l!==only)continue;const seen=new Set(),next=[];for(const id of l.ids){let target=id;const path=l.pending[id];if(pendingId(id)&&path){const found=pi.match(ix,path);if(found&&(allowName||found.method!=='nombre único')){target=found.id;delete l.pending[id];changed=true}}if(!seen.has(target)){seen.add(target);next.push(target)}else changed=true}l.ids=next}
 if(changed)persist();
}
e('resolvePlaylist').onclick=()=>{const l=selected();if(!l)return;const before=l.ids.filter(pendingId).length;if(!confirm('¿Buscar pistas pendientes? Se usarán las rutas coincidentes y, cuando no haya duplicados, el nombre de archivo.'))return;resolvePending(true,l);playlist();const after=l.ids.filter(pendingId).length;ui.status((before-after)+' pistas localizadas · '+after+' pendientes. Importa primero los MP3 que falten.');};
function draftPlaylist(items){
 const ix=pi.indexRecords([...tracks.values()],resolveTrack);
 return items.map(x=>{const entries=x.entries.map(path=>({path,match:pi.match(ix,path)}));return {...x,entries}});
}
async function loadPlaylistFiles(files){
 const items=[],errors=[];for(const f of files){try{if(f.size>20*1024*1024)throw Error('Archivo demasiado grande (máximo 20 MB).');const buf=await f.arrayBuffer();let text=new TextDecoder('utf-8').decode(buf);if(text.includes('\uFFFD')&&/\.m3u$/i.test(f.name))text=new TextDecoder('windows-1252').decode(buf);const name=f.name.replace(/\.(m3u8?|xml)$/i,'');const result=/\.xml$/i.test(f.name)?pi.xml(text,name,DOMParser):pi.m3u(text,name);items.push(...result)}catch(err){errors.push(f.name+': '+err.message)}} 
 importDraft=draftPlaylist(items);const panel=e('playlistImportPreview');panel.replaceChildren();
 for(const x of importDraft){const box=node('div',null,'playlist-import-item'),title=node('strong',x.name),matched=x.entries.filter(z=>z.match).length,byName=x.entries.filter(z=>z.match?.method==='nombre único').length;box.append(title,node('p',x.entries.length+' MP3 · '+matched+' coincidencias · '+(x.entries.length-matched)+' pendientes'+(x.ignored?' · '+x.ignored+' entradas no MP3 omitidas':'')));if(byName)box.append(node('p',byName+' coincidencias por nombre de archivo único. Comprueba las pistas al importar.','note'));if(x.entries.some(z=>!z.match)){const out=node('details'),summary=node('summary','Ver pistas pendientes');out.append(summary);for(const z of x.entries.filter(z=>!z.match).slice(0,50))out.append(node('p',z.path,'note'));box.append(out)}panel.append(box)}
 e('playlistImportStatus').textContent=errors.join(' · ')||(!importDraft.length?'No se encontraron listas.':'');
 e('confirmPlaylistImport').disabled=!importDraft.length;e('playlistImportDialog').showModal();
}
e('importPlaylist').onclick=()=>e('playlistFiles').click();
e('playlistFiles').onchange=async()=>{const files=Array.from(e('playlistFiles').files);e('playlistFiles').value='';if(files.length)await loadPlaylistFiles(files)};
e('cancelPlaylistImport').onclick=()=>e('playlistImportDialog').close();
e('confirmPlaylistImport').onclick=()=>{let n=0,waiting=0;for(const p of importDraft){const l={id:makeId(),name:p.name.trim().slice(0,100)||'Lista importada',ids:[],pending:Object.create(null)};const seen=new Set();for(const z of p.entries){let id=z.match?.id;if(!id){const key=z.path.toLocaleLowerCase('es');if(seen.has('path:'+key))continue;seen.add('path:'+key);id='pending:'+makeId();l.pending[id]=z.path;waiting++}if(!seen.has(id)){seen.add(id);l.ids.push(id)}}lists.push(l);active=l.id;n++}persist();playlist();e('playlistImportDialog').close();ui.status(n+' listas importadas'+(waiting?' · '+waiting+' pistas pendientes de localizar.':'.'));importDraft=[]};


e('addFiltered').onclick=()=>{if(!filteredIds.length)return;const l=selected()||createList();if(!l)return;const ids=filteredIds.filter(id=>!l.ids.includes(id));if(!ids.length){ui.status('Todas las pistas filtradas ya están en la lista.');return}if(!confirm('¿Añadir '+ids.length+' pistas a «'+l.name+'»?'))return;l.ids.push(...ids);persist();playlist();ui.status(ids.length+' pistas añadidas a '+l.name+'.')};
const rb=window.FHRekordbox,dialog=e('rekordboxDialog'),rootKey='fh-library-rekordbox-roots';
let roots=Object.create(null),manualPaths=Object.create(null),exportItems=[],exportName='',missingCount=0;
const manualKey='fh-library-rekordbox-track-paths-v1';
try{Object.assign(manualPaths,JSON.parse(localStorage.getItem(manualKey)||'{}'))}catch{}
try{Object.assign(roots,JSON.parse(localStorage.getItem(rootKey)||'{}'))}catch{}
function updateExport(){
 let ready=0;for(const item of exportItems){const val=item.manual?rb.cleanPath(item.input.value):rb.resolve(item.parts,roots);if(!item.manual)item.input.value=val;item.path=val;if(rb.valid(val)&&/\.mp3$/i.test(val))ready++}
 const blocked=missingCount>0||ready!==exportItems.length||!ready;
 e('rbM3U8').disabled=e('rbXML').disabled=e('rbCopyPaths').disabled=e('rbSavePaths').disabled=blocked;e('rbStatus').textContent=ready+' de '+(exportItems.length+missingCount)+' pistas con ruta absoluta'+(missingCount?' · '+missingCount+' no están en el catálogo, quítalas de la lista o vuelve a importarlas.':'')+(blocked&&!missingCount?' · Completa las rutas pendientes.':'');
}
function openExport(source){
 const fromSelection=source==='selection';const l=fromSelection?{name:'Selección Ferhugar',ids:selectionIds()}:selected();if(!l?.ids.length)return;exportName=l.name;exportItems=[];missingCount=0;
 e('rbTitle').textContent=fromSelection?'Pistas seleccionadas · Rekordbox':'Exportar lista a Rekordbox';
 for(const id of l.ids){const r=tracks.get(id);if(!r){missingCount++;continue}exportItems.push({record:r,v:db.values(r),parts:rb.split(r),path:manualPaths[id]||'',manual:!!manualPaths[id]})}
 e('rbListName').textContent=exportName+' · '+l.ids.length+' pistas · orden de la lista';
 const box=e('rbRoots'),pathBox=e('rbPaths');box.replaceChildren();pathBox.replaceChildren();
 const groups=[...new Set(exportItems.filter(x=>!x.parts.absolute).map(x=>x.parts.group))];
 for(const group of groups){const label=node('label',group?'Ruta completa de «'+group+'»':'Carpeta para archivos sin ruta registrada'),input=node('input');input.type='text';input.placeholder=group?'L:\\Música\\'+group:'L:\\Música';input.value=roots[group]||'';input.oninput=()=>{roots[group]=input.value;updateExport()};label.append(input);box.append(label)}
 if(!groups.length)box.append(node('p','Las pistas ya tienen rutas absolutas registradas.','note'));
 for(const item of exportItems){const label=node('label',item.v.title+' · '+(item.record.paths?.[0]||item.record.name)),input=node('input');input.type='text';input.placeholder='Ruta absoluta al MP3';item.input=input;input.value=item.path||'';input.oninput=()=>{item.manual=true;updateExport()};label.append(input);pathBox.append(label)}
 updateExport();dialog.showModal();
}
function saveExport(format){updateExport();if(e('rbM3U8').disabled)return;try{
 const data=format==='xml'?rb.buildXML(exportName,exportItems):rb.buildM3U(exportItems);
 const filename=(exportName.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').trim()||'Ferhugar_DJ')+'.'+format;
 const blob=new Blob([data],{type:format==='xml'?'application/xml;charset=utf-8':'audio/x-mpegurl;charset=utf-8'}),link=node('a');const addr=URL.createObjectURL(blob);link.href=addr;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(addr),1000);
 savePaths();e('rbStatus').textContent='Archivo '+format.toUpperCase()+' generado con '+exportItems.length+' pistas. Las rutas deben coincidir con las de tu PC.';ui.status('Lista exportada: '+filename);
 }catch(err){e('rbStatus').textContent='No se pudo exportar: '+err.message}}
e('exportRekordbox').onclick=()=>openExport('playlist');e('rbClose').onclick=()=>dialog.close();e('rbM3U8').onclick=()=>saveExport('m3u8');e('rbXML').onclick=()=>saveExport('xml');


function selectionIds(){return filteredIds.filter(id=>selectedTracks.has(id)&&tracks.has(id))}
function renderSelection(){
 const visible=new Set(filteredIds);for(const id of selectedTracks)if(!visible.has(id)||!tracks.has(id))selectedTracks.delete(id);
 const ids=selectionIds();for(const tr of e('rows').querySelectorAll('tr[data-track-id]'))tr.setAttribute('aria-selected',String(selectedTracks.has(tr.dataset.trackId)));
 const has=ids.length>0;e('selectionBar').classList.toggle('selected',has);e('selectionSummary').textContent=has?ids.length+' '+(ids.length===1?'pista seleccionada':'pistas seleccionadas'):'Selecciona una pista · Ctrl o Mayús para varias';
 for(const id of ['dragSelected','copySelection','exportSelection','clearSelection','bulkEditTracks','removeSelectedTracks'])e(id).disabled=!has;
 e('selectAllTracks').disabled=!filteredIds.length||ids.length===filteredIds.length;
 e('recoverCovers').disabled=!filteredIds.length;
}
function selectTrack(id,ev){
 if(!tracks.has(id))return;const multi=ev.ctrlKey||ev.metaKey;
 if(ev.shiftKey&&filteredIds.includes(anchorTrack)){const a=filteredIds.indexOf(anchorTrack),b=filteredIds.indexOf(id);if(!multi)selectedTracks.clear();for(const i of filteredIds.slice(Math.min(a,b),Math.max(a,b)+1))selectedTracks.add(i)}
 else if(multi){if(selectedTracks.has(id))selectedTracks.delete(id);else selectedTracks.add(id);anchorTrack=id}
 else {selectedTracks.clear();selectedTracks.add(id);anchorTrack=id}
 renderSelection();
 if(selectedTracks.has(id))showPreview(id);else if(!selectedTracks.has(previewId)){previewId=selectionIds().at(-1)||current;updateCover()}
}
const rowFrom=ev=>ev.target.closest('tr[data-track-id]');
const actionTarget=ev=>ev.target.closest('button,input,select,a,textarea');
const normalClick=ev=>ev.button===0&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey&&!ev.altKey;
function holdRefresh(){return Math.max(contextMenu.hidden?0:450,refreshAfter-Date.now())}
function gesturePlay(id,source){const now=Date.now();if(lastGesture?.id===id&&lastGesture.source===source&&now-lastGesture.at<240)return;lastGesture={id,source,at:now};lastClick=null;void playTrack(id,source)}
function handleClick(id,source,ev){if(!normalClick(ev)){lastClick=null;return}const now=Date.now();refreshAfter=now+650;const previous=lastClick;lastClick={id,source,at:now};if(ev.detail===2||(previous?.id===id&&previous.source===source&&now-previous.at<=500)){ev.preventDefault();gesturePlay(id,source)}}
function handleDouble(id,source,ev){if(!normalClick(ev))return;ev.preventDefault();gesturePlay(id,source)}
e('rows').addEventListener('click',ev=>{const tr=rowFrom(ev);if(!tr||actionTarget(ev)){lastClick=null;return}if(normalClick(ev))refreshAfter=Date.now()+650;selectTrack(tr.dataset.trackId,ev);handleClick(tr.dataset.trackId,'catalog',ev)});
e('rows').addEventListener('dblclick',ev=>{const tr=rowFrom(ev);if(!tr||actionTarget(ev))return;handleDouble(tr.dataset.trackId,'catalog',ev)});
e('rows').addEventListener('contextmenu',ev=>{const tr=rowFrom(ev);if(!tr)return;ev.preventDefault();openTrackMenu(tr,ev)});
e('rows').addEventListener('keydown',ev=>{const tr=rowFrom(ev);if(!tr||ev.target!==tr)return;
 if(isMenuKey(ev)){ev.preventDefault();openTrackMenu(tr,ev,true);return}
 if(ev.key==='Delete'&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey&&!ev.altKey){ev.preventDefault();if(!ev.repeat){if(!selectedTracks.has(tr.dataset.trackId))selectTrack(tr.dataset.trackId,{});openRemoveSelection()}return}
 if(ev.key==='Enter'&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey&&!ev.altKey){ev.preventDefault();if(!ev.repeat){selectTrack(tr.dataset.trackId,ev);void playTrack(tr.dataset.trackId,'catalog')}}
 else if(ev.key===' '||ev.key==='Enter'){ev.preventDefault();selectTrack(tr.dataset.trackId,ev)}
 else if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='a'){ev.preventDefault();selectAllTracks()}
});
e('clearSelection').onclick=()=>{selectedTracks.clear();anchorTrack='';previewId=current;clearTimeout(previewTimer);renderSelection();updateCover();if(!current){e('playerTitle').textContent='Ninguna canción seleccionada';e('playerSubtitle').textContent='Haz doble clic en una canción para reproducirla.'}};
function selectAllTracks(){selectedTracks.clear();for(const id of filteredIds)if(tracks.has(id))selectedTracks.add(id);anchorTrack=filteredIds[0]||'';renderSelection()}
e('selectAllTracks').onclick=selectAllTracks;

// Recover artwork for the current selection, or all filtered results.
const coverDialog=e('coverRecoveryDialog');let coverScope=[],coverScan=false,coverStop=false;
e('recoverCovers').onclick=()=>{if(coverScan||!e('progress').hidden)return;const chosen=selectionIds();coverScope=(chosen.length?chosen:filteredIds).slice();if(!coverScope.length)return;const missing=coverScope.filter(id=>{const m=tracks.get(id)?.libraryMeta;return !m?.coverAt&&!db.coverData(m?.cover)}).length;e('coverRecoveryScope').textContent=coverScope.length.toLocaleString('es-ES')+' '+(chosen.length?'pistas seleccionadas':'resultados filtrados')+' · '+missing+' sin carátula asignada.';e('coverRecoveryStatus').textContent='';e('coverRecoveryProgress').hidden=true;e('coverRecoveryStart').disabled=!missing;e('coverRecoveryStart').hidden=false;e('coverRecoveryClose').textContent='Cerrar';coverDialog.showModal()};
e('coverRecoveryClose').onclick=()=>{if(coverScan){coverStop=true;e('coverRecoveryClose').disabled=true;e('coverRecoveryStatus').textContent='Deteniendo al terminar el archivo actual…'}else coverDialog.close()};
coverDialog.addEventListener('cancel',ev=>{if(coverScan){ev.preventDefault();e('coverRecoveryClose').click()}});
e('coverRecoveryStart').onclick=async()=>{if(coverScan||!ui.beginCoverScan())return;coverScan=true;coverStop=false;const ids=coverScope.slice(),pr=e('coverRecoveryProgress'),msg=e('coverRecoveryStatus');let found=0,retained=0,absent=0,missing=0,errors=0,done=0;pr.hidden=false;pr.max=ids.length;pr.value=0;e('coverRecoveryStart').hidden=true;e('coverRecoveryClose').textContent='Detener';const summary=()=>`${done} / ${ids.length} · ${found} recuperadas · ${retained} conservadas · ${absent} sin imagen incrustada · ${missing} no localizadas${errors?' · '+errors+' errores':''}`;msg.textContent=summary();try{for(const id of ids){if(coverStop)break;try{const out=await recoverArtwork(id);if(out.state==='found')found++;else if(out.state==='retained')retained++;else if(out.state==='absent')absent++;else missing++}catch{errors++}pr.value=++done;if(!coverStop)msg.textContent=summary();if(done%20===0)await new Promise(r=>setTimeout(r,0))}}finally{coverScan=false;e('coverRecoveryClose').disabled=false;e('coverRecoveryClose').textContent='Cerrar';msg.textContent=(coverStop?'Detenido. ':'Terminado. ')+summary();await ui.endCoverScan()}};
// Header click targets the requested column, without changing the existing row
// selection. With no selected rows it explicitly previews all filtered results.
const bulkDialog=e('bulkEditDialog'),bulkField=e('bulkField'),bulkValue=e('bulkValue'),bulkStatus=e('bulkStatus');
const bulkLabels={room:'Sala',genre:'Género',album:'Álbum',artist:'Artista',era:'Época',year:'Año',title:'Título'};
let bulkIds=[],bulkWorking=false;
const countText=n=>n.toLocaleString('es-ES')+' '+(n===1?'pista':'pistas');
function bulkPreview(){
 const value=bulkValue.value.trim(),field=bulkField.value;
 const nonEmpty=bulkIds.reduce((n,id)=>n+(String(db.values(tracks.get(id)||{name:''})[field]??'').trim()?1:0),0);
 const replacing=value?bulkIds.reduce((n,id)=>{const old=String(db.values(tracks.get(id)||{name:''})[field]??'');return n+(old&&old!==value?1:0)},0):0;
 e('bulkPreview').textContent=value?(replacing?countText(replacing)+' ya tienen otro valor en '+bulkLabels[field].toLowerCase()+' y se sustituirá.':'No se reemplazarán valores distintos ya existentes.'):(nonEmpty?countText(nonEmpty)+' ya tienen un valor en esta columna.':'Esta columna está vacía en las pistas elegidas.');
 e('bulkApply').textContent='Aplicar a '+countText(bulkIds.length);
 e('bulkApply').disabled=bulkWorking||!value||!bulkIds.length||(field==='year'&&!/^\d{4}$/.test(value));
}
function bulkFieldChanged(){
 const k=bulkField.value;bulkValue.value='';bulkValue.maxLength=k==='year'?4:600;bulkValue.inputMode=k==='year'?'numeric':'text';bulkValue.placeholder=k==='room'?'Ej. Attica':k==='year'?'Ej. 1995':'Introduce '+bulkLabels[k].toLowerCase();
 const vals=[...new Set([...tracks.values()].map(r=>String(db.values(r)[k]??'')).filter(Boolean))].sort(cmp).slice(0,1000);
 e('bulkSuggestions').replaceChildren(...vals.map(val=>{const option=node('option');option.value=val;return option}));
 bulkStatus.textContent='';bulkPreview();
}
function openBulk(field='room',allowAll=false){
 if(bulkWorking||!e('progress').hidden){ui.status('Espera a que termine la operación en curso.',true);return}
 const selectedIds=selectionIds();
 bulkIds=selectedIds.length?[...selectedIds]:allowAll?filteredIds.filter(id=>tracks.has(id)):[];
 if(!bulkIds.length){ui.status('No hay pistas para editar. Selecciona pistas de la biblioteca.',true);return}
 bulkField.value=bulkLabels[field]?field:'room';
 e('bulkScope').textContent=(selectedIds.length?'Selección actual: ':'Todos los resultados del filtro: ')+countText(bulkIds.length)+(bulkIds.length>50?' (incluidas otras páginas)':'');
 bulkFieldChanged();bulkDialog.showModal();bulkValue.focus();
}
e('bulkEditTracks').onclick=()=>openBulk();
document.querySelectorAll('[data-bulk-field]').forEach(button=>button.onclick=()=>openBulk(button.dataset.bulkField,true));
bulkField.onchange=bulkFieldChanged;bulkValue.oninput=bulkPreview;
e('bulkCancel').onclick=()=>{if(!bulkWorking)bulkDialog.close()};
bulkDialog.addEventListener('cancel',ev=>{if(bulkWorking)ev.preventDefault()});
e('bulkEditForm').onsubmit=async ev=>{
 ev.preventDefault();if(bulkWorking||e('bulkApply').disabled)return;
 if(!e('progress').hidden){bulkStatus.textContent='Espera a que termine la operación en curso.';return}
 const field=bulkField.value,val=bulkValue.value.trim(),ids=bulkIds.slice();
 bulkWorking=true;bulkField.disabled=bulkValue.disabled=e('bulkApply').disabled=e('bulkCancel').disabled=true;bulkStatus.textContent='Guardando los cambios…';
 // Prevent update/restart and other catalogue imports while this transaction runs.
 e('progress').hidden=false;e('progressText').textContent='Editando '+countText(ids.length)+'…';e('progressBar').removeAttribute('value');e('stop').hidden=true;
 try{
  const result=await db.bulkEdit(ids,field,val);
  bulkDialog.close();await ui.refresh();
  ui.status(bulkLabels[field]+': «'+val+'» · '+countText(result.changed)+' actualizada'+(result.changed===1?'':'s')+(result.unchanged?' · '+result.unchanged+' ya tenían ese valor':'')+(result.missing?' · '+result.missing+' no disponibles':'')+'.');
 }catch(err){bulkStatus.textContent='No se guardaron los cambios: '+err.message}
 finally{e('progress').hidden=true;e('stop').hidden=false;bulkWorking=false;bulkField.disabled=bulkValue.disabled=e('bulkCancel').disabled=false;bulkPreview()}
};

// Preview the exact selected record(s), including registered paths to
// distinguish versions that share a title. The physical files stay untouched.
const removeDialog=e('removeSelectionDialog');let removalIds=[],removing=false;
function openRemoveSelection(ids=selectionIds(),genre=''){
 if(removing||!e('progress').hidden){ui.status('Espera a que termine la operación en curso.',true);return}
 removalIds=[...new Set(ids)].filter(id=>tracks.has(id));if(!removalIds.length)return;
 e('removeSelectionCount').textContent=(genre?'Género «'+genre+'»: ':'')+countText(removalIds.length)+' seleccionada'+(removalIds.length===1?'':'s');
 e('removeSelectionStatus').textContent='';
 e('removeSelectionConfirm').textContent='Quitar '+countText(removalIds.length);
 const preview=e('removeSelectionPreview');preview.replaceChildren();
 for(const id of removalIds.slice(0,100)){
  const r=tracks.get(id),v=db.values(r),box=node('div');
  box.append(node('strong',[v.title,v.artist].filter(Boolean).join(' — ')),node('small',r.name),node('small',(r.paths||[]).slice(0,5).join(' · ')||'Sin ruta registrada'));
  if((r.paths||[]).length>5)box.append(node('small','+'+(r.paths.length-5)+' rutas registradas'));
  preview.append(box);
 }
 if(removalIds.length>100)preview.append(node('p','Y '+countText(removalIds.length-100)+' más.','note'));
 removeDialog.showModal();
}
e('removeSelectedTracks').onclick=()=>openRemoveSelection();
e('removeSelectionCancel').onclick=()=>{if(!removing)removeDialog.close()};
removeDialog.addEventListener('cancel',ev=>{if(removing)ev.preventDefault()});
e('removeSelectionConfirm').onclick=async()=>{
 if(removing||!removalIds.length||!e('progress').hidden)return;
 removing=true;e('removeSelectionConfirm').disabled=e('removeSelectionCancel').disabled=true;
 e('removeSelectionStatus').textContent='Quitando fichas…';
 e('progress').hidden=false;e('progressText').textContent='Actualizando catálogo…';e('progressBar').removeAttribute('value');e('stop').hidden=true;
 try{
  const result=await db.removeMany(removalIds);
  selectedTracks.clear();anchorTrack='';removeDialog.close();await ui.refresh();
  ui.status(countText(result.removed)+' retirada'+(result.removed===1?'':'s')+' del catálogo. Los MP3 originales están intactos.'+(result.missing?' · '+result.missing+' ya no estaban en el catálogo.':''));
 }catch(err){e('removeSelectionStatus').textContent='No se quitaron las pistas: '+err.message}
 finally{removing=false;e('removeSelectionConfirm').disabled=e('removeSelectionCancel').disabled=false;e('progress').hidden=true;e('stop').hidden=false}
};

// Desktop-style context menus. A right-click on a selected row retains the
// multi-selection; a right-click on any other row targets that row alone.
const contextMenu=e('libraryContextMenu');let contextTarget=null;
function isMenuKey(ev){return ev.key==='ContextMenu'||(ev.shiftKey&&ev.key==='F10')}
function closeContextMenu(restore=false){if(contextMenu.hidden)return;contextMenu.hidden=true;const target=contextTarget;contextTarget=null;if(restore)target?.focus({preventScroll:true})}
function showContextMenu(target,ev,keyboard,actions){
 closeContextMenu();contextTarget=target;contextMenu.replaceChildren();
 for(const [id,label,fn,danger] of actions){
  const b=node('button',label,danger?'context-danger':'');b.id=id;b.type='button';b.setAttribute('role','menuitem');b.onclick=()=>{closeContextMenu(true);fn()};contextMenu.append(b);
 }
 contextMenu.hidden=false;contextMenu.style.left='0px';contextMenu.style.top='0px';
 const bounds=contextMenu.getBoundingClientRect(),r=target.getBoundingClientRect(),x=keyboard?r.left:ev.clientX,y=keyboard?r.bottom:ev.clientY;
 contextMenu.style.left=Math.max(4,Math.min(x||0,window.innerWidth-bounds.width-4))+'px';
 contextMenu.style.top=Math.max(4,Math.min(y||0,window.innerHeight-bounds.height-4))+'px';
 contextMenu.children[0]?.focus({preventScroll:true});
}
function openTrackMenu(tr,ev,keyboard=false){
 const id=tr.dataset.trackId;if(!tracks.has(id))return;lastClick=null;
 if(!selectedTracks.has(id))selectTrack(id,{});else showPreview(id);
 const ids=selectionIds(),count=ids.length;
 showContextMenu(tr,ev,keyboard,[
  ['contextPlay','Reproducir',()=>playTrack(id,'catalog')],
  ['contextEdit','Editar ficha',()=>ui.openDetail(id)],
  ['contextAdd','Añadir a lista',()=>add(id)],
  ['contextRemove',count>1?'Quitar '+countText(count)+' del catálogo…':'Quitar pista del catálogo…',()=>openRemoveSelection(ids),true]
 ]);
}
function genreIds(genre){return [...tracks.values()].filter(r=>db.values(r).genre===genre).map(r=>r.id)}
function openGenreMenu(genre,target,ev,keyboard=false){
 const ids=genreIds(genre);if(!ids.length)return;
 showContextMenu(target,ev,keyboard,[
  ['contextClearGenre','Quitar género (conservar pistas)…',()=>openClearGenre(genre,ids)],
  ['contextRemoveGenreTracks','Quitar sus '+countText(ids.length)+' del catálogo…',()=>openRemoveSelection(ids,genre),true]
 ]);
}
document.addEventListener('pointerdown',ev=>{if(!contextMenu.hidden&&!contextMenu.contains(ev.target))closeContextMenu()});
document.addEventListener('keydown',ev=>{if(!contextMenu.hidden&&ev.key==='Escape'){ev.preventDefault();closeContextMenu(true)}});
contextMenu.addEventListener('keydown',ev=>{
 const items=[...contextMenu.children],i=items.indexOf(ev.target);
 if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();items[(i+(ev.key==='ArrowDown'?1:items.length-1))%items.length]?.focus()}
 else if(ev.key==='Home'||ev.key==='End'){ev.preventDefault();items[ev.key==='Home'?0:items.length-1]?.focus()}
 else if(ev.key==='Tab')closeContextMenu(true);
});
window.addEventListener('blur',()=>closeContextMenu());
window.addEventListener('resize',()=>closeContextMenu());
// Close on deliberate wheel scrolling, not on asynchronous focus/layout scroll events.
document.addEventListener('wheel',ev=>{if(!contextMenu.contains(ev.target))closeContextMenu()},true);

const genreDialog=e('clearGenreDialog');let genreScope=null,genreWorking=false;
function openClearGenre(genre,ids){
 if(genreWorking||!e('progress').hidden){ui.status('Espera a que termine la operación en curso.',true);return}
 const matching=ids.filter(id=>tracks.has(id)&&db.values(tracks.get(id)).genre===genre);if(!matching.length)return;
 genreScope={genre,ids:matching};e('clearGenreScope').textContent='«'+genre+'» · '+countText(matching.length);
 e('clearGenreStatus').textContent='';e('clearGenreConfirm').textContent='Quitar género';genreDialog.showModal();
}
e('clearGenreCancel').onclick=()=>{if(!genreWorking)genreDialog.close()};
genreDialog.addEventListener('cancel',ev=>{if(genreWorking)ev.preventDefault()});
e('clearGenreConfirm').onclick=async()=>{
 if(!genreScope||genreWorking||!e('progress').hidden)return;
 const {genre,ids}=genreScope;genreWorking=true;e('clearGenreConfirm').disabled=e('clearGenreCancel').disabled=true;
 e('clearGenreStatus').textContent='Actualizando género…';e('progress').hidden=false;e('progressText').textContent='Actualizando catálogo…';e('progressBar').removeAttribute('value');e('stop').hidden=true;
 try{
  const result=await db.bulkEdit(ids,'genre','',genre);
  genreDialog.close();
  if(e('genre').value===genre){e('genre').value='';e('album').value=''}
  await ui.refresh();
  ui.status('Género «'+genre+'» quitado de '+countText(result.changed)+'. Las canciones y los MP3 se conservan.'+(result.unchanged||result.missing?' · '+(result.unchanged+result.missing)+' fichas ya cambiadas o no disponibles.':''));
 }catch(err){e('clearGenreStatus').textContent='No se pudo quitar el género: '+err.message}
 finally{genreWorking=false;e('clearGenreConfirm').disabled=e('clearGenreCancel').disabled=false;e('progress').hidden=true;e('stop').hidden=false}
};

function resolveTrack(id){const r=tracks.get(id);if(!r)return'';const p=manualPaths[id]||rb.resolve(rb.split(r),roots);return rb.valid(p)&&/\.mp3$/i.test(p)?p:''}
function nativeTrackPaths(id,row){return [...new Set([resolveTrack(id),...(row?.paths||[]).map(rb.cleanPath)].filter(p=>p&&/^(?:[a-z]:\/|\/\/)/i.test(p)&&rb.valid(p)&&/\.mp3$/i.test(p)))]}
function windowsPath(p){return /^[A-Za-z]:\//.test(p)||p.startsWith('//')?p.replace(/\//g,'\\'):p}
function dragPaths(ids,dt){
 const paths=ids.map(resolveTrack);if(!paths.length||paths.some(p=>!p))return false;
 // URI list is standard HTML drag data. The OS/target decides whether to accept it as files.
 dt.effectAllowed='copy';
 dt.setData('text/uri-list',paths.map(rb.fileUri).join('\r\n'));
 dt.setData('text/plain',paths.map(windowsPath).join('\r\n'));
 dt.setData('application/x-ferhugar-track-ids',JSON.stringify(ids));
 return true;
}
function onDrag(ev,trackId){
 lastClick=null;
 if(trackId&&!selectedTracks.has(trackId)){selectedTracks.clear();selectedTracks.add(trackId);anchorTrack=trackId;renderSelection()}
 const ids=selectionIds();if(!ev.dataTransfer||!ids.length){ev.preventDefault();return}
 if(!dragPaths(ids,ev.dataTransfer)){ev.preventDefault();ui.status('Pulsa Arrastre DJ (Windows) para configurar la ruta del MP3 original.');return}
 ui.status('Rekordbox necesita arrastre nativo de Windows. Pulsa Arrastre DJ (Windows) para preparar los archivos originales.');
}
e('rows').addEventListener('dragstart',ev=>{const tr=rowFrom(ev);if(!tr||ev.target.closest('button')){ev.preventDefault();return}onDrag(ev,tr.dataset.trackId)});
e('dragSelected').addEventListener('dragstart',ev=>onDrag(ev));
e('dragSelected').onclick=()=>{const ids=selectionIds(),paths=ids.map(resolveTrack);if(!paths.length)return;if(paths.some(p=>!p)){openExport('selection');return}openNative(paths)};
e('exportSelection').onclick=()=>openExport('selection');
const playlistPanel=document.querySelector('.playlist-panel');
playlistPanel.addEventListener('dragover',ev=>{if(ev.dataTransfer?.types.includes('application/x-ferhugar-track-ids')){ev.preventDefault();ev.dataTransfer.dropEffect='copy'}});
playlistPanel.addEventListener('drop',ev=>{const raw=ev.dataTransfer?.getData('application/x-ferhugar-track-ids');if(!raw)return;ev.preventDefault();try{const ids=JSON.parse(raw).filter(id=>tracks.has(id));const l=selected()||createList();if(!l)return;for(const id of ids)if(!l.ids.includes(id))l.ids.push(id);persist();playlist();ui.status('Selección añadida a '+l.name+'.')}catch{}});
function savePaths(){
 for(const item of exportItems)if(item.manual&&rb.valid(item.path)&&/\.mp3$/i.test(item.path))manualPaths[item.record.id]=item.path;
 try{localStorage.setItem(rootKey,JSON.stringify(roots));localStorage.setItem(manualKey,JSON.stringify(manualPaths))}catch{}
}
async function copyPaths(paths){
 try{await navigator.clipboard.writeText(paths.map(windowsPath).join('\r\n'));ui.status(paths.length+' rutas copiadas. Pégalas en el puente de arrastre Windows.');return true}
 catch{ui.status('No se pudo copiar. Puedes descargar la lista M3U8 en su lugar.',true);return false}
}
e('copySelection').onclick=()=>{const ids=selectionIds(),paths=ids.map(resolveTrack);if(!paths.length)return;if(paths.some(p=>!p)){openExport('selection');return}copyPaths(paths)};
e('rbSavePaths').onclick=()=>{updateExport();if(e('rbSavePaths').disabled)return;savePaths();dialog.close();ui.status('Rutas guardadas. Arrastra las pistas o copia sus rutas.')};
let nativePaths=[];
function openNative(paths){nativePaths=paths;e('nativePaths').value=paths.map(windowsPath).join('\r\n');e('nativeStatus').textContent='Preparando las rutas…';e('nativeDragDialog').showModal();copyForBridge()}
async function copyForBridge(){const done=await copyPaths(nativePaths);e('nativeStatus').textContent=done?nativePaths.length+' rutas copiadas. Abre el puente y pulsa Pegar rutas.':'No se pudo copiar automáticamente. Selecciona las rutas de abajo y pulsa Ctrl+C.'}
e('nativeCopy').onclick=copyForBridge;e('nativeClose').onclick=()=>e('nativeDragDialog').close();
e('rbCopyPaths').onclick=()=>{updateExport();if(e('rbCopyPaths').disabled)return;savePaths();const paths=exportItems.map(x=>x.path);dialog.close();openNative(paths)};

window.FHLibraryDesk={render,pick,remember,play:playTrack,extractCover,holdRefresh,add,exportLists:()=>JSON.parse(JSON.stringify(lists)),mergeLists};
loadLists();playlist();renderSelection();updateButtons();ui.refresh();
})();

