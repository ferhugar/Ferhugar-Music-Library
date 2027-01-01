'use strict';
// Renderer regression tests: run the actual desk and UI scripts with a small DOM/audio test double.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
class El {
 constructor(tag='div',id=''){this.tagName=tag;this.id=id;this.children=[];this.dataset={};this.style={};this.attrs={};this.events={};this.value='';this.textContent='';this.hidden=false;this.classList={add(){},remove(){},toggle(){}}}
 append(...nodes){for(const node of nodes){if(node.tagName==='fragment'){this.append(...node.children);continue}node.parentElement=this;this.children.push(node)}}
 replaceChildren(...nodes){this.children=[];this.append(...nodes)}
 setAttribute(k,v){this.attrs[k]=String(v)} getAttribute(k){return this.attrs[k]??null} removeAttribute(k){delete this.attrs[k]}
 addEventListener(type,fn){(this.events[type]??=[]).push(fn)}
 get options(){return this.children}
 querySelectorAll(selector){const descendants=this.children.flatMap(n=>[n,...n.querySelectorAll('*')]);return descendants.filter(n=>selector==='*'||selector==='tr[data-track-id]'&&n.tagName==='tr'&&n.dataset.trackId||selector==='[data-tab]'&&n.dataset.tab||selector==='button'&&n.tagName==='button'||selector==='span'&&n.tagName==='span')}
 querySelector(s){return this.querySelectorAll(s)[0]||null}
 closest(selector){if(selector==='tr[data-track-id]'){if(this.tagName==='tr'&&this.dataset.trackId)return this}else if(selector.split(',').includes(this.tagName))return this;return this.parentElement?.closest(selector)||null}
 emit(type,target=this,opts={}){const ev={target,button:0,preventDefault(){this.prevented=true},...opts};for(const fn of this.events[type]||[])fn(ev);return ev}
 contains(n){return n===this||this.children.some(c=>c.contains(n))}
 focus(){}
 getBoundingClientRect(){return {left:20,top:20,right:220,bottom:120,width:200,height:100}}
 showModal(){this.open=true} close(){this.open=false}
 pause(){} load(){} async play(){this.played=(this.played||0)+1}
}
(async()=>{
 const html=read('index.html'),elements=new Map();for(const id of html.matchAll(/\bid="([^"]+)"/g))elements.set(id[1],new El('div',id[1]));
 const e=id=>{assert(elements.has(id),'Unknown element '+id);return elements.get(id)},doc={getElementById:e,createElement:t=>new El(t),createDocumentFragment:()=>new El('fragment'),querySelector:()=>new El(),querySelectorAll:()=>[],addEventListener(){}};
 e('sync').append(new El('span'));e('progress').hidden=true;e('libraryContextMenu').hidden=true;
 const ids=['a','b','c'].map(x=>x.repeat(64)),image='data:image/png;base64,abc';
 const records=[{id:ids[0],name:'tema1.mp3',paths:['L:/antigua/tema1.mp3','M:/musica/tema1.mp3'],size:32,tags:{title:'Tema uno',artist:'DJ prueba',genre:'Trance',album:'Club'},libraryMeta:{cover:image,coverAt:1}},{id:ids[1],name:'tema2.mp3',paths:['M:/musica/tema2.mp3'],size:32,tags:{title:'Tema dos',artist:'DJ prueba',genre:'Trance'},libraryMeta:{coverAt:1}},{id:ids[2],name:'tema3.mp3',paths:['M:/musica/tema3.mp3'],size:32,tags:{title:'Tema tres'},libraryMeta:{coverAt:1}}];
 const calls=[],storage=new Map([['fh-library-playlists-v1',JSON.stringify({active:'test',lists:[{id:'test',name:'Test',ids:[ids[1],ids[0]],pending:{}}]})]]),wait=()=>new Promise(resolve=>setImmediate(resolve));
 const window={innerWidth:1000,innerHeight:800,FHMusicDB:{all:async()=>records,read:async id=>records.find(r=>r.id===id),values:r=>({title:r.name,...r.tags}),coverData:v=>v||''},FHRekordbox:require('../rekordbox-export.js'),FHPlaylistImport:{},FHNative:{async readTrack(p,id){calls.push([p,id]);if(p.includes('antigua'))throw Error('Ruta antigua');return Uint8Array.of(1,2,3)}},addEventListener(){}};
 const context=vm.createContext({window,document:doc,navigator:{},location:{protocol:'file:'},console,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},Intl,File,URL,Blob,setTimeout,clearTimeout,Map,Set,Event});
 vm.runInContext(read('music-library-ui.js'),context);vm.runInContext(read('library-desk.js'),context);await wait();
 const rows=e('rows'),rowFor=id=>rows.children.find(r=>r.dataset.trackId===id),one=rowFor(ids[0]),two=rowFor(ids[1]),three=rowFor(ids[2]);assert(one&&two&&three);
 const headerCols=[...html.matchAll(/<th scope="col" data-col="([^"]+)"/g)].map(x=>x[1]);
 assert.deepEqual(one.children.map(td=>td.dataset.col),headerCols);assert.equal(one.children[0].querySelectorAll('*').some(n=>n.tagName==='img'),false,'title must not contain artwork');
 const cover=one.children.find(td=>td.dataset.col==='cover');assert.equal(cover.children[0].src,image);assert.equal(cover.children[0].draggable,false);assert.equal(two.children.find(td=>td.dataset.col==='cover').textContent,'—');
 rows.emit('click',one);assert.equal(one.attrs['aria-selected'],'true');assert.equal(calls.length,0);assert.equal(e('playerTitle').textContent,'Tema uno');assert.equal(e('playerCoverImage').src,image);assert.equal(e('playerCoverImage').hidden,false);assert.equal(e('libraryAudio').played,undefined);
 rows.emit('click',two,{ctrlKey:true});assert.equal(two.attrs['aria-selected'],'true');assert.equal(one.attrs['aria-selected'],'true');
 rows.emit('dblclick',one.children[0],{ctrlKey:true});assert.equal(calls.length,0);
 rows.emit('dblclick',one.children.at(-1).querySelector('button'));assert.equal(calls.length,0,'action buttons must not trigger double-click playback');
 const dbl=rows.emit('dblclick',one.children[0]);assert(dbl.prevented);assert.equal(e('playerTitle').textContent,'Tema uno');await wait();assert.deepEqual(calls,[[String.raw`L:\antigua\tema1.mp3`,ids[0]],[String.raw`M:\musica\tema1.mp3`,ids[0]]]);assert.equal(e('libraryAudio').played,1);assert.equal(e('playerCoverImage').src,image);
 rows.emit('keydown',two,{key:'Enter'});await wait();assert.equal(e('playerTitle').textContent,'Tema dos');assert.equal(e('libraryAudio').played,2);assert.equal(e('playerCoverImage').hidden,true);
 const playlistRow=e('playlistRows').children[1];playlistRow.emit('dblclick',playlistRow.children[1]);await wait();assert.equal(e('playerTitle').textContent,'Tema uno');assert.equal(e('libraryAudio').played,3);assert.equal(e('playerNext').disabled,true,'playlist uses its own ordering');
 rows.emit('click',three.children[0],{detail:1});rows.emit('click',three.children[0],{detail:2});rows.emit('dblclick',three.children[0]);await wait();assert.equal(e('playerTitle').textContent,'Tema tres');assert.equal(e('libraryAudio').played,4,'second click and dblclick must start only one playback');
 rows.emit('click',one.children[0],{detail:1});assert.equal(e('playerTitle').textContent,'Tema tres');assert.equal(e('playerCoverImage').src,image);assert.equal(e('playerCoverLabel').hidden,false);assert.equal(e('libraryAudio').played,4,'cover preview does not restart audio');
 // Context menus preserve an existing selection only when the clicked row belongs to it.
 rows.emit('click',two,{ctrlKey:true});const menu=e('libraryContextMenu');
 const right=rows.emit('contextmenu',one.children[0],{button:2,clientX:980,clientY:790});
 assert(right.prevented);assert.equal(menu.hidden,false);assert.equal(menu.style.left,'796px');assert.equal(menu.style.top,'696px');
 const action=id=>{const b=menu.children.find(n=>n.id===id);assert(b,id);b.onclick()};
 assert(menu.children.find(n=>n.id==='contextRemove').textContent.includes('2 pistas'));
 action('contextRemove');assert.equal(e('removeSelectionDialog').open,true);assert.equal(e('removeSelectionPreview').children.length,2);e('removeSelectionCancel').onclick();
 rows.emit('contextmenu',three.children[0],{button:2,clientX:50,clientY:80});action('contextRemove');
 assert.equal(e('removeSelectionPreview').children.length,1);assert.equal(e('removeSelectionPreview').children[0].children[0].textContent,'Tema tres');e('removeSelectionCancel').onclick();
 // Genre removal has independent scope and never silently deletes its tracks.
 const genre=e('genreFacet').children.find(b=>b.children[0]?.textContent==='Trance');assert(genre);
 assert(genre.emit('contextmenu',genre,{button:2,clientX:50,clientY:80}).prevented);action('contextClearGenre');
 assert.equal(e('clearGenreDialog').open,true);assert.equal(e('clearGenreScope').textContent,'«Trance» · 2 pistas');e('clearGenreCancel').onclick();
 genre.emit('contextmenu',genre,{button:2,clientX:50,clientY:80});action('contextRemoveGenreTracks');
 assert.equal(e('removeSelectionPreview').children.length,2);assert(e('removeSelectionCount').textContent.includes('Trance'));e('removeSelectionCancel').onclick();
 console.log('PASS: right-click track and genre menus, safe multi-selection, exact confirmation scope and viewport positioning');
 console.log('PASS: independent cover cells, single-click and multi-select, double-click and Enter playback, verified path fallback and playlist order');
})().catch(err=>{console.error(err);process.exitCode=1});

