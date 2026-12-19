import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {packageVersion,entryPoint} from '../desktop/install.cjs';

test('Windows launcher version maps to release tags, never to an arbitrary path',()=>{
 assert.equal(packageVersion('v3.05'),'3.0.5');
 assert.equal(packageVersion('v3.10'),'3.1.0');
 assert.equal(packageVersion('v4.00'),'4.0.0');
 for(const invalid of ['v3.10-beta','3.05','v3.05/../launcher.exe'])assert.throws(()=>packageVersion(invalid));
 assert.equal(entryPoint({isPackaged:false}),null);
});
async function panel(canInstall,canSave=true){
 const nodes={},calls=[];
 const element=id=>nodes[id]??={addEventListener(){},classList:{toggle(){}},showModal(){}};
 const desktop={onDownload(cb){this.progress=cb},async updates(action){
  calls.push(action);
  if(action==='info')return {current:'v3.05',canInstall,smoke:true};
  if(action==='check')return {available:true,tag:'v3.06',size:1024,notes:'test'};
  if(action==='install'){desktop.progress(1024);desktop.progress(-1);return {restarting:true}}
  return {name:'update.zip'};
 }};
 const context={window:{desktop,flushGameSettings:async()=>{calls.push('save');return canSave}},
  document:{getElementById:element},localStorage:{getItem:()=>null}};
 vm.runInNewContext(readFileSync(new URL('../update-ui.js',import.meta.url),'utf8'),context);
 await new Promise(resolve=>setImmediate(resolve));
 await nodes['release-go'].onclick();
 return {nodes,calls};
}
test('one click saves settings before installing and locks the modal during restart',async()=>{
 const {nodes,calls}=await panel(true);
 assert.equal(nodes['release-go'].textContent,'一键更新并重启');
 await nodes['release-go'].onclick();
 assert.deepEqual(calls,['info','check','save','install']);
 assert.equal(nodes['release-close'].disabled,true);
 assert.match(nodes['release-state'].textContent,/重启/);
});
test('failed settings save keeps game running and manual download available',async()=>{
 const {nodes,calls}=await panel(true,false);
 await nodes['release-go'].onclick();
 assert.deepEqual(calls,['info','check','save']);
 assert.match(nodes['release-state'].textContent,/设置/);
 await nodes['release-manual'].onclick();
 assert.equal(calls.at(-1),'download');
});
test('source builds offer download only',async()=>{
 const {nodes,calls}=await panel(false);
 assert.equal(nodes['release-manual'].hidden,true);
 await nodes['release-go'].onclick();
 assert.deepEqual(calls,['info','check','download']);
});