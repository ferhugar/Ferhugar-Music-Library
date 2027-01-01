'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
if(process.isMainFrame){
 contextBridge.exposeInMainWorld('FHNative',Object.freeze({
  catalogAll:()=>ipcRenderer.invoke('fh:catalog-all'),
  catalogRead:id=>ipcRenderer.invoke('fh:catalog-read',id),
  catalogCAS:(id,rev,record)=>ipcRenderer.invoke('fh:catalog-cas',id,rev,record),
  catalogVersion:()=>ipcRenderer.invoke('fh:catalog-version'),
  catalogBulkEdit:(ids,field,value,expectedGenre=null)=>ipcRenderer.invoke('fh:catalog-bulk-edit',ids,field,value,expectedGenre),
  catalogRemoveMany:ids=>ipcRenderer.invoke('fh:catalog-remove-many',ids),
  pathForFile(file){try{return webUtils.getPathForFile(file)||''}catch{return ''}},
  startDrag(paths){if(Array.isArray(paths))ipcRenderer.send('fh:native-drag',paths)},
  openAudio(path,id){return ipcRenderer.invoke('fh:native-open-audio',path,id)},
  releaseAudio(url){return ipcRenderer.invoke('fh:native-release-audio',url)},
  readCover(path,id){return ipcRenderer.invoke('fh:native-cover',path,id)},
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

