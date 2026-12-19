'use strict';
const {createHash,randomUUID}=require('node:crypto');
const fs=require('node:fs/promises');
const {entryPoint,install,ackStartup}=require('./install.cjs');
const path=require('node:path');

const repo='zihaoc689-maker/Rustline';
const releases='https://github.com/'+repo+'/releases';
const assetName='Rustline-Windows-x64.zip';
const hosts=new Set(['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com','github-releases.githubusercontent.com']);
const headers={'User-Agent':'Rustline-Desktop',Accept:'application/vnd.github+json'};

function version(tag){
 const match=/^v(\d{1,5})\.(\d{2})$/.exec(tag);
 if(!match)throw Error('version');
 return Number(match[1])*100+Number(match[2]);
}
function parseRelease(data,current){
 const tag=data.tag_name;
 if(data.draft||data.prerelease||typeof tag!=='string')throw Error('release');
 const available=version(tag)>version(current);
 const notes=String(data.body||'').slice(0,1600);
 if(!available)return {tag,available,notes};
 const file=data.assets?.find(item=>item.name===assetName);
 if(!file||file.state!=='uploaded'||file.browser_download_url!==releases+'/download/'+tag+'/'+assetName||
    !Number.isSafeInteger(file.size)||file.size<=0||file.size>2**31||!/^sha256:[a-f0-9]{64}$/.test(file.digest))
  throw Error('asset');
 return {tag,available,notes,size:file.size,url:file.browser_download_url,sha:file.digest.slice(7)};
}
async function check(current,request=fetch){
 const res=await request('https://api.github.com/repos/'+repo+'/releases/latest',
  {headers,redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw Error(res.status===403||res.status===429?'limit':'network');
 return parseRelease(await res.json(),current);
}
async function download(file,folder,controller,notify,request=fetch){
 const name='Rustline-'+file.tag+'-Windows-x64.zip';
 const dest=path.join(folder,name),temp=dest+'.'+randomUUID()+'.part';
 let url=file.url,handle,timer,timeout=false;
 const reset=()=>{
  clearTimeout(timer);
  timer=setTimeout(()=>{timeout=true;controller.abort()},45000);
 };
 try{
  let res;
  for(let i=0;i<5;i++){
   reset();
   const u=new URL(url);
   if(u.protocol!=='https:'||!hosts.has(u.host)||u.username||u.password)throw Error('host');
   res=await request(u,{headers:{'User-Agent':headers['User-Agent']},signal:controller.signal,redirect:'manual'});
   if(res.status===200)break;
   await res.body?.cancel();
   if(![301,302,303,307,308].includes(res.status)||!res.headers.get('location'))throw Error('network');
   url=new URL(res.headers.get('location'),u).href;
  }
  if(res.status!==200)throw Error('redirect');
  handle=await fs.open(temp,'wx');
  let total=0,last=0;
  const hash=createHash('sha256');
  for await(const chunk of res.body){
   reset();
   controller.signal.throwIfAborted();
   total+=chunk.length;
   if(total>file.size)throw Error('integrity');
   hash.update(chunk);
   await handle.writeFile(chunk);
   if(Date.now()-last>140||total===file.size){notify(total);last=Date.now()}
  }
  clearTimeout(timer);
  if(total!==file.size||hash.digest('hex')!==file.sha)throw Error('integrity');
  await handle.close();
  controller.signal.throwIfAborted();
  // Publish only a verified ZIP. Never replace an existing player file.
  try{await fs.link(temp,dest)}
  catch(e){
   if(!['EPERM','ENOSYS','ENOTSUP','EOPNOTSUPP'].includes(e.code))throw e;
   await fs.copyFile(temp,dest,fs.constants.COPYFILE_EXCL);
  }
  return dest;
 }catch(e){
  if(timeout)throw Error('network');
  throw e;
 }finally{
  clearTimeout(timer);
  if(handle){await handle.close().catch(()=>{});await fs.unlink(temp).catch(()=>{})}
 }
}
function register(getWindow,smoke){
 const {app,dialog,ipcMain,shell}=require('electron');
 const [major,minor,patch]=app.getVersion().split('.');
 const current='v'+major+'.'+minor+patch;
 const target=entryPoint(app);
 let latest,active,checking,saved,restarting=false;
 ipcMain.handle('updates:action',async(event,action)=>{
  const win=getWindow();
  if(!win||event.sender!==win.webContents||event.senderFrame!==event.sender.mainFrame||
    event.senderFrame.url!=='app://game/index.html')return {error:'access'};
  try{
   if(action==='info')return {current,smoke,canInstall:!!target};
   if(action==='ready'||action==='failed'){
    await ackStartup(app,action==='ready');
    return {};
   }
   if(restarting)return {error:'busy'};
   if(action==='page'){await shell.openExternal(releases+'/latest');return {}}
   if(action==='folder'&&saved){shell.showItemInFolder(saved);return {}}
   if(action==='cancel'){active?.abort();return {}}
   if(active||checking)return {error:'busy'};
   if(action==='check'){
    latest=null;checking=true;
    try{
     latest=await check(current);
     const {tag,available,notes,size}=latest;
     return {tag,available,notes,size};
    }finally{checking=false}
   }
   if(action==='install'&&target&&latest?.available){
    active=new AbortController();
    try{
     const send=bytes=>{if(!win.isDestroyed())win.webContents.send('updates:progress',bytes)};
     const result=await install({app,target,release:latest,controller:active,download,
      progress:send,prepare:()=>send(-1)});
     restarting=true;
     return result;
    }finally{active=null}
   }
   if(action==='download'&&latest?.available){
    active=new AbortController();
    try{
     const selection=await dialog.showOpenDialog(win,{title:'保存更新包到',defaultPath:app.getPath('downloads'),properties:['openDirectory','createDirectory']});
     if(selection.canceled||active.signal.aborted)return {error:'cancel'};
     saved=await download(latest,selection.filePaths[0],active,bytes=>{
      if(!win.isDestroyed())win.webContents.send('updates:progress',bytes);
     });
     return {name:path.basename(saved)};
    }finally{active=null}
   }
   return {error:'access'};
  }catch(e){
   return {error:e.name==='AbortError'?'cancel':e.code==='EEXIST'?'exists':
    ['EPERM','EACCES','ENOSPC','ENOENT'].includes(e.code)?'disk':
    ['limit','integrity','asset','disk'].includes(e.message)?e.message:'network'};
  }
 });
 app.on('before-quit',()=>active?.abort());
}
module.exports={register,check,download,parseRelease};