'use strict';
const {app,BrowserWindow,protocol,ipcMain,nativeImage,shell,session,dialog}=require('electron');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createUpdater}=require('./updater.cjs');
const {attachCatalog}=require('./catalog.cjs');
const {readVerifiedCover}=require('./cover-file.cjs');
const {mediaSources}=require('./audio-source.cjs');
const coverParser=require('./ui/mp3-cover.js');
const origin='fh-library://desktop';
const media=mediaSources(origin);
const uiRoot=path.join(__dirname,'ui');
// Keep catalogue data outside the installation directory, including across portable updates.
app.setName('Ferhugar Music Library');
if(process.platform==='win32')app.setAppUserModelId('es.ferhugar.musiclibrary.desktop');
const profile=path.join(app.getPath('appData'),'FerhugarMusicLibraryDesktop','profile');
fs.mkdirSync(profile,{recursive:true});app.setPath('userData',profile);
const assets=new Set(['index.html','music-library-db.js','music-library-ui.js','library-layout.js','rekordbox-export.js','library-desk.js','library-columns.js','playlist-import.js','pwa.js','manifest.json','brand-library.webp','fh-icon-192.png','fh-icon-512.png','icon-192.png','icon-512.png','native-ui.js','mp3-cover.js']);
protocol.registerSchemesAsPrivileged([{scheme:'fh-library',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
let win;
function localSender(event){try{const u=new URL(event.senderFrame.url);return event.sender===win?.webContents&&u.protocol==='fh-library:'&&u.hostname==='desktop'}catch{return false}}
function safeMp3(value){
 if(typeof value!=='string'||value.length>32767||/[\0\r\n]/.test(value))throw Error('Ruta inválida.');
 const p=path.win32.normalize(value);
 if(!path.win32.isAbsolute(p)||p.startsWith('\\\\?\\')||p.startsWith('\\\\.\\')||!/^([a-z]:\\|\\\\[^\\]+\\[^\\]+\\)/i.test(p)||!p.toLowerCase().endsWith('.mp3'))throw Error('La ruta no es un MP3 absoluto de Windows.');
 let info;try{info=fs.statSync(p)}catch(err){throw Error(err.code==='EACCES'||err.code==='EPERM'?'Windows no permite leer el MP3.':'No se encuentra el MP3 en la ruta registrada: '+p)}if(!info.isFile())throw Error('El MP3 no está disponible.');
 return {p,size:info.size};
}
function allowedExternal(value){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='ferhugar.github.io'}catch{return false}}
function dragReply(text){if(win&&!win.isDestroyed())win.webContents.send('fh:native-status',text)}
// The renderer can only launch a program explicitly selected in a native Windows dialog.
const musicLinkFile=path.join(profile,'music-companion.json');
function musicLink(){
 try{const saved=JSON.parse(fs.readFileSync(musicLinkFile,'utf8'));return typeof saved.path==='string'?saved.path:''}catch{return ''}
}
function validMusicPath(value){
 if(typeof value!=='string'||value.length>32767||/[\0\r\n]/.test(value)||!path.win32.isAbsolute(value)||!['.exe','.lnk'].includes(path.win32.extname(value).toLowerCase()))return false;
 try{return path.win32.normalize(value).toLowerCase()!==path.win32.normalize(process.execPath).toLowerCase()&&fs.statSync(value).isFile()}catch{return false}
}
function linkedMusicStatus(){
 const selected=musicLink();
 return {linked:!!selected,available:validMusicPath(selected),name:selected?path.win32.basename(selected):''};
}
let musicBusy=false;
async function chooseMusic(){
 const result=await dialog.showOpenDialog(win,{title:'Seleccionar Ferhugar Music (no Music Library)',defaultPath:app.getPath('desktop'),properties:['openFile'],filters:[{name:'Aplicación o acceso directo de Windows',extensions:['exe','lnk']}]});
 if(result.canceled)return {ok:false,canceled:true,...linkedMusicStatus()};
 const selected=result.filePaths[0];
 if(!validMusicPath(selected))return {ok:false,error:'Selecciona el ejecutable o acceso directo de Ferhugar Music, no el de Music Library.',...linkedMusicStatus()};
 // Windows shortcuts can be selected explicitly; no command or arguments come from the web UI.
 if(/music[ _-]*library/i.test(path.win32.basename(selected)))return {ok:false,error:'Has elegido Music Library. Selecciona la otra aplicación, Ferhugar Music.',...linkedMusicStatus()};
 const tmp=musicLinkFile+'.tmp';
 fs.writeFileSync(tmp,JSON.stringify({path:selected}),{encoding:'utf8',mode:0o600});fs.renameSync(tmp,musicLinkFile);
 return {ok:true,...linkedMusicStatus()};
}
async function musicAction(ev,action){
 if(!localSender(ev))throw Error('Solicitud no válida.');
 if(action==='status')return linkedMusicStatus();
 if(musicBusy)return {ok:false,busy:true,...linkedMusicStatus()};
 musicBusy=true;
 try{
  if(action==='unlink'){fs.rmSync(musicLinkFile,{force:true});return {ok:true,...linkedMusicStatus()}}
  if(action==='choose')return await chooseMusic();
  if(action==='open'){
   if(!linkedMusicStatus().available){const result=await chooseMusic();if(!result.ok)return result}
   const error=await shell.openPath(musicLink());
   return {ok:!error,error:error||undefined,...linkedMusicStatus()};
  }
  throw Error('Acción no válida.');
 }catch(err){return {ok:false,error:err.message,...linkedMusicStatus()}}finally{musicBusy=false}
}
function registerHandlers(){
 const updater=createUpdater({app,profile,notify:state=>{if(win&&!win.isDestroyed())win.webContents.send('fh:update-progress',state)}});
 const updateAction=method=>async ev=>{
  if(!localSender(ev))throw Error('Solicitud no válida.');
  try{return await updater[method]()}catch(err){return {error:err.message}}
 };
 ipcMain.handle('fh:update-check',updateAction('check'));
 ipcMain.handle('fh:update-install',updateAction('install'));
 ipcMain.handle('fh:update-release-page',async ev=>{
  if(!localSender(ev))throw Error('Solicitud no válida.');
  await shell.openExternal(updater.releasePage);
 });
 ipcMain.handle('fh:music-status',ev=>musicAction(ev,'status'));
 ipcMain.handle('fh:music-choose',ev=>musicAction(ev,'choose'));
 ipcMain.handle('fh:music-open',ev=>musicAction(ev,'open'));
 ipcMain.handle('fh:music-unlink',ev=>musicAction(ev,'unlink'));
 ipcMain.on('fh:native-drag',(ev,paths)=>{
  if(!localSender(ev))return;
  try{
   if(!Array.isArray(paths)||!paths.length||paths.length>3000)throw Error('Selecciona de 1 a 3000 MP3.');
   const files=[...new Set(paths.map(p=>safeMp3(p).p))];
   const icon=nativeImage.createFromPath(path.join(uiRoot,'fh-icon-192.png')).resize({width:48,height:48});
   ev.sender.startDrag({file:files[0],files,icon});
  }catch(err){dragReply('No se pudo iniciar el arrastre: '+err.message)}
 });
 ipcMain.handle('fh:native-cover',async(ev,location,id)=>{
  if(!localSender(ev)||ev.senderFrame!==ev.sender.mainFrame)throw Error('Solicitud no válida.');
  const {p}=safeMp3(location);return readVerifiedCover(p,id,coverParser);
 });
 ipcMain.handle('fh:native-open-audio',async(ev,location,id)=>{
  if(!localSender(ev)||ev.senderFrame!==ev.sender.mainFrame)throw Error('Solicitud no válida.');
  const {p}=safeMp3(location);return media.open(p,id);
 });
 ipcMain.handle('fh:native-release-audio',(ev,url)=>{if(localSender(ev)&&ev.senderFrame===ev.sender.mainFrame)media.release(url)});
 ipcMain.handle('fh:native-read',async(ev,location,id)=>{
  if(!localSender(ev)||typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))throw Error('Solicitud no válida.');
  const {p,size}=safeMp3(location);if(size>512*1024*1024)throw Error('Archivo demasiado grande.');
  const data=await fs.promises.readFile(p);if(crypto.createHash('sha256').update(data).digest('hex')!==id)throw Error('El MP3 cambió o no corresponde a esta ficha; vuelve a importarlo.');
  return Uint8Array.from(data);
 });
}
function makeWindow(){
 win=new BrowserWindow({title:'Ferhugar Music Library · Escritorio',width:1440,height:940,minWidth:750,minHeight:520,backgroundColor:'#14161a',icon:path.join(uiRoot,'fh-icon-512.png'),autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,allowRunningInsecureContent:false}});
 win.webContents.setWindowOpenHandler(({url})=>{if(allowedExternal(url))void shell.openExternal(url);return {action:'deny'}});
 win.webContents.on('will-navigate',(e,url)=>{if(!url.startsWith(origin+'/')){e.preventDefault();if(allowedExternal(url))void shell.openExternal(url)}});
 win.webContents.on('will-attach-webview',e=>e.preventDefault());
 win.maximize();win.loadURL(origin+'/index.html');
}
const single=app.requestSingleInstanceLock();
if(!single){app.quit()}else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
 app.whenReady().then(()=>{
  protocol.handle('fh-library',async req=>{
   const u=new URL(req.url),asset=u.pathname.slice(1)||'index.html';
   if(u.hostname==='desktop'&&/^audio\/[a-f0-9]{48}$/.test(asset))return media.response(req,asset.slice(6));
   if(u.hostname!=='desktop'||!assets.has(asset)||req.method!=='GET')return new Response('Not found',{status:404});
   const ext=path.extname(asset);const type={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.webp':'image/webp'}[ext]||'application/octet-stream';
   try{const data=await fs.promises.readFile(path.join(uiRoot,asset));return new Response(data,{headers:{'Content-Type':type,'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'"} });}catch{return new Response('Not found',{status:404})}
  });
  session.defaultSession.setPermissionRequestHandler((wc,permission,callback)=>callback(false));
  session.defaultSession.setPermissionCheckHandler(()=>false);
  attachCatalog(ipcMain,app,localSender);registerHandlers();makeWindow();
 });
 app.on('window-all-closed',()=>app.quit());
}
