'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const {openCatalog}=require('./catalog.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fh-catalog-test-')),file=path.join(dir,'catalog.sqlite');
const lib=openCatalog(file),studio=openCatalog(file); // independent connections, same Studio-compatible schema
const id=n=>n.toString(16).padStart(64,'0'),record=(n,extra={})=>({id:id(n),name:`Track-${n}.mp3`,size:1000,paths:[`C:\\DJ\\Track-${n}.mp3`],tags:{genre:'Techno'},overrides:{},createdAt:100,updatedAt:100,...extra});
function put(db,r){assert(db.cas(r.id,db.read(r.id).rev,r))}
async function main(){
 for(let n=1;n<=120;n++)put(studio,record(n,{analysis:{at:5,bpm:146,key:'Cm',lufs:-15,tp:-1},optimization:{checked:true,checkedAt:10,verifiedAt:10,gain:2,role:'copy'},libraryMeta:{room:'Old',roomAt:1,comment:'Keep',commentAt:4,cover:'data:image/png;base64,AAAA',coverAt:5}}));
 assert.equal(lib.all().length,120);assert.equal(lib.version(),studio.version());
 let ids=Array.from({length:120},(_,i)=>id(i+1));let g0=studio.version();assert.deepEqual(lib.bulkEdit([...ids,id(1),id(333)],'room','Attica'),{total:121,changed:120,unchanged:0,missing:1});
 assert.equal(studio.version(),g0+1);for(const r of studio.all()){assert.equal(r.libraryMeta.room,'Attica');assert.equal(r.libraryMeta.comment,'Keep');assert.equal(r.analysis.bpm,146);assert.equal(r.optimization.gain,2)}
 assert.deepEqual(lib.bulkEdit(ids,'room','Attica'),{total:120,changed:0,unchanged:120,missing:0});assert.throws(()=>lib.bulkEdit(ids,'bpm','180'));assert.throws(()=>lib.bulkEdit(ids,'year','bad'));
 assert.deepEqual(lib.removeMany([id(1),id(1199)]),{removed:1,missing:1});assert.equal(studio.read(id(1)).record,null);assert(studio.read(id(1)).rev>0);assert.equal(studio.all().length,119);
 // Simulate renderer migration from older IndexedDB, plus live updates by Studio.
 const original=studio.read(id(2));put(studio,{...original.record,updatedAt:1000,libraryMeta:{...original.record.libraryMeta,comment:'Studio note',commentAt:1000},analysis:{...original.record.analysis,bpm:149,at:1000}});
 const old=[record(1),record(2,{updatedAt:Date.now()+10000,libraryMeta:{room:'Attica 2',roomAt:Date.now()+10000},overrides:{genre:'Trance'},paths:['D:\\music\\2.mp3'],analysis:{bpm:125,at:200}}),record(200,{libraryMeta:{room:'New',roomAt:1}})];
 const map=new Map(), listeners=[],intervals=[],window={FHNative:{catalogRead:async id=>lib.read(id),catalogAll:async()=>lib.all(),catalogCAS:async(...a)=>lib.cas(...a),catalogVersion:async()=>lib.version(),catalogBulkEdit:async(...a)=>lib.bulkEdit(...a),catalogRemoveMany:async(...a)=>lib.removeMany(...a)},dispatchEvent:e=>listeners.push(e.type)};
 const indexedDB={open:()=>{let req={};setImmediate(()=>{req.result={transaction:()=>({objectStore:()=>({getAll:()=>{let r={};setImmediate(()=>{r.result=old;r.onsuccess()});return r}})})};req.onsuccess()});return req}};
 const context={window,indexedDB,localStorage:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)},setInterval:fn=>intervals.push(fn),Event:class{constructor(type){this.type=type}},console,TextDecoder,Map,Set,WeakMap,Date};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','music-library-db.js'),'utf8'),context);
 const db=window.FHMusicDB;const rows=await db.all();assert.equal(rows.length,120);assert.equal(studio.read(id(1)).record,null,'deleted record not resurrected');const m=studio.read(id(2)).record;assert.equal(m.libraryMeta.room,'Attica 2');assert.equal(m.libraryMeta.comment,'Studio note');assert.equal(m.analysis.bpm,149);assert.equal(m.optimization.gain,2);assert.equal(m.overrides.genre,'Trance');assert(m.paths.includes('D:\\music\\2.mp3'));assert(map.has('fh-library-33-shared-migrated-1'));
 put(studio,record(201,{analysis:{at:1000,bpm:138,key:'Cm'},optimization:{checked:true,gain:1.5,role:'copy'}}));await intervals[0]();assert(listeners.includes('fh-library-change'));assert.equal((await db.read(id(201))).analysis.bpm,138);
 await db.bulkEdit([id(200),id(201)],'room','Puzzle');assert.equal(studio.read(id(201)).record.libraryMeta.room,'Puzzle');await db.removeMany([id(200)]);assert.equal(studio.read(id(200)).record,null);
 // Embedded artwork must not replace manual artwork, including deliberate removal.
 const embedded='data:image/png;base64,AAAA',manual='data:image/png;base64,BBBB';
 const result=await db.recoverCover(id(201),embedded);assert.equal(result.state,'found');assert.equal(studio.read(id(201)).record.libraryMeta.cover,embedded);assert.equal(studio.read(id(201)).record.analysis.bpm,138);
 await db.edit(id(201),{}, {cover:manual});assert.equal((await db.recoverCover(id(201),embedded)).state,'retained');assert.equal(studio.read(id(201)).record.libraryMeta.cover,manual);
 await db.edit(id(201),{}, {cover:''});assert.equal((await db.recoverCover(id(201),embedded)).state,'retained');assert.equal(studio.read(id(201)).record.libraryMeta.cover,'');
 // Test coexistence with a known older-catalog CAS writer: stale snapshots cannot overwrite changes.
 const stale=studio.read(id(201));await db.bulkEdit([id(201)],'genre','Dance');assert.equal(studio.cas(id(201),stale.rev,stale.record),false);
 assert.equal(studio.read(id(201)).record.overrides.genre,'Dance');
 // Clearing a genre writes an explicit empty override, preserving ID3 and other
 // metadata; concurrently reclassified or removed records must not be changed.
 assert.throws(()=>lib.bulkEdit([id(201)],'genre',''));
 const before=studio.read(id(201)).record, generation=studio.version();
 assert.deepEqual(await db.bulkEdit([id(201),id(2),id(200)],'genre','','Dance'),{total:3,changed:1,unchanged:1,missing:1});
 const after=studio.read(id(201)).record;assert.equal(db.values(after).genre,'');assert.equal(after.tags.genre,before.tags.genre);assert.deepEqual(after.analysis,before.analysis);assert.deepEqual(after.libraryMeta,before.libraryMeta);assert.deepEqual(after.paths,before.paths);assert.equal(studio.read(id(2)).record.overrides.genre,'Trance');assert.equal(studio.version(),generation+1);
 console.log('PASS: genre clearing preserves songs, original tags and analysis; concurrently changed records untouched');
 console.log('PASS: shared SQLite, 120-track transaction, migration, tombstones, preservation, live refresh, stale CAS and bidirectional edits');
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{lib.close();studio.close();fs.rmSync(dir,{recursive:true,force:true})});

