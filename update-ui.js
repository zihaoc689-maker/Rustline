// Only the desktop bridge can request a release. Browsers remain offline.
if(window.desktop?.updates) setupUpdates(window.desktop);

async function setupUpdates(bridge){
 const $=id=>document.getElementById(id);
 const panel=$('release-panel'),button=$('check-updates'),state=$('release-state');
 const auto=$('release-auto'),go=$('release-go'),bar=$('release-progress'),notes=$('release-notes');
 const info=await bridge.updates('info');
 if(!info.current)return;
 const errors={
  cancel:'已取消下载，可随时重试。',exists:'文件夹内已有同名文件，请换一个位置保存。',
  disk:'无法写入文件，请检查剩余空间和文件夹权限。',
  limit:'GitHub 访问次数已达上限，请稍后重试。',
  integrity:'文件校验失败，已丢弃下载。请重试。',
  asset:'新版还没有可验证的 Windows 游戏包，请稍后重试。',
  network:'暂时无法连接 GitHub。可稍后重试，离线游戏不受影响。'
 };
 const request=action=>bridge.updates(action).catch(()=>({error:'network'}));
 const mb=bytes=>(bytes/1048576).toFixed(1)+' MB';
 let mode='check',release;
 function display(next,message){
  mode=next;
  state.textContent=message;
  bar.hidden=next!=='cancel';
  go.disabled=next==='busy';
  go.textContent=({busy:'检查中…',check:'重新检查',download:'下载新版',cancel:'取消下载',folder:'打开文件夹'})[next];
  button.textContent=next==='cancel'?'正在下载…':next==='folder'?'更新包已就绪':
   next==='download'?'发现新版 '+release.tag:'检查更新';
  button.classList.toggle('available',['download','folder'].includes(next));
 }
 async function check(){
  if(mode!=='check')return;
  notes.hidden=true;
  display('busy','正在检查 GitHub 正式版…');
  release=await request('check');
  if(release.error)return display('check',errors[release.error]||errors.network);
  notes.textContent=release.notes;
  notes.hidden=!release.notes;
  display(release.available?'download':'check',release.available?
   '可更新至 '+release.tag+'　·　Windows x64　'+mb(release.size):'已是最新版本。');
 }
 bridge.onDownload(received=>{
  if(mode!=='cancel')return;
  bar.value=received;
  state.textContent=received===bar.max?'正在校验文件…':mb(received)+' / '+mb(bar.max)+'　'+Math.floor(received*100/bar.max)+'%';
 });
 go.onclick=async()=>{
  if(mode!=='download')return mode==='check'?check():request(mode);
  bar.max=release.size;bar.value=0;
  display('cancel','请选择保存位置，下载完成后将校验文件。');
  const result=await request('download');
  if(result.error)return display('download',errors[result.error]||errors.network);
  notes.hidden=true;
  display('folder','校验通过。请解压 '+result.name+'，退出当前游戏后运行新版 EXE。');
 };
 $('release-heading').textContent='游戏更新　'+info.current;
 $('release-page').onclick=()=>request('page');
 $('release-close').onclick=()=>panel.close();
 panel.addEventListener('keydown',e=>e.stopPropagation());
 button.hidden=false;
 button.onclick=()=>{panel.showModal();if(mode==='check'&&!info.smoke)check()};
 const key='rustline.checkOnStart';
 auto.checked=localStorage.getItem(key)!=='off';
 auto.onchange=()=>localStorage.setItem(key,auto.checked?'on':'off');
 if(!info.smoke)setTimeout(()=>{if(auto.checked&&!release)check()},3500);
}