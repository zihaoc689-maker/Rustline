'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {randomUUID,createHash}=require('node:crypto');
const {createReadStream}=require('node:fs');
const {setTimeout:pause}=require('node:timers/promises');

const helper=path.join(__dirname,'InstallUpdate.exe');
const updates=()=>path.join(process.env.LOCALAPPDATA,'RustlinePixel','updates');
function entryPoint(app){
 if(process.platform!=='win32'||!app.isPackaged||!process.env.LOCALAPPDATA)return null;
 const exe=process.execPath;
 if(path.basename(exe)!=='铁锈前线.exe'||path.resolve(__dirname,'../../..')!==path.dirname(exe))return null;
 const portable=process.env.RUSTLINE_PORTABLE;
 const cached=/^build-[a-f0-9]{20}$/i.test(path.basename(path.dirname(exe)));
 if(!cached)return exe;
 if(portable&&path.isAbsolute(portable)&&path.extname(portable).toLowerCase()==='.exe'&&
    path.dirname(path.dirname(exe)).toLowerCase()===path.dirname(updates()).toLowerCase())return portable;
 return null;
}
async function hash(file){
 const sha=createHash('sha256');
 for await(const chunk of createReadStream(file))sha.update(chunk);
 return sha.digest('hex');
}
function ackStartup(app,ok){
 const token=process.env.RUSTLINE_UPDATE_ID;
 if(!/^[0-9a-f]{32}$/.test(token||''))return;
 delete process.env.RUSTLINE_UPDATE_ID;
 const dir=path.join(updates(),token);
 return fs.writeFile(path.join(dir,ok?'ready':'failed'),app.getVersion(),{flag:'wx'})
  .catch(()=>{}).finally(()=>{if(!ok)app.exit(1)});
}
function packageVersion(tag){
 if(!/^v\d{1,5}\.\d{2}$/.test(tag))throw Error('asset');
 return tag.slice(1,-1)+'.'+tag.slice(-1);
}
async function install({app,target,release,controller,download,progress,prepare}){
 const token=randomUUID().replaceAll('-','');
 const dir=path.join(updates(),token);
 let child,handedOff=false;
 await fs.mkdir(dir,{recursive:true});
 try{
  await fs.access(helper);
  const original=await hash(target);
  const downloaded=await download(release,dir,controller,progress);
  controller.signal.throwIfAborted();
  await fs.rename(downloaded,path.join(dir,'release.zip'));
  prepare();
  const version=packageVersion(release.tag);
  child=spawn(helper,[token,String(process.pid),target,release.sha,version,original],
   {stdio:'ignore',detached:true,windowsHide:true,cwd:path.dirname(helper)});
  let stopped=false;
  child.once('error',()=>{stopped=true});
  child.once('exit',()=>{stopped=true});
  const deadline=Date.now()+120000;
  while(true){
   controller.signal.throwIfAborted();
   const files=await fs.readdir(dir);
   if(files.includes('error'))throw Error((await fs.readFile(path.join(dir,'error'),'utf8')).trim());
   if(stopped||Date.now()>deadline)throw Error('disk');
   if(files.includes('prepared'))break;
   await pause(150);
  }
  controller.signal.throwIfAborted();
  await fs.writeFile(path.join(dir,'apply'),'ok',{flag:'wx'});
  handedOff=true;
  child.unref();
  setTimeout(()=>app.quit(),200);
  return {restarting:true};
 }finally{
  if(!handedOff){
   if(child)child.unref();
   // Only this invocation's private working directory is eligible for cleanup.
   await fs.rm(dir,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
  }
 }
}
module.exports={entryPoint,install,ackStartup,packageVersion};