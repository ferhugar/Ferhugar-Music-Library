/* Local playlist export. Paths are provided by the user; no audio is uploaded. */
(function(root){
'use strict';
const text=x=>String(x??'').replace(/[\x00-\x1f\x7f]/g,' ').trim();
const cleanPath=x=>String(x??'').trim().replace(/^"(.*)"$/,'$1').replace(/\\/g,'/');
const isAbsolute=p=>/^[A-Za-z]:\//.test(p)||p.startsWith('/');
function valid(p){return isAbsolute(p)&&!/[\x00-\x1f\x7f]/.test(p)&&!p.split('/').includes('..')}
function split(record){
 const paths=[...(record.paths||[]),record.name].filter(Boolean).map(cleanPath);
 const p=paths.find(valid)||paths.find(x=>x.includes('/'))||paths[0]||'';
 if(valid(p))return{absolute:p,group:'',relative:''};
 const bits=p.split('/').filter(Boolean);if(bits.length>1)return{absolute:'',group:bits[0],relative:bits.slice(1).join('/')};
 return{absolute:'',group:'',relative:bits[0]||record.name||''};
}
function resolve(item,bases){
 if(item.absolute)return item.absolute;
 const b=cleanPath(bases[item.group]||'');
 if(!valid(b)||!item.relative||item.relative.split('/').includes('..'))return'';
 return b.replace(/\/+$/,'')+'/'+item.relative.replace(/^\/+/, '');
}
function fileUri(path){
 const p=cleanPath(path);if(!valid(p))throw Error('Ruta absoluta no válida');
 if(p.startsWith('//')){const [host,...parts]=p.slice(2).split('/');return'file://'+host+'/'+parts.map(encodeURIComponent).join('/')}
 if(/^[A-Za-z]:\//.test(p))return'file://localhost/'+p.slice(0,2)+'/'+p.slice(3).split('/').map(encodeURIComponent).join('/');
 return'file://localhost'+p.split('/').map(encodeURIComponent).join('/');
}
function m3uPath(path){const p=cleanPath(path);if(!valid(p))throw Error('Ruta absoluta no válida');return /^[A-Za-z]:\//.test(p)||p.startsWith('//')?p.replace(/\//g,'\\'):p}
function esc(x){return text(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;')}
const attr=(k,v)=>v===undefined||v===null||v===''?'':' '+k+'="'+esc(v)+'"';
const n=(x,round=false)=>Number.isFinite(Number(x))&&x!==null&&x!==''&&Number(x)>0?(round?Math.round(Number(x)):Number(x)):null;
function buildM3U(items){const lines=['#EXTM3U'];for(const {v,path} of items){lines.push('#EXTINF:'+(n(v.duration,true)||-1)+','+text([v.artist,v.title].filter(Boolean).join(' - ')),m3uPath(path))}return lines.join('\r\n')+'\r\n'}
function buildXML(name,items){const entries=items.map(({record:r,v,path},i)=>{
 const pairs={TrackID:i+1,Name:v.title,Artist:v.artist,Album:v.album,Genre:v.genre,Kind:'MP3 File',Size:n(r.size,true),TotalTime:n(v.duration,true),Year:n(String(v.year||'').slice(0,4),true),AverageBpm:n(v.bpm),BitRate:n(v.bitrate,true),Tonality:v.key||v.camelot,Location:fileUri(path)};
 return'    <TRACK'+Object.entries(pairs).map(([k,v])=>attr(k,v)).join('')+'/>';
 });
 return['<?xml version="1.0" encoding="UTF-8"?>','<DJ_PLAYLISTS Version="1.0.0">','  <PRODUCT Name="Ferhugar Music Library" Version="1.7" Company="Ferhugar"/>','  <COLLECTION Entries="'+items.length+'">',...entries,'  </COLLECTION>','  <PLAYLISTS>','    <NODE Type="0" Name="ROOT" Count="1">','      <NODE Type="1" Name="'+esc(name)+'" KeyType="0" Entries="'+items.length+'">',...items.map((_,i)=>'        <TRACK Key="'+(i+1)+'"/>'),'      </NODE>','    </NODE>','  </PLAYLISTS>','</DJ_PLAYLISTS>',''].join('\n')
}
const api={cleanPath,valid,split,resolve,fileUri,buildM3U,buildXML};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FHRekordbox=api;
})(typeof window==='undefined'?globalThis:window);
