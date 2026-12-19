const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktop',Object.freeze({
 updates:action=>ipcRenderer.invoke('updates:action',action),
 onDownload:callback=>{
  const listener=(_event,bytes)=>callback(bytes);
  ipcRenderer.on('updates:progress',listener);
  return ()=>ipcRenderer.removeListener('updates:progress',listener);
 },
 readSettings:()=>ipcRenderer.invoke('settings:read'),
 saveSettings:value=>ipcRenderer.invoke('settings:write',value),
 info:()=>ipcRenderer.invoke('app:info')
}));
