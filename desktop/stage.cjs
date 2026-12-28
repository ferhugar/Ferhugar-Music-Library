'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.join(__dirname,'ui');
const desktopVersion=require('./package.json').version;
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
const files=['index.html','mp3-cover.js','music-library-db.js','music-library-ui.js','library-layout.js','rekordbox-export.js','library-desk.js','library-columns.js','playlist-import.js','pwa.js','manifest.json','brand-library.webp','fh-icon-192.png','fh-icon-512.png','icon-192.png','icon-512.png'];
for(const name of files)fs.copyFileSync(path.join(root,name),path.join(out,name));
const patch=(file,changes)=>{const target=path.join(out,file);let s=fs.readFileSync(target,'utf8');for(const [a,b] of changes){assert(s.includes(a),'No se encontró el punto de integración: '+a.slice(0,100));s=s.replace(a,b)}fs.writeFileSync(target,s)};
patch('index.html',[
 ['</body>','<script src="native-ui.js"></script></body>'],
 ['Comprueba los nombres y las rutas de las pistas seleccionadas. No se borrarán los archivos MP3 de tu ordenador.','Comprueba nombres y rutas. Se quitarán del catálogo compartido de Studio y Music Library, sin borrar los archivos MP3.'],
 ['Tu catálogo se comparte con Ferhugar Music en el mismo navegador y perfil. Para otro dispositivo, utiliza una copia JSON.','Studio Premium y Music Library comparten el catálogo SQLite local de Windows. Para el navegador, utiliza una copia JSON.']
]);
const index=path.join(out,'index.html');
fs.writeFileSync(index,fs.readFileSync(index,'utf8').replace(/Premium Edition · \d+(?:\.\d+)+/g,'Desktop Edition · '+desktopVersion).replace(/Versión \d+(?:\.\d+)+ · Premium Edition/g,'Versión '+desktopVersion+' · Desktop Edition'));
patch('music-library-db.js',[
 ["path=clean(f.webkitRelativePath||f.name)","path=clean(window.FHNative?.pathForFile(f)||f.webkitRelativePath||f.name)"],
 ["async function favorite(id)","async function associatePath(id,p){if(!p)return;return change(id,r=>r?{...r,paths:[...new Set([p,...(r.paths||[])])].slice(0,40),updatedAt:Date.now()}:null)}\nasync function favorite(id)"],
 ["values,coverData,recoverCover,keyCode","values,associatePath,coverData,recoverCover,keyCode"]
]);
patch('music-library-ui.js',[
 ["textContent='Sincronización local activa'","textContent='Catálogo compartido con Studio'"],
 ["Tu catálogo se actualizará automáticamente en este navegador.","Los análisis de Studio Premium aparecerán aquí automáticamente."],
 ["¿Quitar esta pista del catálogo? El archivo MP3 no se borrará.","¿Quitar esta pista del catálogo compartido de Studio y Music Library? El MP3 no se borrará."],
 ["if('serviceWorker'in navigator&&location.protocol!=='file:')","if(!window.FHNative&&'serviceWorker'in navigator&&location.protocol!=='file:')"]
]);
patch('library-desk.js',[
 ["async function remember(id,file,handle){files.set(id,file);if(!handle)return;","async function remember(id,file,handle){files.set(id,file);const p=window.FHNative.pathForFile(file);if(p)await db.associatePath(id,p);if(!handle)return;"],
 ["async function pick(folder){if(picking)return;","async function pick(folder){e(folder?'folder':'files').click();return;if(picking)return;"],
 ["try{let f=files.get(id);if(!f){const h=await getHandle(id);","try{let f=files.get(id);if(!f&&resolveTrack(id)){try{const data=await window.FHNative.readTrack(windowsPath(resolveTrack(id)),id);f=new File([data],tracks.get(id).name,{type:'audio/mpeg'});files.set(id,f)}catch{}}if(!f){const h=await getHandle(id);"],
 ["e('linkAudio').onclick=async()=>{if(!current)return;","e('linkAudio').onclick=async()=>{e('audioFile').click();return;if(!current)return;"],
 ["if(!dragPaths(ids,ev.dataTransfer))","if(window.FHNative){ev.preventDefault();const paths=ids.map(resolveTrack);if(paths.some(p=>!p)){ui.status('Configura primero la ruta real de los MP3. Pulsa Arrastrar a Rekordbox para abrir las rutas.');return}window.FHNative.startDrag(paths.map(windowsPath));return}\n if(!dragPaths(ids,ev.dataTransfer))"],
 ["e('dragSelected').onclick=()=>{const ids=selectionIds(),paths=ids.map(resolveTrack);if(!paths.length)return;if(paths.some(p=>!p)){openExport('selection');return}openNative(paths)};","e('dragSelected').onclick=()=>{if(selectionIds().length)openExport('selection')};"]
]);
fs.copyFileSync(path.join(__dirname,'native-ui.js'),path.join(out,'native-ui.js'));
console.log('Native library UI staged successfully.');
