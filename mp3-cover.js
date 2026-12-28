/* Extract local embedded ID3 cover art; no network or modification of audio. */
(function(root){'use strict';
 const MAX_TAG=16*1024*1024,MAX_IMAGE=12*1024*1024;
 const ascii=a=>String.fromCharCode(...a);
 const syn=(a,i)=>i+4<=a.length&&a.subarray(i,i+4).every(n=>n<128)?a[i]*2097152+a[i+1]*16384+a[i+2]*128+a[i+3]:-1;
 const be=(a,i,n)=>{let x=0;for(let j=0;j<n;j++)x=x*256+a[i+j];return x};
 function prefixSize(a){if(a.length<10||ascii(a.subarray(0,3))!=='ID3'||![2,3,4].includes(a[3]))return 0;const len=syn(a,6);return len>=0&&len<=MAX_TAG?10+len:0}
 function deunsync(a){const out=new Uint8Array(a.length);let j=0;for(let i=0;i<a.length;i++){out[j++]=a[i];if(a[i]===255&&a[i+1]===0)i++}return out.subarray(0,j)}
 function mime(a){if(a.length>3&&a[0]===255&&a[1]===216&&a[2]===255)return 'image/jpeg';if(a.length>=8&&ascii(a.subarray(0,8))==='\x89PNG\r\n\x1a\n')return 'image/png';if(a.length>=12&&ascii(a.subarray(0,4))==='RIFF'&&ascii(a.subarray(8,12))==='WEBP')return 'image/webp';if(a.length>=6&&['GIF87a','GIF89a'].includes(ascii(a.subarray(0,6))))return 'image/gif';return ''}
 function picture(a,old){if(a.length<6||a[0]>3)return null;let p=1;if(old)p+=3;else{while(p<a.length&&a[p])p++;if(p>=a.length)return null;p++}if(p>=a.length)return null;const type=a[p++],step=[1,2].includes(a[0])?2:1;while(p+step<=a.length&&(a[p]||(step===2&&a[p+1])))p+=step;if(p+step>a.length)return null;p+=step;const bytes=a.subarray(p),kind=mime(bytes);if(!kind||bytes.length>MAX_IMAGE)return null;return {type,mime:kind,bytes:Uint8Array.from(bytes)}}
 function parse(input){const a=input instanceof Uint8Array?input:new Uint8Array(input),end=prefixSize(a);if(!end||end>a.length)return null;const ver=a[3],flags=a[5];if(ver===2&&(flags&0x40))return null;let b=a.subarray(10,end),p=0,best=null,rank=-1;if(ver<4&&(flags&0x80))b=deunsync(b);
  if(ver>=3&&(flags&0x40)){if(b.length<4)return null;const x=ver===3?be(b,0,4)+4:syn(b,0);if(x<6||x>b.length)return null;p=x}
  const head=ver===2?6:10;while(p+head<=b.length){const id=ascii(b.subarray(p,p+(ver===2?3:4)));if(!/^[A-Z0-9]{3,4}$/.test(id))break;const n=ver===2?be(b,p+3,3):ver===3?be(b,p+4,4):syn(b,p+4);if(n<=0||p+head+n>b.length)break;let body=b.subarray(p+head,p+head+n);const fmt=ver===2?0:b[p+9];p+=head+n;if(id!=='APIC'&&id!=='PIC')continue;
   if(ver===3){if(fmt&0xc0)continue;if(fmt&0x20)body=body.subarray(1)}
   if(ver===4){if(fmt&0x0c)continue;if((flags&0x80)||(fmt&0x02))body=deunsync(body);if(fmt&0x40)body=body.subarray(1);if(fmt&0x01)body=body.subarray(4)}
   const candidate=picture(body,ver===2);if(!candidate)continue;const r=candidate.type===3?3:candidate.type===0?2:candidate.type===4?1:0;if(r>rank){best=candidate;rank=r;if(r===3)break}
  }return best
 }
 async function fromBlob(file){const h=new Uint8Array(await file.slice(0,10).arrayBuffer()),n=prefixSize(h);if(!n||n>file.size)return null;return parse(new Uint8Array(await file.slice(0,n).arrayBuffer()))}
 async function preview(pic){if(!pic||!pic.bytes?.length||pic.bytes.length>MAX_IMAGE||mime(pic.bytes)!==pic.mime)return '';const b=new Blob([pic.bytes],{type:pic.mime}),url=URL.createObjectURL(b);try{const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>50000000)return '';const c=document.createElement('canvas');for(const max of [256,192,128]){const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=c.getContext('2d');ctx.fillStyle='#101216';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);for(const q of [.82,.68,.5]){const data=c.toDataURL('image/jpeg',q);if(data.length<=32000&&data.startsWith('data:image/jpeg;base64,'))return data}}return ''}catch{return ''}finally{URL.revokeObjectURL(url)}}
 const api={prefixSize,parse,fromBlob,preview};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FHMP3Cover=api;
})(typeof window==='undefined'?globalThis:window);
