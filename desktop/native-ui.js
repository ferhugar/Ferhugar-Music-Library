'use strict';
window.addEventListener('DOMContentLoaded',()=>{
 if(!window.FHNative)return;
 document.querySelectorAll('#installApp,[data-command="installApp"]').forEach(x=>x.hidden=true);
 document.querySelectorAll('a[href^="Ferhugar-Arrastre-Windows.cmd"]').forEach(x=>x.hidden=true);
 // Override the web-only reload action with the desktop updater.
 const updateButton=document.getElementById('updateLibrary');
 const updateDialog=document.getElementById('desktopUpdateDialog');
 const updateState=document.getElementById('desktopUpdateState');
 const updateVersion=document.getElementById('desktopUpdateVersion');
 const updateProgress=document.getElementById('desktopUpdateProgress');
 const installUpdate=document.getElementById('desktopInstallUpdate');
 const closeUpdate=document.getElementById('desktopCloseUpdate');
 const releasePage=document.getElementById('desktopReleasePage');
 const retryUpdate=document.getElementById('desktopRetryUpdate');
 let updating=false,checking=false;
 function showUpdateState(text,error=false){updateState.textContent=text;updateState.classList.toggle('error',error)}
 async function checkUpdate(){
  if(checking||updating)return;
  if(!updateDialog.open)updateDialog.showModal();
  checking=true;installUpdate.hidden=true;retryUpdate.hidden=true;releasePage.hidden=true;updateProgress.hidden=true;updateVersion.textContent='';showUpdateState('Buscando una nueva versión…');
  try{
   const info=await window.FHNative.checkUpdate();
   if(info.error)throw Error(info.error);
   updateVersion.textContent='Versión instalada: '+info.current+(info.available?'  →  Nueva versión: '+info.version:'');
   if(info.available){
    if(info.automatic){showUpdateState('Nueva versión disponible ('+Math.round(info.size/1048576)+' MB). Se descargará, comprobará e instalará al confirmar. Guarda antes una copia JSON si lo deseas. El catálogo no se modifica.');installUpdate.hidden=false}
    else{showUpdateState('Hay una nueva versión. La edición portátil o sin instalador requiere instalar la edición de Windows una vez.');releasePage.hidden=false}
   }else showUpdateState('Tu aplicación está actualizada.');
  }catch(err){showUpdateState(err.message+' Puedes abrir la página de versiones o volver a intentar.',true);retryUpdate.hidden=false;releasePage.hidden=false}
  finally{checking=false}
 }
 updateButton.hidden=false;updateButton.textContent='↻ Buscar actualizaciones';updateButton.title='Buscar actualizaciones de Windows';updateButton.onclick=()=>void checkUpdate();
 document.querySelectorAll('[data-command="updateLibrary"]').forEach(button=>{button.hidden=false;button.textContent='↻ Buscar actualizaciones'});
 retryUpdate.onclick=()=>void checkUpdate();
 releasePage.onclick=()=>void window.FHNative.openUpdatePage().catch(err=>showUpdateState(err.message,true));
 closeUpdate.onclick=()=>{if(!updating)updateDialog.close()};
 updateDialog.addEventListener('cancel',ev=>{if(updating)ev.preventDefault()});
 installUpdate.onclick=async()=>{
  if(updating||checking)return;
  if(!document.getElementById('progress').hidden){showUpdateState('Espera a que termine la importación antes de actualizar.',true);return}
  updating=true;installUpdate.disabled=true;closeUpdate.disabled=true;updateProgress.hidden=false;updateProgress.value=0;
  showUpdateState('Descargando la actualización…');
  try{
   const result=await window.FHNative.installUpdate();
   if(!result.ok)throw Error(result.error||'No se pudo instalar.');
   showUpdateState('Instalación iniciada. Windows cerrará y reiniciará la aplicación.');
  }catch(err){showUpdateState(err.message+' No se ha instalado la actualización.',true);updating=false;installUpdate.disabled=false;closeUpdate.disabled=false;releasePage.hidden=false}
 };
 window.FHNative.onUpdateProgress(state=>{
  if(!updating)return;
  updateProgress.value=Math.max(0,Math.min(100,state.percent));
  showUpdateState(state.phase==='install'?'Huella SHA-256 verificada. Instalando y reiniciando…':'Descargando actualización: '+Math.round(state.percent)+'%');
 });
 const sync=document.querySelector('#sync span');if(sync&&sync.textContent==='Conectando catálogo local…')sync.textContent='Conectando catálogo compartido…';
 const drag=document.getElementById('dragSelected');drag.textContent='↗ Arrastrar a Rekordbox';drag.title='Mantén pulsado y arrastra el MP3 original a Rekordbox. Clic para configurar su ruta.';
 window.FHNative.onStatus(text=>window.FHLibraryUI?.status(text,true));
 // All Ferhugar Music links launch the linked local app, never silently open the web edition.
 const launchLinks=[...document.querySelectorAll('[data-launch-music]')];
 const configButtons=[...document.querySelectorAll('[data-configure-music]')];
 const setting=document.querySelector('.native-launch-setting');
 const status=document.getElementById('musicLinkStatus');
 const unlink=document.querySelector('[data-unlink-music]');
 if(setting)setting.hidden=false;
 configButtons.forEach(b=>b.hidden=false);
 let busy=false;
 function renderLink(info){
  if(status)status.textContent=info.available?'Ferhugar Music vinculado: '+info.name:info.linked?'El ejecutable vinculado ya no está disponible. Selecciónalo de nuevo.':'Ferhugar Music: sin vincular. Selecciona su .exe o acceso directo cuando esté instalada.';
  configButtons.forEach(b=>{if(b.closest('.home-companion'))b.textContent=info.available?'Cambiar aplicación':'Vincular aplicación'});
  if(unlink)unlink.disabled=!info.linked;
 }
 async function run(method,message){
  if(busy)return;busy=true;
  try{
   const result=await window.FHNative[method]();
   renderLink(result);
   if(result.error)window.FHLibraryUI?.status('Ferhugar Music: '+result.error,true);
   else if(result.ok)window.FHLibraryUI?.status(message);
  }catch(err){window.FHLibraryUI?.status('Ferhugar Music: '+err.message,true)}finally{busy=false}
 }
 launchLinks.forEach(link=>{
  link.setAttribute('href','#');link.removeAttribute('target');link.title='Abre la aplicación de Windows vinculada';
  link.addEventListener('click',ev=>{ev.preventDefault();void run('openMusic','Ferhugar Music: solicitud de apertura enviada a Windows.')});
 });
 configButtons.forEach(b=>b.addEventListener('click',()=>void run('chooseMusic','Ferhugar Music vinculada correctamente.')));
 if(unlink)unlink.addEventListener('click',()=>void run('unlinkMusic','Ferhugar Music desvinculada.'));
 window.FHNative.musicStatus().then(renderLink).catch(()=>{});
 const settings=document.querySelector('[data-screen="settings"]');if(settings){const p=document.createElement('p');p.className='note';p.textContent='Edición Windows: catálogo local compartido con Studio Premium 7. Las pistas y sus análisis se sincronizan automáticamente; las listas de reproducción se guardan en Music Library.';settings.append(p)}
});
