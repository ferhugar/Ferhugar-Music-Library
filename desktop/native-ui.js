'use strict';
window.addEventListener('DOMContentLoaded',()=>{
 if(!window.FHNative)return;
 document.querySelectorAll('#installApp,#updateLibrary,[data-command="installApp"],[data-command="updateLibrary"]').forEach(x=>x.hidden=true);
 document.querySelectorAll('a[href^="Ferhugar-Arrastre-Windows.cmd"]').forEach(x=>x.hidden=true);
 const sync=document.querySelector('#sync span');if(sync)sync.textContent='Catálogo local de escritorio';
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
 const settings=document.querySelector('[data-screen="settings"]');if(settings){const p=document.createElement('p');p.className='note';p.textContent='Edición Windows: tu catálogo de escritorio es independiente del navegador. Usa Copias y exportación para trasladar datos y listas entre ambos.';settings.append(p)}
});
