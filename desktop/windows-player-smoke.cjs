'use strict';
// Executed only by CI via Electron, not shipped in the application. Isolated
// profile and a generated silent MP3; exercises real DOM, IPC and HTML audio.
const {app,BrowserWindow}=require('electron');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),zlib=require('node:zlib');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fh-real-player-'));app.setPath('appData',dir);process.env.LOCALAPPDATA=dir;app.commandLine.appendSwitch('disable-gpu');app.commandLine.appendSwitch('mute-audio');
const {openCatalog}=require('./catalog.cjs');
const silent=zlib.gunzipSync(Buffer.from('H4sIAAAAAAACA+3WsQnCQBQG4AMXkTR2EnECC8FCscoqbuM2t4O3RwY4YyE2p5JDVPR7RYrAn8cXXvHnfhpDCJPN8Ajb1W69nC/atrtN4V3umzi7ZrrClL6Th0X7B6F7mcPIRZfMcXSmibEGlCpAqQKUKkAnICAgICCgfwe97if8HMiZAgEBAQEBAel/+p8zBQICAgICAlKX9D9nCgQEBAQEBKT/6X/OFAgICAgICEj/0/+AgICAgICAgPQ//Q/oy0Clebroo5k3gc7+MgyNED8AAA==','base64'));
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGO4skCDJMQwqmFUw/DVAAC0CZwQR94/OgAAAABJRU5ErkJggg==','base64'),data='data:image/png;base64,'+png.toString('base64');
const frame=(name,payload)=>{const h=Buffer.alloc(10);h.write(name);h.writeUInt32BE(payload.length,4);return Buffer.concat([h,payload])};
function fixture(name,embedded){const text=frame('TIT2',Buffer.concat([Buffer.from([3]),Buffer.from(name)])),pic=frame('APIC',Buffer.concat([Buffer.from([0]),Buffer.from('image/png\0'),Buffer.from([3,0]),png])),tag=Buffer.concat(embedded?[text,pic]:[text]),n=tag.length,header=Buffer.from([73,68,51,3,0,0,n>>21&127,n>>14&127,n>>7&127,n&127]);return Buffer.concat([header,tag,silent])}
const cat=openCatalog(path.join(dir,'FerhugarMusicSuite','catalog.sqlite'));
function seed(title,embedded,saved=false){const bytes=fixture(title,embedded),file=path.join(dir,title+'.mp3'),id=crypto.createHash('sha256').update(bytes).digest('hex');fs.writeFileSync(file,bytes);assert(cat.cas(id,0,{id,name:path.basename(file),size:bytes.length,paths:[path.join(dir,'missing',title+'.mp3'),file],tags:{title,artist:'Prueba local',album:'Pruebas'},createdAt:Date.now(),updatedAt:Date.now(),...(saved?{libraryMeta:{cover:data,coverAt:1}}:{})}));return id}
const first=seed('Prueba A',false,true),second=seed('Prueba B',true),missing=seed('Prueba C',false);fs.unlinkSync(path.join(dir,'Prueba C.mp3'));cat.close();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function cell(id){return `tr[data-track-id="${id}"] td[data-col="title"]`}
async function test(win){const wc=win.webContents,logs=[];wc.on('console-message',(_event,details)=>{if(details?.message)logs.push(details.message);if(logs.length>35)logs.shift()});
 const evalJS=js=>wc.executeJavaScript(js),state=()=>evalJS(`JSON.stringify({title:document.querySelector('#playerTitle')?.textContent,subtitle:document.querySelector('#playerSubtitle')?.textContent,cover:document.querySelector('#playerCoverImage')?.naturalWidth,selected:document.querySelector('#selectionSummary')?.textContent,src:document.querySelector('#libraryAudio')?.currentSrc,paused:document.querySelector('#libraryAudio')?.paused,time:document.querySelector('#libraryAudio')?.currentTime,error:document.querySelector('#libraryAudio')?.error?.message,status:document.querySelector('#status')?.textContent})`);
 async function until(js,label,timeout=12000){const start=Date.now();while(Date.now()-start<timeout){if(await evalJS(js))return;await sleep(100)}throw Error(label+' '+await state()+' logs '+JSON.stringify(logs))}
 async function click(sel,count=1){const loc=await evalJS(`(()=>{const n=document.querySelector(${JSON.stringify(sel)});if(!n)return null;n.scrollIntoView({block:'nearest',inline:'nearest'});const r=n.getBoundingClientRect();const x=Math.round(r.left+Math.min(r.width/2,36)),y=Math.round(r.top+r.height/2);return {x,y,hit:n.contains(document.elementFromPoint(x,y)),rect:[r.width,r.height]}})()`);assert(loc?.hit,'Cannot click '+sel+' '+JSON.stringify(loc));win.focus();wc.focus();wc.sendInputEvent({type:'mouseMove',x:loc.x,y:loc.y});wc.sendInputEvent({type:'mouseDown',x:loc.x,y:loc.y,button:'left',clickCount:count});wc.sendInputEvent({type:'mouseUp',x:loc.x,y:loc.y,button:'left',clickCount:count});await sleep(50)}
 try{
  await until(`!!window.FHLibraryDesk && document.querySelectorAll('#rows tr').length===3`,'Catalogue failed to initialise');
  await click(cell(first));await until(`document.querySelector('#playerTitle').textContent==='Prueba A' && !document.querySelector('#playerCoverImage').hidden && document.querySelector('#playerCoverImage').naturalWidth>0 && document.querySelector('#libraryAudio').paused`,'Single-click saved cover');
  await click(cell(second));await until(`document.querySelector('#playerTitle').textContent==='Prueba B' && !document.querySelector('#playerCoverImage').hidden && document.querySelector('#playerCoverImage').naturalWidth>0 && document.querySelector('#libraryAudio').paused`,'Single-click embedded cover recovery');
  await sleep(700);await click(cell(second),1);await click(cell(second),2);
  await until(`document.querySelector('#playerTitle').textContent==='Prueba B' && !document.querySelector('#libraryAudio').paused && document.querySelector('#libraryAudio').currentTime>0.1`,'Real double-click playback');
  await click(`tr[data-track-id="${first}"] button[aria-label^="Reproducir"]`);await until(`document.querySelector('#playerTitle').textContent==='Prueba A' && !document.querySelector('#libraryAudio').paused && document.querySelector('#libraryAudio').currentTime>0.1`,'Real row play button');
  await click(cell(missing));await click(cell(missing),2);await until(`document.querySelector('#playerTitle').textContent==='Prueba C' && !document.querySelector('#linkAudio').hidden && document.querySelector('#playerSubtitle').textContent.includes('No se pudo abrir')`,'Missing file feedback');
  console.log('PASS: real Electron mouse selection, saved/embedded cover, double-click MP3 playback, row play button and missing file feedback');
 }catch(err){console.error(err);try{const shot=await wc.capturePage();fs.writeFileSync(path.join(__dirname,'player-smoke-failure.png'),shot.toPNG())}catch{};throw err}
}
let started=false;const watchdog=setTimeout(()=>{console.error('Timed out launching real Windows player');app.exit(1)},60000);
app.on('browser-window-created',(_event,win)=>{win.webContents.once('did-finish-load',()=>{if(started)return;started=true;test(win).then(()=>{clearTimeout(watchdog);app.exit(0)},()=>{clearTimeout(watchdog);app.exit(1)})})});
require('./main.cjs');
