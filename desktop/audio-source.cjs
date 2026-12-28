'use strict';
// Keep MP3 bytes in the native process and expose only a short-lived, verified
// same-origin media URL. Chromium can seek using HTTP byte ranges.
const fs=require('node:fs'),crypto=require('node:crypto');
const {Readable}=require('node:stream');
const limit=512*1024*1024;
function rangeOf(value,size){
 if(!value)return {start:0,end:size-1,partial:false};
 const m=/^bytes=(\d*)-(\d*)$/.exec(value);if(!m||!m[1]&&!m[2])return null;
 const a=m[1]?Number(m[1]):null,b=m[2]?Number(m[2]):null;
 if(a!==null&&(!Number.isSafeInteger(a)||a>=size)||b!==null&&!Number.isSafeInteger(b))return null;
 if(a===null){if(!b)return null;return {start:Math.max(0,size-b),end:size-1,partial:true}}
 const end=b===null?size-1:Math.min(b,size-1);if(end<a)return null;return {start:a,end,partial:true};
}
function mediaSources(origin){
 const sources=new Map();
 const same=(a,b)=>a.size===b.size&&a.mtimeMs===b.mtimeMs&&a.ctimeMs===b.ctimeMs&&a.ino===b.ino&&a.dev===b.dev;
 async function open(file,id){
  if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))throw Error('Identificador de pista no válido.');
  const h=await fs.promises.open(file,'r');try{const stat=await h.stat();if(!stat.isFile()||stat.size<1||stat.size>limit)throw Error('MP3 vacío o demasiado grande.');
   const hash=crypto.createHash('sha256');for await(const chunk of h.createReadStream({start:0,autoClose:false}))hash.update(chunk);
   if(!same(stat,await h.stat())||hash.digest('hex')!==id)throw Error('El MP3 cambió o no corresponde a esta ficha; vuelve a importarlo.');
   while(sources.size>=4)sources.delete(sources.keys().next().value);
   const key=crypto.randomBytes(24).toString('hex');sources.set(key,{file,stat});return origin+'/audio/'+key;
  }finally{await h.close()}
 }
 function release(url){if(typeof url==='string'&&url.startsWith(origin+'/audio/'))sources.delete(url.slice((origin+'/audio/').length))}
 async function response(req,key){
  const source=sources.get(key);if(!source||!['GET','HEAD'].includes(req.method))return new Response(null,{status:404});let handle;
  try{handle=await fs.promises.open(source.file,'r');const stat=await handle.stat();if(!same(stat,source.stat)){await handle.close();sources.delete(key);return new Response(null,{status:410})}
   const range=rangeOf(req.headers.get('range'),stat.size),headers={'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Cache-Control':'no-store'};
   if(!range){await handle.close();return new Response(null,{status:416,headers:{...headers,'Content-Range':'bytes */'+stat.size}})}
   const {start,end,partial}=range;headers['Content-Length']=String(end-start+1);if(partial)headers['Content-Range']=`bytes ${start}-${end}/${stat.size}`;
   if(req.method==='HEAD'){await handle.close();return new Response(null,{status:partial?206:200,headers})}
   const stream=handle.createReadStream({start,end,autoClose:true});return new Response(Readable.toWeb(stream),{status:partial?206:200,headers});
  }catch{if(handle)await handle.close().catch(()=>{});return new Response(null,{status:404})}
 }
 return {open,release,response};
}
module.exports={mediaSources,rangeOf};
