'use strict';
window.addEventListener('DOMContentLoaded',()=>{
 if(!window.FHNative)return;
 document.querySelectorAll('#installApp,#updateLibrary,[data-command="installApp"],[data-command="updateLibrary"]').forEach(x=>x.hidden=true);
 document.querySelectorAll('a[href^="Ferhugar-Arrastre-Windows.cmd"]').forEach(x=>x.hidden=true);
 const sync=document.querySelector('#sync span');if(sync)sync.textContent='Catálogo local de escritorio';
 const drag=document.getElementById('dragSelected');drag.textContent='↗ Arrastrar a Rekordbox';drag.title='Mantén pulsado y arrastra el MP3 original a Rekordbox. Clic para configurar su ruta.';
 window.FHNative.onStatus(text=>window.FHLibraryUI?.status(text,true));
 const settings=document.querySelector('[data-screen="settings"]');if(settings){const p=document.createElement('p');p.className='note';p.textContent='Edición Windows: tu catálogo de escritorio es independiente del navegador. Usa Copias y exportación para trasladar datos y listas entre ambos.';settings.append(p)}
});
