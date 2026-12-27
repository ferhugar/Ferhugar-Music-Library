'use strict';
// Manual, in-app updater for the installed Windows x64 edition. Only this public
// repository is consulted; the renderer never supplies URLs, paths or commands.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const {Readable,Transform}=require('node:stream');
const {pipeline}=require('node:stream/promises');
const ROOT='https://github.com/ferhugar/Ferhugar-Music-Library';
const API='https://api.github.com/repos/ferhugar/Ferhugar-Music-Library/releases/latest';
const hosts=new Set(['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com','github-releases.githubusercontent.com']);
const versionPattern=/^\d{1,5}\.\d{1,5}\.\d{1,5}$/;
function compare(a,b){
 if(!versionPattern.test(a)||!versionPattern.test(b))throw Error('Número de versión no válido.');
 const x=a.split('.').map(Number),y=b.split('.').map(Number);
 for(let i=0;i<3;i++){if(x[i]!==y[i])return x[i]-y[i]}return 0;
}
function candidateFromRelease(release,current){
 if(release?.draft||release?.prerelease||typeof release?.tag_name!=='string')throw Error('No hay una versión estable publicada.');
 const m=/^desktop-v(\d{1,5}\.\d{1,5}\.\d{1,5})$/.exec(release.tag_name);
 if(!m)throw Error('La versión publicada no corresponde a la edición de Windows.');
 const version=m[1];
 if(compare(version,current)<=0)return {current,version,available:false};
 const name='Ferhugar-Music-Library-Setup-'+version+'.exe';
 const url=ROOT+'/releases/download/'+release.tag_name+'/'+name;
 const asset=Array.isArray(release.assets)?release.assets.find(a=>a.name===name):null;
 if(!asset||asset.state!=='uploaded'||asset.browser_download_url!==url||!Number.isSafeInteger(asset.size)||asset.size<1||asset.size>1024*1024*1024||!/^sha256:[a-f0-9]{64}$/i.test(asset.digest||''))throw Error('El instalador aún no está publicado con una huella válida. Inténtalo más tarde.');
 return {current,version,available:true,url,name,size:asset.size,digest:asset.digest.toLowerCase().slice(7)};
}
function safeAssetUrl(value){
 const u=new URL(value);
 if(u.protocol!=='https:'||!hosts.has(u.hostname)||u.username||u.password||u.port)throw Error('La descarga no procede de un servidor autorizado de GitHub.');
 return u.href;
}
async function assetResponse(url,fetcher,signal){
 let next=safeAssetUrl(url);
 for(let i=0;i<6;i++){
  const result=await fetcher(next,{redirect:'manual',signal,headers:{'User-Agent':'Ferhugar-Music-Library-Updater'}});
  if([301,302,303,307,308].includes(result.status)){
   const loc=result.headers.get('location');
   if(result.body)await result.body.cancel().catch(()=>{});
   if(!loc)throw Error('GitHub no proporcionó un enlace de descarga.');
   next=safeAssetUrl(new URL(loc,next));continue;
  }
  if(!result.ok||!result.body)throw Error('No se pudo descargar la actualización (HTTP '+result.status+').');
  return result;
 }
 throw Error('Demasiadas redirecciones en la descarga.');
}
async function download(candidate,dir,notify,fetcher=fetch){
 const resp=await assetResponse(candidate.url,fetcher,AbortSignal.timeout(10*60*1000));
 const file=path.join(dir,candidate.name);let done=0,last=0;
 const hash=crypto.createHash('sha256');
 const meter=new Transform({transform(chunk,_,cb){
  done+=chunk.length;
  if(done>candidate.size)return cb(Error('El tamaño descargado no coincide con el publicado.'));
  hash.update(chunk);
  const pct=Math.min(100,Math.floor(done/candidate.size*100));
  if(pct!==last){last=pct;notify({phase:'download',percent:pct})}
  cb(null,chunk);
 }});
 await pipeline(Readable.fromWeb(resp.body),meter,fs.createWriteStream(file,{flags:'wx',mode:0o600}));
 if(done!==candidate.size||hash.digest('hex')!==candidate.digest)throw Error('La comprobación SHA-256 falló. No se instalará el archivo.');
 // Verify the actual stored file as well, before it can ever be run.
 const storedHash=crypto.createHash('sha256');
 for await(const chunk of fs.createReadStream(file))storedHash.update(chunk);
 if(storedHash.digest('hex')!==candidate.digest)throw Error('El archivo guardado no coincide con la actualización oficial.');
 return file;
}
function runInstaller(file){
 return new Promise((resolve,reject)=>{
  // These are electron-builder's standard NSIS update flags. No shell is used.
  const child=spawn(file,['--updated','/S','--force-run'],{detached:true,stdio:'ignore',windowsHide:false});
  child.once('error',reject);child.once('spawn',()=>{child.unref();resolve()});
 });
}
function createUpdater({app,profile,notify,fetcher=fetch,launchInstaller=runInstaller,canInstall=()=>process.platform==='win32'&&app.isPackaged&&!process.env.PORTABLE_EXECUTABLE_FILE&&fs.existsSync(path.join(path.dirname(process.execPath),'Uninstall Ferhugar Music Library.exe'))}){
 let candidate=null,busy=false;
 const updateRoot=path.join(profile,'updates');
 // Remove only our own old temporary update folders, never the catalogue.
 try{for(const entry of fs.readdirSync(updateRoot,{withFileTypes:true})){
  if(!entry.isDirectory()||!/^update-[A-Za-z0-9]{6}$/.test(entry.name))continue;
  const dir=path.join(updateRoot,entry.name);if(Date.now()-fs.statSync(dir).mtimeMs>7*86400000)fs.rmSync(dir,{recursive:true,force:true});
 }}catch{}
 async function check(){
  if(busy)throw Error('La actualización se está descargando.');
  candidate=null;
  const response=await fetcher(API,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{'Accept':'application/vnd.github+json','User-Agent':'Ferhugar-Music-Library-Updater','X-GitHub-Api-Version':'2022-11-28'}});
  if(!response.ok)throw Error('No se pudo comprobar la versión (HTTP '+response.status+').');
  const release=await response.json();
  candidate=candidateFromRelease(release,app.getVersion());
  return {current:candidate.current,version:candidate.version,available:candidate.available,automatic:canInstall(),size:candidate.size||0};
 }
 async function install(){
  if(busy)throw Error('Ya se está descargando una actualización.');
  if(!candidate?.available||compare(candidate.version,app.getVersion())<=0)throw Error('Busca primero una nueva versión.');
  if(!canInstall())throw Error('La actualización automática requiere la edición instalada de Windows, no la portátil.');
  busy=true;let dir;
  try{
   fs.mkdirSync(updateRoot,{recursive:true});
   dir=fs.mkdtempSync(path.join(updateRoot,'update-'));
   notify({phase:'download',percent:0});
   const file=await download(candidate,dir,notify,fetcher);
   notify({phase:'install',percent:100});
   await launchInstaller(file);
   // The NSIS updater replaces the existing app and restarts it. Its profile stays intact.
   candidate=null;
   setTimeout(()=>app.quit(),150);
   return {ok:true};
  }catch(err){
   if(dir)try{fs.rmSync(dir,{recursive:true,force:true})}catch{}
   throw err;
  }finally{busy=false}
 }
 return {check,install,releasePage:ROOT+'/releases/latest'};
}
module.exports={createUpdater,candidateFromRelease,compare,safeAssetUrl,download};
