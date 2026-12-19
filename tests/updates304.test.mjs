import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import {parseRelease,check,download} from '../desktop/updater.cjs';
const bytes=Buffer.from('Rustline release fixture');
const asset={name:'Rustline-Windows-x64.zip',state:'uploaded',size:bytes.length,
 browser_download_url:'https://github.com/zihaoc689-maker/Rustline/releases/download/v3.10/Rustline-Windows-x64.zip',
 digest:'sha256:'+createHash('sha256').update(bytes).digest('hex')};
const data={tag_name:'v3.10',assets:[asset]};
const file=parseRelease(data,'v3.04');
test('only newer stable releases with trusted URLs and SHA-256 are offered',async()=>{
 assert.ok(file.available);
 for(const current of ['v3.10','v3.99','v4.00'])assert.equal(parseRelease(data,current).available,false);
 for(const patch of [{draft:true},{prerelease:true},{tag_name:'../v3.10'},{assets:[]},
  {assets:[{...asset,digest:null}]},{assets:[{...asset,browser_download_url:'https://example.org/'}]}])
  assert.throws(()=>parseRelease({...data,...patch},'v3.04'));
 assert.deepEqual(await check('v3.04',async()=>Response.json(data)),file);
 await assert.rejects(check('v3.04',async()=>new Response(null,{status:403})),/limit/);
 await assert.rejects(check('v3.04',async()=>{throw Error('offline')}),/offline/);
});
test('redirects, progress, verified ZIP, and no overwrite',async t=>{
 const folder=await fs.mkdtemp(path.join(tmpdir(),'rustline-'));
 t.after(()=>fs.rm(folder,{recursive:true,force:true}));
 const get=async url=>url.host==='github.com'?Response.redirect('https://release-assets.githubusercontent.com/signed'):new Response(bytes);
 const seen=[];
 const getFile=()=>download(file,folder,new AbortController(),n=>seen.push(n),get);
 const dest=await getFile();
 assert.deepEqual(seen,[bytes.length]);
 assert.deepEqual(await fs.readFile(dest),bytes);
 await fs.writeFile(dest,'existing');
 await assert.rejects(getFile(),{code:'EEXIST'});
 assert.equal(await fs.readFile(dest,'utf8'),'existing');
 assert.deepEqual(await fs.readdir(folder),['Rustline-v3.10-Windows-x64.zip']);
});
test('corrupt, partial, cancelled or untrusted downloads leave no files',async t=>{
 const folder=await fs.mkdtemp(path.join(tmpdir(),'rustline-'));
 t.after(()=>fs.rm(folder,{recursive:true,force:true}));
 for(const res of [new Response('short'),new Response(Buffer.alloc(bytes.length)),Response.redirect('https://example.org/')]){
  await assert.rejects(download(file,folder,new AbortController(),()=>{},async()=>res),/integrity|host/);
 }
 const controller=new AbortController();
 await assert.rejects(download(file,folder,controller,()=>controller.abort(),async()=>new Response(bytes)),{name:'AbortError'});
 assert.deepEqual(await fs.readdir(folder),[]);
});