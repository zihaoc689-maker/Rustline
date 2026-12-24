param([string]$ElectronZip,[switch]$SkipSmoke)
$ErrorActionPreference='Stop'
$projectRoot=Split-Path $PSScriptRoot -Parent
$workspaceRoot=Split-Path $projectRoot -Parent
$outputRoot=Join-Path $workspaceRoot '铁锈前线_像素版'
$runtimeRoot=Join-Path $workspaceRoot '_build/rustline-electron-runtime'
if(-not $ElectronZip){
 $cacheRoot=Join-Path $env:LOCALAPPDATA 'electron/Cache'
 $ElectronZip=Get-ChildItem -LiteralPath $cacheRoot -Recurse -Filter 'electron-v45.0.0-win32-x64.zip' -File -ErrorAction SilentlyContinue | Select-Object -ExpandProperty FullName -First 1
 if(-not $ElectronZip){$ElectronZip=Get-ChildItem -LiteralPath $cacheRoot -Recurse -Filter 'electron-v*-win32-x64.zip' -File | Sort-Object LastWriteTime -Descending | Select-Object -ExpandProperty FullName -First 1}
}
if(-not $ElectronZip -or -not (Test-Path -LiteralPath $ElectronZip)){throw 'Electron Windows x64 ZIP missing. Supply -ElectronZip with a downloaded official runtime.'}
$required=@('index.html','app.js','game-modes.js','monster-horde.js','monster-boss-art.js','air-support.js','pacific-support.js','wz10-support.js','pacific-vehicle-art.js','pacific-ground-art.js','reference-vehicle-layout.js','reference-vehicle-art.js','reference-tank-sprites.js','reference-ifv-sprites.js','ztz100-passives.js','typhoon-cluster.js','aircraft-art.js','aircraft-trail-art.js','reference-aircraft-layout.js','reference-aircraft-art.js','factions.js','faction-support.js','faction-support-art.js','tank-side-art.js','ifv-side-art.js','engine.js','catalog.js','arsenal.js','tactical-support.js','tank-support.js','tank-ai-position.js','tank-ai-fire.js','battle-rules.js','battlefields.js','terrain-navigation.js','tactics.js','fortifications.js','field-support.js','cover-tactics.js','ballistics.js','infantry-silhouette.js','infantry-silhouette-data.js','scenery.js','battlefield-art.js','vehicle-art.js','vehicle-motion.js','ground-vehicle-collision.js','ground-vehicle-contours.js','ground-vehicle-shadow.js','vehicle-passive-art.js','vehicle-aim.js','renderer.js','audio.js','music.js','radio.js','missile-support.js','missile-art.js','bradley-missiles.js','nuclear-support.js','nuclear-art.js','nuclear-plume.js','incendiary-support.js','incendiary-art.js','thermobaric-art.js','missile-smoke.js','nuclear-warning.js','support-notices.js','style.css','package.json','desktop/main.cjs','desktop/preload.cjs','assets/monster-v175.png','assets/pacific-infantry.json','assets/pacific-infantry.png','assets/pacific-ztz100.png','assets/pacific-zbl.png','assets/pacific-wz10.png')
$monsterHitFiles=@('monster-silhouette.js','monster-silhouette-data.js')
$hordeHudFiles=@('update-ui.js','horde-defense-ui.js','horde-siege.js','horde-waves.js','horde-siege-art.js','battle-render-cache.js','combat-grid.js')
$required += $hordeHudFiles
$armorMapFiles=@('armor-canal-map.js','armor-quarry-map.js','canal-relay.js')
$heavyWeaponFiles=@('heavy-rpg.js','heavy-weapon-art.js')
$trainingAndReportFiles=@('training-range.js','battle-report.js','battle-report-ui.js')
$required += @('assets/banner-infantry.png','assets/banner-infantry.json')
foreach($sprite in 'rifle','heavy','flame','rocket','pk','runner','hyena','iron','convoy','truck','mist'){
 $required += "assets/banner/$sprite.png"
}
$frontlineFiles=@('runner-dive.js','truck-debris.js','banner-rules.js','banner-support.js','banner-vehicles.js','hyena-mount.js','banner-art.js','grenade-art.js','transport-art.js','breakthrough.js','breakthrough-maps.js','breakthrough-ai.js','breakthrough-ui.js','breakthrough-support.js','breakthrough-art.js','breakthrough.css','veterancy.js','veterancy-ui.js','veterancy-art.js','veterancy.css','air-recon.js','light-settings.js','light-preview.js','battle-lighting.js','field-logistics.js','field-logistics-ui.js','field-logistics.css','operations.js','frontline-control.js','squad-roles.js','field-effects.js','field-art.js','tactical-map.js','deployment-ui.js','field-ui.js','frontline.css','scene-plan.js','scene-weather.js','scene-state.js','scene-draw.js','scene-chart.js','scene-rim.js','scene-floor.js','scene-foundations.js','scene-architecture.js','collapse-art.js','collapse-motion.js','collapse-audio.js','smoke-art.js','scene-life.js','scene-bases.js','scene-audio.js')
$required += $frontlineFiles + @('desktop/playtest290.cjs','desktop/playtest291.cjs','desktop/playtest292.cjs','desktop/playtest293.cjs','desktop/playtest294.cjs','desktop/playtest295.cjs','desktop/playtest296.cjs','desktop/playtest297.cjs','desktop/playtest298.cjs','desktop/playtest299.cjs','desktop/playtest300.cjs','desktop/playtest301.cjs','desktop/playtest302.cjs','desktop/playtest303.cjs','desktop/playtest304.cjs','desktop/playtest306.cjs','desktop/playtest307.cjs','desktop/playtest308.cjs','desktop/playtest309.cjs','desktop/playtest310.cjs','desktop/playtest311.cjs','desktop/playtest312.cjs','desktop/playtest313.cjs','desktop/playtest314.cjs','desktop/playtest315.cjs','desktop/updater.cjs','desktop/install.cjs','desktop/InstallUpdate.cs','assets/support-radio/manifest.json','assets/audio/menu.wav','assets/audio/victory.wav','assets/audio/defeat.wav','assets/audio/ceasefire.wav','assets/audio/bannerRunnerBlast.wav','assets/audio/bannerTruckBlast.wav')
$required += $trainingAndReportFiles
$required += $monsterHitFiles + $armorMapFiles + $heavyWeaponFiles
$required += @('a10','f4e','su25','su34','typhoon','rafale' | ForEach-Object { "assets/reference-aircraft/$_.png" })
foreach($region in 'eu','ru','wp','bb'){
 foreach($kind in 'armor','tank','a10','missile','incendiary','steelFlood'){$required += "assets/support-radio/$region-$kind.mp3"}
}
foreach($relative in $required){if(-not (Test-Path -LiteralPath (Join-Path $projectRoot $relative))){throw "Missing application file: $relative"}}
New-Item -ItemType Directory -Force -Path $runtimeRoot,$outputRoot | Out-Null
if(-not (Test-Path -LiteralPath (Join-Path $runtimeRoot 'electron.exe'))){Expand-Archive -LiteralPath $ElectronZip -DestinationPath $runtimeRoot}
$runtimeVersion=(Get-Content -LiteralPath (Join-Path $runtimeRoot 'version') -Raw).Trim()
foreach($entry in Get-ChildItem -LiteralPath $runtimeRoot -Force){Copy-Item -LiteralPath $entry.FullName -Destination $outputRoot -Recurse -Force}
$exe=Join-Path $outputRoot '铁锈前线.exe'
Copy-Item -LiteralPath (Join-Path $outputRoot 'electron.exe') -Destination $exe -Force
Remove-Item -LiteralPath (Join-Path $outputRoot 'electron.exe')
$appRoot=Join-Path $outputRoot 'resources/app'
New-Item -ItemType Directory -Force -Path $appRoot | Out-Null
foreach($relative in @('index.html','app.js','game-modes.js','monster-horde.js','monster-boss-art.js','air-support.js','pacific-support.js','wz10-support.js','pacific-vehicle-art.js','pacific-ground-art.js','reference-vehicle-layout.js','reference-vehicle-art.js','reference-tank-sprites.js','reference-ifv-sprites.js','ztz100-passives.js','typhoon-cluster.js','aircraft-art.js','aircraft-trail-art.js','reference-aircraft-layout.js','reference-aircraft-art.js','factions.js','faction-support.js','faction-support-art.js','tank-side-art.js','ifv-side-art.js','engine.js','catalog.js','arsenal.js','tactical-support.js','tank-support.js','tank-ai-position.js','tank-ai-fire.js','battle-rules.js','battlefields.js','terrain-navigation.js','tactics.js','fortifications.js','field-support.js','cover-tactics.js','ballistics.js','infantry-silhouette.js','infantry-silhouette-data.js','scenery.js','battlefield-art.js','vehicle-art.js','vehicle-motion.js','ground-vehicle-collision.js','ground-vehicle-contours.js','ground-vehicle-shadow.js','vehicle-passive-art.js','vehicle-aim.js','renderer.js','audio.js','music.js','radio.js','missile-support.js','missile-art.js','bradley-missiles.js','nuclear-support.js','nuclear-art.js','nuclear-plume.js','incendiary-support.js','incendiary-art.js','thermobaric-art.js','missile-smoke.js','nuclear-warning.js','support-notices.js','style.css','package.json','README.md','RULES.md','CHANGELOG.md','ART_DIRECTION.md','rules-baseline.json','provenance.json')){
 $source=Join-Path $projectRoot $relative
 if($relative -eq 'README.md' -and (Test-Path -LiteralPath (Join-Path $projectRoot 'docs/GUIDE.md'))){
  $source=Join-Path $projectRoot 'docs/GUIDE.md'
 }
 if(Test-Path -LiteralPath $source){Copy-Item -LiteralPath $source -Destination (Join-Path $appRoot $relative) -Force}
}
foreach($relative in ($monsterHitFiles + $armorMapFiles + $heavyWeaponFiles)){Copy-Item -LiteralPath (Join-Path $projectRoot $relative) -Destination (Join-Path $appRoot $relative) -Force}
foreach($relative in ($trainingAndReportFiles + $frontlineFiles)){Copy-Item -LiteralPath (Join-Path $projectRoot $relative) -Destination (Join-Path $appRoot $relative) -Force}
$assetRoot=Join-Path $appRoot 'assets'
foreach($relative in $hordeHudFiles){Copy-Item -LiteralPath (Join-Path $projectRoot $relative) -Destination (Join-Path $appRoot $relative) -Force}
New-Item -ItemType Directory -Force -Path $assetRoot | Out-Null
foreach($asset in Get-ChildItem -LiteralPath (Join-Path $projectRoot 'assets') -Force){
 if($asset.Name -ne 'vehicles'){Copy-Item -LiteralPath $asset.FullName -Destination $assetRoot -Recurse -Force}
}
Copy-Item -LiteralPath (Join-Path $projectRoot 'desktop') -Destination $appRoot -Recurse -Force
$oldSpriteModule=Join-Path $appRoot 'vehicle-sprites.js'
if(Test-Path -LiteralPath $oldSpriteModule){Remove-Item -LiteralPath $oldSpriteModule}
$oldVehicleAssets=Join-Path $assetRoot 'vehicles'
if(Test-Path -LiteralPath $oldVehicleAssets){
 foreach($oldName in @('abrams-v117.png','bradley-v117.png','creation-v117.json','manifest-v117.json')){
  $oldFile=Join-Path $oldVehicleAssets $oldName
  if(Test-Path -LiteralPath $oldFile){Remove-Item -LiteralPath $oldFile}
 }
 if(@(Get-ChildItem -LiteralPath $oldVehicleAssets -Force).Count -ne 0){throw 'Unexpected files in retired vehicle payload directory'}
 Remove-Item -LiteralPath $oldVehicleAssets
}
foreach($removed in @('heal.wav','death.wav','reload.wav','reload_single.wav','reload_break.wav','reload_magazine.wav','reload_belt.wav','reload_drum.wav')){$removedSound=Join-Path $appRoot ('assets/audio/'+$removed);if(Test-Path -LiteralPath $removedSound){Remove-Item -LiteralPath $removedSound}}
$unwanted=Get-ChildItem -LiteralPath (Join-Path $appRoot 'desktop') -File | Where-Object {$_.Name -notin @('main.cjs','preload.cjs','playtest290.cjs','playtest291.cjs','playtest292.cjs','playtest293.cjs','playtest294.cjs','playtest295.cjs','playtest296.cjs','playtest297.cjs','playtest298.cjs','playtest299.cjs','playtest300.cjs','playtest301.cjs','playtest302.cjs','playtest303.cjs','playtest304.cjs','playtest306.cjs','playtest307.cjs','playtest308.cjs','playtest309.cjs','playtest310.cjs','playtest311.cjs','playtest312.cjs','playtest313.cjs','playtest314.cjs','playtest315.cjs','updater.cjs','install.cjs')}
foreach($item in $unwanted){Remove-Item -LiteralPath $item.FullName}
$framework=Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319'
$compiler=Join-Path $framework 'csc.exe'
$installer=Join-Path $appRoot 'desktop/InstallUpdate.exe'
& $compiler /nologo /target:winexe /platform:x64 /optimize+ ('/out:'+$installer) ('/reference:'+$framework+'/System.IO.Compression.dll') ('/reference:'+$framework+'/System.Windows.Forms.dll') (Join-Path $projectRoot 'desktop/InstallUpdate.cs')
if($LASTEXITCODE -ne 0){throw 'Update helper build failed'}
$appFiles=Get-ChildItem -LiteralPath $appRoot -Recurse -File
if($appFiles | Where-Object {$_.Extension -eq '.swf' -or $_.FullName -match 'web-v36|FFDec|_decompiled|assets[\\/]raw'}){throw 'Forbidden original assets or build inputs found in output'}
$note=@'
铁锈前线 · 像素版 v3.15

断旗毒雾封锁与短停压制
毒雾轰击持续 15 秒，雾墙宽 1200，纵贯全图。敌军在雾内完全丧失视野。离开雾墙或雾墙消散后，视野会在 2 秒内由近及远恢复。
鬣狗重机枪弹速从每秒 3125 提升到 4000，停车触发短停压制时车顶显示金色连弹徽标。
按 B 呼叫亡命冲锋或死亡快车，基础冷却分别为 35 秒和 60 秒。点击突击手或快车接管，用 WASD 移动，按住鼠标左键 0.6 秒引爆，提前松开取消。
接管突击手时，按空格朝鼠标所在的地面位置飞扑并引爆，最远 240 个游戏单位。轻按 Tab 交还 AI。接管期间靠近敌人不会自动引爆，被击毁仍会引爆。
所有阵营坦克主炮对载具伤害提高 50%，对普通步兵和重甲兵伤害降低 50%。对怪物和掩体的伤害不变。

双击 铁锈前线.exe 启动，无需安装 Node.js、Flash 或浏览器。
请保留本文件夹内全部文件，不能单独移动主程序 EXE。
支持 Windows 10 / 11 x64，无需管理员权限。

本版重点
在「作战部署」选择断旗，装甲冲突常规名额为 4 辆铁棺和 5 辆鬣狗。鬣狗的车载机枪整体俯仰，射手跟随握把。
按 B 点击亡命冲锋或死亡快车即可出动。8 名突击手分路追击，快车优先追击装甲。
毒雾轰击只需选择横向位置。雾内敌方武器散布增至 3.5 倍，离开即恢复精度。毒雾黏附持续 4 秒，敌方载具承伤增加 100%。友军不受影响。
装甲冲突中按 B 呼叫亡命冲锋、鬣狗、铁棺、死亡快车、毒雾轰击和废铁洪流。突击手、快车、鬣狗和铁棺均可接管。
怪物守塔可将断旗编入任意一路。突破战沿用分阶段解锁规则。
断旗仅在支援入场时播报，普通士兵、重甲兵和常规补员没有语音。一支车队只播报一次。
装甲冲突保留前线封锁。主力退守沙袋并失去中场优势时，8 秒预警，累计满 18 秒后战果积分减半，对方每 5 秒额外获得 50 分。
长按 Q 选择冲锋，派足够步兵越过沙袋线并保持 3 秒即可解除。按 B 查看当前分值，战地手册「地图与气象」内有完整规则。
部署页选择「检查更新」，发现新版后可一键更新并重启。程序校验下载包并保留玩家设置。请使用可写的本地游戏目录。
五阵营支援均有电台语音。在声音设置中可调节语音音量。
怪物守塔「三路破围」分阶段从上路、东侧、下路压进。提前 10 秒看小地图，按住 Tab 可查看战术地图。
条纹重甲怪两击可破开一段沙袋。疾袭者会从缺口冲塔，第一击造成 600 点伤害。
泰坦举石 3 秒，集火打掉其最大生命的 30% 可打断投石，防止信号塔损失 5,000 点耐久。
守满 15 分钟后，歼灭裂城巨兽和余敌。巨兽每次举石 4 秒，打掉其最大生命的 5% 即可打断，避免 8,000 点塔伤。
装甲冲突与怪物守塔已优化大场面的索敌、寻路、绘制与尸体管理。

操作要点
五个阵营的步兵和重甲兵使用新的像素造型。按 H 使用医疗包，靠近倒地队友按 E 施救，按 G 朝鼠标指向投雷。
友军枪弹或炮弹直击敌方单位时，全队可看到该目标 3 秒。再次直击刷新计时。爆炸波及的其他单位不会因此暴露。
手雷爆炸新增破片和扬尘。载具炮弹在飞行中逐渐拉出尾迹，命中后自然消散。
突破战中，蓝方先后突破 A、B 两道防线，再爆破指挥中心。每道防线内可自由选择先攻目标。
步兵或重甲兵进入目标圈，按住 F 安放炸药 3 秒或拆弹 4 秒。炸药 20 秒后引爆。倒地或松开会中断操作。
消灭敌军可获得单位经验。鼠标悬停在左下角经验条上可查看晋升门槛、属性和王牌能力。
友军战机和武直经过时，航线两侧各 420 单位和打击区域共享视野，经过后保留 4 秒。
在「光效亮度」可单独调整战机防撞灯、车灯、火光、曳光等 15 项亮度，即时预览并自动保存。
在「设置 → 场景互动」可开启动态天气。每隔 3 分钟，天气将在 18 秒内逐渐变化。

WASD / 方向键移动，C / Ctrl 蹲伏，鼠标瞄准和左键射击。
长按 Q 选择指令。坚守、集火、转移、救援需再点选目标。
长按 Tab 查看战术地图。右键框定受令区域，左键指定目标。短按 Tab 观战或交还 AI。
B 打开战术支援。L 打开战地后勤，开局满 5 分钟可调度，能提前设置自主呼叫。
后勤与支援共用积分。后勤 AI 至少保留 3,000 分，手动调度可以使用预留积分。
M 返回作战部署。Esc 进入暂停菜单，调整音效、画质和光效亮度。F11 切换全屏。
主菜单的战地手册介绍增援兵种、天气、前线设施、守塔强化和场景互动。
设置中的场景互动可开启建筑倒塌、泥泞减速、动态天气与昼夜交替，下一局生效。
画面与性能可调整场景质量、环境动画和遮挡淡化，环境音量可在声音与音乐中独立调整。
夜间、黄昏、雾、沙尘和大雨中，地面载具自动开灯。灯光、曳光和火光不改变侦察距离。
设置保存在当前用户 AppData\Roaming\RustlinePixel。

本程序为本地制作的未签名应用，未接入任何在线账号或付费服务。
'@
[IO.File]::WriteAllText((Join-Path $outputRoot '开始游戏.txt'),$note,[Text.UTF8Encoding]::new($true))
$checks=[ordered]@{}
foreach($file in $appFiles){$relative=$file.FullName.Substring($appRoot.Length+1).Replace('\','/');$checks[$relative]=(Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()}
$verification=[ordered]@{product='铁锈前线';format='Portable Windows desktop folder';builtAt=(Get-Date).ToString('o');architecture='x64';electronVersion=$runtimeVersion;runtimeZipSHA256=(Get-FileHash -LiteralPath $ElectronZip -Algorithm SHA256).Hash.ToLowerInvariant();executable=$exe;exeSHA256=(Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant();requiresExternalNode=$false;requiresExternalBrowser=$false;offline=$true;files=$checks;smoke='pending'}
$verification | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $projectRoot 'desktop/verification.json') -Encoding utf8
Write-Output "Packaged: $exe"
Write-Output "Electron runtime: $runtimeVersion"
Write-Output "App files: $($appFiles.Count)"
