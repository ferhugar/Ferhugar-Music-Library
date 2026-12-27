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
  checkUpdate(){return ipcRenderer.invoke('fh:update-check')},
  installUpdate(){return ipcRenderer.invoke('fh:update-install')},
  openUpdatePage(){return ipcRenderer.invoke('fh:update-release-page')},
  onUpdateProgress(fn){if(typeof fn==='function')ipcRenderer.on('fh:update-progress',(_event,state)=>fn({phase:String(state.phase),percent:Number(state.percent)}))},
  onStatus(fn){if(typeof fn==='function')ipcRenderer.on('fh:native-status',(_event,text)=>fn(String(text)))}
 }));
}
