'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {mediaSources,rangeOf}=require('./audio-source.cjs');
(async()=>{const dir=await fs.mkdtemp(path.join(os.tmpdir(),'fh-media-test-'));try{
 const file=path.join(dir,'fixture.mp3'),bytes=Buffer.from('0123456789');await fs.writeFile(file,bytes);const id=crypto.createHash('sha256').update(bytes).digest('hex'),media=mediaSources('fh-library://desktop');
 await assert.rejects(media.open(file,'f'.repeat(64)),/corresponde/);const url=await media.open(file,id),key=url.split('/').pop();
 const full=await media.response(new Request(url),key);assert.equal(full.status,200);assert.equal(full.headers.get('Content-Type'),'audio/mpeg');assert.equal(await full.text(),bytes.toString());
 const part=await media.response(new Request(url,{headers:{Range:'bytes=2-5'}}),key);assert.equal(part.status,206);assert.equal(part.headers.get('Content-Range'),'bytes 2-5/10');assert.equal(await part.text(),'2345');
 const suffix=await media.response(new Request(url,{headers:{Range:'bytes=-3'}}),key);assert.equal(await suffix.text(),'789');
 const invalid=await media.response(new Request(url,{headers:{Range:'bytes=10-20'}}),key);assert.equal(invalid.status,416);
 const head=await media.response(new Request(url,{method:'HEAD'}),key);assert.equal(head.headers.get('Content-Length'),'10');assert.equal(await head.text(),'');
 media.release(url);assert.equal((await media.response(new Request(url),key)).status,404);
 const again=await media.open(file,id);await fs.appendFile(file,'x');assert.equal((await media.response(new Request(again),again.split('/').pop())).status,410);
 assert.equal(rangeOf('bytes=4-1',10),null);assert.equal(rangeOf('bytes=-0',10),null);assert.equal(rangeOf('bytes=0-1,4-5',10),null);console.log('PASS: verified native audio URL, complete and range playback, seeking, release and file-change rejection');
 }finally{await fs.rm(dir,{recursive:true,force:true})}})().catch(err=>{console.error(err);process.exitCode=1});
