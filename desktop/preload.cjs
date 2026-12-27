'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
if(process.isMainFrame){
 contextBridge.exposeInMainWorld('FHNative',Object.freeze({
  pathForFile(file){try{return webUtils.getPathForFile(file)||''}catch{return ''}},
  startDrag(paths){if(Array.isArray(paths))ipcRenderer.send('fh:native-drag',paths)},
  readTrack(path,id){return ipcRenderer.invoke('fh:native-read',path,id)},
  musicStatus(){return ipcRenderer.invoke('fh:music-status')},
  chooseMusic(){return ipcRenderer.invoke('fh:music-choose')},
  openMusic(){return ipcRenderer.invoke('fh:music-open')},
  unlinkMusic(){return ipcRenderer.invoke('fh:music-unlink')},
  onStatus(fn){if(typeof fn==='function')ipcRenderer.on('fh:native-status',(_event,text)=>fn(String(text)))}
 }));
}
