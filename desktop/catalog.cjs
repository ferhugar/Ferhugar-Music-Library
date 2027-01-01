'use strict';
const fs=require('node:fs'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
function openCatalog(file){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 const db=new DatabaseSync(file);
 db.exec("PRAGMA busy_timeout=10000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS tracks(id TEXT PRIMARY KEY, rev INTEGER NOT NULL, json TEXT); CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v INTEGER NOT NULL); INSERT OR IGNORE INTO meta VALUES('generation',0)");
 const get=db.prepare('SELECT rev,json FROM tracks WHERE id=?'),set=db.prepare('INSERT INTO tracks(id,rev,json) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET rev=excluded.rev,json=excluded.json');
 function validate(id){if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))throw Error('Identificador de pista no válido.')}
 function read(id){validate(id);const r=get.get(id);return {rev:r?.rev||0,record:r?.json?JSON.parse(r.json):null}}
 function cas(id,revision,record){validate(id);if(!Number.isSafeInteger(revision)||revision<0)throw Error('Revisión no válida.');let json=null;
  if(record!==null){if(!record||record.id!==id||typeof record.name!=='string'||!Number.isFinite(record.size)||record.size<=0)throw Error('Ficha inválida.');json=JSON.stringify(record);if(Buffer.byteLength(json)>2*1024*1024)throw Error('Ficha demasiado grande.')}
  db.exec('BEGIN IMMEDIATE');try{const current=get.get(id);if((current?.rev||0)!==revision){db.exec('ROLLBACK');return false}set.run(id,revision+1,json);db.exec("UPDATE meta SET v=v+1 WHERE k='generation'; COMMIT");return true}catch(e){try{db.exec('ROLLBACK')}catch{}throw e}
 }
 // The suite uses revisioned records, including tombstones. Batch changes
 // use the same schema and one write transaction as the Studio process.
 function selection(ids){if(!Array.isArray(ids))throw Error('Selección no válida.');for(const id of ids)validate(id);return [...new Set(ids)]}
 function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result}catch(e){try{db.exec('ROLLBACK')}catch{}throw e}}
 const increment=db.prepare("UPDATE meta SET v=v+1 WHERE k='generation'");
 const clean=v=>String(v??'').replace(/\0/g,'').trim().slice(0,600);
 function fieldValue(r,k){const o=r.overrides||{},t=r.tags||{},get=f=>Object.hasOwn(o,f)?o[f]:t[f]||'';if(k==='room')return r.libraryMeta?.roomAt?clean(r.libraryMeta.room):clean(r.libraryMeta?.room||t.room);if(k==='title')return get(k)||r.name.replace(/\.mp3$/i,'');if(k==='era'){const y=get('year');return get('era')||(!Object.hasOwn(o,'era')&&/^\d{4}/.test(y)?Math.floor(Number(String(y).slice(0,4))/10)*10+'s':'')}return get(k)}
 function bulkEdit(ids,field,value,expectedGenre=null){const list=selection(ids),val=clean(value),clearGenre=field==='genre'&&val===''&&typeof expectedGenre==='string'&&expectedGenre.length>0;if(!['room','genre','album','artist','era','year','title'].includes(field)||!list.length||(!val&&!clearGenre)||field==='year'&&!/^\d{4}$/.test(val))throw Error('Campo o valor no válido.');const now=Date.now();return transaction(()=>{const result={total:list.length,changed:0,unchanged:0,missing:0};for(const id of list){const row=get.get(id);if(!row?.json){result.missing++;continue}const r=JSON.parse(row.json);if((clearGenre&&fieldValue(r,'genre')!==expectedGenre)||String(fieldValue(r,field)??'')===val){result.unchanged++;continue}const record=field==='room'?{...r,libraryMeta:{...(r.libraryMeta||{}),room:val,roomAt:now},updatedAt:now}:{...r,overrides:{...(r.overrides||{}),[field]:val},updatedAt:now};const json=JSON.stringify(record);if(Buffer.byteLength(json)>2*1024*1024)throw Error('Ficha demasiado grande.');set.run(id,row.rev+1,json);result.changed++}if(result.changed)increment.run();return result})}
 function removeMany(ids){const list=selection(ids);return transaction(()=>{let removed=0,missing=0;for(const id of list){const row=get.get(id);if(row?.json){set.run(id,row.rev+1,null);removed++}else missing++}if(removed)increment.run();return {removed,missing}})}
 return {read,cas,bulkEdit,removeMany,all:()=>db.prepare('SELECT json FROM tracks WHERE json IS NOT NULL').all().map(r=>JSON.parse(r.json)),version:()=>db.prepare("SELECT v FROM meta WHERE k='generation'").get().v,close:()=>db.close()};
}
function attachCatalog(ipcMain,app,localSender){
 const file=path.join(process.env.LOCALAPPDATA||app.getPath('appData'),'FerhugarMusicSuite','catalog.sqlite');
 let db;
 for(const [name,method] of Object.entries({read:'read',cas:'cas',all:'all',version:'version','bulk-edit':'bulkEdit','remove-many':'removeMany'}))ipcMain.handle('fh:catalog-'+name,(ev,...args)=>{if(!localSender(ev)||ev.senderFrame!==ev.sender.mainFrame)throw Error('Origen no autorizado.');if(!db)db=openCatalog(file);return db[method](...args)});
 app.once('will-quit',()=>db?.close());
}
module.exports={openCatalog,attachCatalog};

