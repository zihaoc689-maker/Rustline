// The main process owns release URLs, installation paths and the handoff to Windows.
if(window.desktop?.updates) setupUpdates(window.desktop);

async function setupUpdates(bridge){
 const $=id=>document.getElementById(id);
 const panel=$('release-panel'),button=$('check-updates'),state=$('release-state');
 const auto=$('release-auto'),go=$('release-go'),bar=$('release-progress'),notes=$('release-notes');
 const manual=$('release-manual'),close=$('release-close'),page=$('release-page');
 const info=await bridge.updates('info');
 if(!info.current)return;
 const errors={
  cancel:'已取消下载，可随时重试。',exists:'文件夹内已有同名文件，请换一个位置保存。',
  disk:'无法准备更新。请检查磁盘空间和游戏目录的写入权限，或选择「仅下载」。',
  settings:'未能保存设置，已停止更新。请检查用户目录是否可写。',
  limit:'GitHub 访问次数已达上限，请稍后重试。',
  integrity:'安装包校验未通过，当前版本已保留。请重新检查更新。',
  asset:'新版还没有可验证的 Windows 游戏包，请稍后重试。',
  network:'暂时无法连接 GitHub。可稍后重试，离线游戏不受影响。'
 };
 const request=action=>bridge.updates(action).catch(()=>({error:'network'}));
 const mb=bytes=>(bytes/1048576).toFixed(1)+' MB';
 let mode='check',release,locked=false;
 function display(next,message){
  mode=next;
  state.textContent=message;
  bar.hidden=next!=='cancel';
  go.disabled=next==='busy'||next==='installing';
  go.textContent=({busy:'检查中…',check:'重新检查',download:info.canInstall?'一键更新并重启':'下载新版',
   cancel:'取消下载',folder:'打开文件夹',installing:'正在更新…'})[next];
  manual.hidden=next!=='download'||!info.canInstall;
  close.disabled=page.disabled=auto.disabled=locked;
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
   '可更新至 '+release.tag+'　·　Windows x64　'+mb(release.size)+
   (info.canInstall?'。一键更新会保留设置并自动重启游戏。':''):'已是最新版本。');
 }
 bridge.onDownload(received=>{
  if(mode!=='cancel')return;
  if(received===-1)return display('installing','正在复核并解压新版，请稍候…');
  bar.value=received;
  state.textContent=received===bar.max?'正在校验文件…':mb(received)+' / '+mb(bar.max)+'　'+Math.floor(received*100/bar.max)+'%';
 });
 async function begin(install){
  if(mode!=='download')return;
  locked=install;
  bar.max=release.size;bar.value=0;
  if(install){
   display('installing','正在保存玩家设置…');
   if(!await window.flushGameSettings().catch(()=>false)){
    locked=false;
    return display('download',errors.settings);
   }
  }
  display('cancel',install?'正在下载，完成后将自动重启…':'请选择保存位置，下载完成后将校验文件。');
  const result=await request(install?'install':'download');
  if(result.restarting)return display('installing','准备就绪，正在重启游戏…');
  locked=false;
  if(result.error)return display(result.error==='integrity'?'check':'download',errors[result.error]||errors.network);
  notes.hidden=true;
  display('folder','校验通过。请解压 '+result.name+'，退出当前游戏后运行新版 EXE。');
 }
 go.onclick=()=>mode==='download'?begin(info.canInstall):mode==='check'?check():request(mode);
 manual.onclick=()=>begin(false);
 $('release-heading').textContent='游戏更新　'+info.current;
 page.onclick=()=>request('page');
 close.onclick=()=>panel.close();
 panel.addEventListener('cancel',e=>{if(locked)e.preventDefault()});
 panel.addEventListener('keydown',e=>e.stopPropagation());
 button.hidden=false;
 button.onclick=()=>{panel.showModal();if(mode==='check'&&!info.smoke)check()};
 const key='rustline.checkOnStart';
 auto.checked=localStorage.getItem(key)!=='off';
 auto.onchange=()=>localStorage.setItem(key,auto.checked?'on':'off');
 if(!info.smoke)setTimeout(()=>{if(auto.checked&&!release)check()},3500);
}