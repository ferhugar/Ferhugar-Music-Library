'use strict';
const fs=require('node:fs'),crypto=require('node:crypto');
// Verify the audio's identity with a streaming hash. Only return the embedded
// picture (not the whole MP3) to the renderer during a bulk cover scan.
async function readVerifiedCover(file,id,parser){
 if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))throw Error('Identificador de pista no válido.');
 const h=await fs.promises.open(file,'r');try{const original=await h.stat();if(!original.isFile()||original.size>512*1024*1024)throw Error('MP3 no válido o demasiado grande.');
 const header=Buffer.alloc(10),read=await h.read(header,0,10,0);const n=parser.prefixSize(header.subarray(0,read.bytesRead));let pic=null;
 if(n&&n<=original.size){const b=Buffer.alloc(n);let offset=0;while(offset<n){const part=await h.read(b,offset,n-offset,offset);if(!part.bytesRead)break;offset+=part.bytesRead}if(offset===n)pic=parser.parse(b)}
 const hash=crypto.createHash('sha256');for await(const chunk of h.createReadStream({start:0,autoClose:false}))hash.update(chunk);const end=await h.stat();if(original.size!==end.size||original.mtimeMs!==end.mtimeMs||hash.digest('hex')!==id)throw Error('El MP3 cambió o no corresponde a esta ficha.');return pic;
 }finally{await h.close()}
}
module.exports={readVerifiedCover};
