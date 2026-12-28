'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),os=require('node:os'),path=require('node:path');
const parser=require('../mp3-cover.js'),{readVerifiedCover}=require('./cover-file.cjs');
const png=fs.readFileSync(path.join(__dirname,'..','fh-icon-192.png'));
const sync=n=>Buffer.from([(n>>21)&127,(n>>14)&127,(n>>7)&127,n&127]);
const big=(n,len=4)=>{const a=Buffer.alloc(len);a.writeUIntBE(n,0,len);return a};
function frame(v,type=3,format=0,picture=png){const data=Buffer.concat([Buffer.from([0]),Buffer.from(v===2?'PNG':'image/png\0'),Buffer.from([type,0]),picture]);return Buffer.concat([Buffer.from(v===2?'PIC':'APIC'),v===2?big(data.length,3):v===3?big(data.length):sync(data.length),v===2?Buffer.alloc(0):Buffer.from([0,format]),data])}
function tag(v,frames,flags=0){const bytes=Buffer.concat(frames);return Buffer.concat([Buffer.from('ID3'),Buffer.from([v,0,flags]),sync(bytes.length),bytes,Buffer.from([0xff,0xfb,0,0])])}
(async()=>{for(const v of [2,3,4]){const data=tag(v,[frame(v,4),frame(v,3)]),p=parser.parse(data);assert.equal(p.type,3);assert.equal(p.mime,'image/png');assert.deepEqual(Buffer.from(p.bytes),png);assert.equal((await parser.fromBlob(new Blob([data]))).type,3)}
 assert.equal(parser.parse(tag(3,[frame(3,4)])).type,4);assert.equal(parser.parse(tag(4,[frame(4,3,0x08)]) ),null);assert.equal(parser.parse(tag(3,[frame(3,3,0,Buffer.from('not image'))])),null);
 const ext=Buffer.concat([big(6),Buffer.alloc(6)]);assert.equal(parser.parse(tag(3,[ext,frame(3)],0x40)).type,3);
 const no=Buffer.from('no id3');assert.equal(parser.parse(no),null);assert.equal(parser.parse(tag(3,[frame(3)]).subarray(0,20)),null);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fh-art-')),file=path.join(dir,'sample.mp3');try{const bytes=tag(4,[frame(4)]);fs.writeFileSync(file,bytes);const id=crypto.createHash('sha256').update(bytes).digest('hex');let p=await readVerifiedCover(file,id,parser);assert.equal(p.type,3);assert.deepEqual(Buffer.from(p.bytes),png);await assert.rejects(readVerifiedCover(file,'a'.repeat(64),parser),/no corresponde/);assert.deepEqual(fs.readFileSync(file),bytes);fs.writeFileSync(file,no);assert.equal(await readVerifiedCover(file,crypto.createHash('sha256').update(no).digest('hex'),parser),null)}finally{fs.rmSync(dir,{recursive:true,force:true})}
 console.log('PASS: ID3v2.2 PIC, ID3v2.3/v2.4 APIC, front-cover priority, fallback, malformed tags, streaming SHA verification and unchanged MP3')
})().catch(err=>{console.error(err);process.exitCode=1});
