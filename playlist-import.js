/* Import local playlist files, without reading or downloading referenced audio. */
(function(root){
'use strict';
const clean=x=>String(x??'').trim().replace(/^"(.*)"$/,'$1').replace(/\\/g,'/');
function localPath(value){
 let p=clean(value);if(!p||/[\x00-\x1f]/.test(p))return '';
 if(/^file:/i.test(p)){
  try{const u=new URL(p);if(u.protocol!=='file:'||u.search||u.hash)return '';const path=decodeURIComponent(u.pathname);p=u.hostname&&u.hostname.toLowerCase()!=='localhost'?'//'+u.hostname+path:/^\/[a-z]:\//i.test(path)?path.slice(1):path}catch{return ''}
 }else if(/^[a-z][a-z0-9+.-]*:\/\//i.test(p))return '';
 if(!/\.mp3$/i.test(p))return '';return clean(p);
}
const key=x=>clean(x).replace(/\/+/g,'/').normalize('NFC').toLocaleLowerCase('es');
const nameOf=x=>clean(x).split('/').pop()||'';
function m3u(text,name){
 const entries=[];let ignored=0;for(const line of String(text).replace(/^\uFEFF/,'').split(/\r\n|\n|\r/)){const value=line.trim();if(!value||value.startsWith('#'))continue;const path=localPath(value);if(path)entries.push(path);else ignored++}
 return [{name,entries,ignored}];
}
function xml(text,name,Parser){
 if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('XML con declaración externa no admitido.');
 const doc=new Parser().parseFromString(text,'application/xml');
 if(doc.querySelector('parsererror')||doc.documentElement?.tagName!=='DJ_PLAYLISTS')throw Error('Elige un XML de listas exportado por Rekordbox.');
 const tracks=new Map([...doc.querySelectorAll('COLLECTION > TRACK')].map(t=>[t.getAttribute('TrackID'),t.getAttribute('Location')||'']));
 const lists=[];for(const n of doc.querySelectorAll('PLAYLISTS NODE[Type="1"]')){const entries=[];let ignored=0;for(const t of [...n.children].filter(x=>x.tagName==='TRACK')){const id=t.getAttribute('Key'),p=localPath(n.getAttribute('KeyType')==='1'?id:tracks.get(id));if(p)entries.push(p);else ignored++}lists.push({name:n.getAttribute('Name')||name,entries,ignored})}
 if(!lists.length)throw Error('No contiene listas de reproducción.');return lists;
}
function indexRecords(records,resolve){
 const exact=new Map(),filename=new Map(),paths=new Map();
 const add=(map,k,id)=>{if(!k)return;const set=map.get(k)||new Set();set.add(id);map.set(k,set)};
 for(const r of records){const candidates=[...(r.paths||[]),r.name,resolve?.(r.id)].filter(Boolean).map(localPath).filter(Boolean);for(const p of new Set(candidates)){const k=key(p);add(exact,k,r.id);add(filename,key(nameOf(p)),r.id);add(paths,r.id,k)}}
 return{exact,filename,paths};
}
function match(index,path){
 const k=key(path);if(!k)return null;
 const exact=index.exact.get(k);if(exact?.size===1)return {id:[...exact][0],method:'ruta'};if(exact?.size>1)return null;
 const basename=key(nameOf(path)),names=index.filename.get(basename);
 if(!names?.size)return null;
 const suffix=new Set();for(const id of names){for(const x of index.paths.get(id)||[]){if(x.includes('/')&&k.includes('/')&&(k.endsWith('/'+x)||x.endsWith('/'+k)))suffix.add(id)}}
 if(suffix.size===1)return {id:[...suffix][0],method:'ruta relativa'};if(suffix.size>1||names.size!==1)return null;
 return {id:[...names][0],method:'nombre único'};
}
const api={localPath,m3u,xml,indexRecords,match};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FHPlaylistImport=api;
})(typeof window==='undefined'?globalThis:window);
