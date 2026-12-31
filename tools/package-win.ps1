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
$ultimateFiles=@('ultimate-assets.js','ultimate-air-mounts.js','ultimate-drone-rounds.js','leviathan-damage.js','structure-occlusion.js','leviathan-layout.js','leviathan-wreck.js','tide-movement.js','ultimate-aegis-art.js','ultimate-rules.js','ultimates.js','ultimate-ground.js','ultimate-ground-art.js','ultimate-air.js','ultimate-air-defense.js','ultimate-air-shared.js','ultimate-air-swarm.js','ultimate-air-art.js','ultimate-aegis-art.js','ultimate-air-sprites.js','ultimate-overlay.js','ultimate-ui.js','ultimate-ui.css','ultimate-audio.js')
$required+=$ultimateFiles
foreach($sprite in 'leviathan','b2','c130j','drone'){ $required+="assets/ultimate/$sprite.png" }
foreach($key in 'rolling','leviathan','aegis','swarm','tide'){
 $required+=@("assets/ultimate/$key.mp3","assets/ultimate/$key-alert.wav")
}
$required+=@('assets/ultimate/tide-final.wav','assets/ultimate/last.mp3')
$monsterHitFiles=@('monster-silhouette.js','monster-silhouette-data.js')
$hordeHudFiles=@('update-ui.js','horde-defense-ui.js','horde-siege.js','horde-waves.js','horde-siege-art.js','battle-render-cache.js','combat-grid.js')
$required += $hordeHudFiles
$armorMapFiles=@('armor-canal-map.js','armor-quarry-map.js','canal-relay.js')
$heavyWeaponFiles=@('heavy-rpg.js','heavy-weapon-art.js')
$trainingAndReportFiles=@('bradley-cannon.js','training-art.js','training-art-yard.js','training-ui.js','training-ui.css','training-drills.js','training-range.js','battle-report.js','battle-report-ui.js')
$required += @('assets/banner-infantry.png','assets/banner-infantry.json')
foreach($sprite in 'rifle','heavy','flame','rocket','pk','runner','hyena','iron','convoy','truck','mist'){
 $required += "assets/banner/$sprite.png"
}
$frontlineFiles=@('runner-dive.js','truck-debris.js','banner-rules.js','banner-support.js','banner-vehicles.js','hyena-mount.js','banner-art.js','grenade-art.js','transport-art.js','breakthrough.js','breakthrough-maps.js','breakthrough-ai.js','breakthrough-ui.js','breakthrough-support.js','breakthrough-art.js','breakthrough.css','veterancy.js','veterancy-ui.js','veterancy-art.js','veterancy.css','air-recon.js','light-settings.js','light-preview.js','battle-lighting.js','field-logistics.js','field-logistics-ui.js','field-logistics.css','operations.js','frontline-control.js','squad-roles.js','field-effects.js','field-art.js','tactical-map.js','deployment-ui.js','field-ui.js','frontline.css','scene-plan.js','scene-weather.js','scene-state.js','scene-draw.js','scene-chart.js','scene-rim.js','scene-floor.js','scene-foundations.js','scene-architecture.js','collapse-art.js','collapse-motion.js','collapse-audio.js','smoke-art.js','scene-life.js','scene-bases.js','scene-audio.js')
$frontlineFiles += @('armor-systems.js','battle-archive.js','field-command.css','field-debris-art.js','field-debris.js','field-hub.js','field-panels.js','field-record.js','front-art.js','front-director.js','front-map.js','infantry-pressure.js','match-options.js','platoons.js','prone-art.js','record-room.js','support-plan.js','pointer-input.js')
$required += $frontlineFiles + @('desktop/playtest290.cjs','desktop/playtest291.cjs','desktop/playtest292.cjs','desktop/playtest293.cjs','desktop/playtest294.cjs','desktop/playtest295.cjs','desktop/playtest296.cjs','desktop/playtest297.cjs','desktop/playtest298.cjs','desktop/playtest299.cjs','desktop/playtest300.cjs','desktop/playtest301.cjs','desktop/playtest302.cjs','desktop/playtest303.cjs','desktop/playtest304.cjs','desktop/playtest306.cjs','desktop/playtest307.cjs','desktop/playtest308.cjs','desktop/playtest309.cjs','desktop/playtest310.cjs','desktop/playtest311.cjs','desktop/playtest312.cjs','desktop/playtest313.cjs','desktop/playtest314.cjs','desktop/playtest315.cjs','desktop/playtest316.cjs','desktop/playtest320.cjs','desktop/updater.cjs','desktop/install.cjs','desktop/InstallUpdate.cs','assets/support-radio/manifest.json','assets/audio/menu.wav','assets/audio/victory.wav','assets/audio/defeat.wav','assets/audio/ceasefire.wav','assets/audio/bannerRunnerBlast.wav','assets/audio/bannerTruckBlast.wav')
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
foreach($relative in ($monsterHitFiles + $armorMapFiles + $heavyWeaponFiles + $ultimateFiles)){Copy-Item -LiteralPath (Join-Path $projectRoot $relative) -Destination (Join-Path $appRoot $relative) -Force}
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
$unwanted=Get-ChildItem -LiteralPath (Join-Path $appRoot 'desktop') -File | Where-Object {$_.Name -notin @('main.cjs','preload.cjs','playtest290.cjs','playtest291.cjs','playtest292.cjs','playtest293.cjs','playtest294.cjs','playtest295.cjs','playtest296.cjs','playtest297.cjs','playtest298.cjs','playtest299.cjs','playtest300.cjs','playtest301.cjs','playtest302.cjs','playtest303.cjs','playtest304.cjs','playtest306.cjs','playtest307.cjs','playtest308.cjs','playtest309.cjs','playtest310.cjs','playtest311.cjs','playtest312.cjs','playtest313.cjs','playtest314.cjs','playtest315.cjs','playtest316.cjs','playtest320.cjs','updater.cjs','install.cjs')}
foreach($item in $unwanted){Remove-Item -LiteralPath $item.FullName}
$framework=Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319'
$compiler=Join-Path $framework 'csc.exe'
$installer=Join-Path $appRoot 'desktop/InstallUpdate.exe'
& $compiler /nologo /target:winexe /platform:x64 /optimize+ ('/out:'+$installer) ('/reference:'+$framework+'/System.IO.Compression.dll') ('/reference:'+$framework+'/System.Windows.Forms.dll') (Join-Path $projectRoot 'desktop/InstallUpdate.cs')
if($LASTEXITCODE -ne 0){throw 'Update helper build failed'}
$appFiles=Get-ChildItem -LiteralPath $appRoot -Recurse -File
if($appFiles | Where-Object {$_.Extension -eq '.swf' -or $_.FullName -match 'web-v36|FFDec|_decompiled|assets[\\/]raw'}){throw 'Forbidden original assets or build inputs found in output'}
$note=@'
铁锈前线 · 像素版 v3.22 · 三路强袭
按 B 调整战术支援预留，按 L 调整战地后勤预留。后勤默认预留 5000 分，手动呼叫可使用预留。
怪物守塔从第 90 秒开始投石。看地图上的提前预警，集中火力打断投石，优先封堵沙袋缺口。
火线指挥

启动「铁锈前线.exe」。在作战部署选择模式、阵营、地图和天气。训练场可以练习换装和接管载具。

步兵用 WASD 移动，Shift 冲刺，C 蹲下，Z 卧倒。鼠标瞄准，左键开火。R 换弹，空格近战，G 投掷，H 自疗，E 救援，F 互动。
点击己方单位接管。短按 Tab 观战，长按 Tab 打开战术地图。滚轮缩放，右键拖动画面。F8 切换电影视角。
按 Ctrl 拖框选兵，Ctrl + 1 至 5 保存编队，按对应数字选择，双击定位，0 清空。按住 Q 调出指挥轮盘。
在战术地图下达压制、护卫、掩护撤退等命令。按 Shift 追加。B 调用支援或调整策略，L 打开战地后勤。
装甲冲突与怪物守塔在部署页选择阵营专属、经典核武或禁用。专属终极支援开局 180 秒后解锁。
装甲冲突中终极支援不限次数，保留开局等待、积分、冷却和同场限制。天穹堡垒的护盾持续 50 秒，吸收量无上限。
按 B 可直接呼叫滚雷或蜂群。黑潮指定主攻路后 120 人同时冲锋。天穹可手动反击，点击利维坦可接管。
部署页进入射击训练场。点击左上角训练设置可换课目、阵营、装备、靶距与移动速度，V 切换受击诊断。
60 秒挑战首次开火计时。自由练习用 B 试用支援，补给按钮清除冷却。按 M 返回部署。
注意装甲部件图。受损时脱离交火，等待自动抢修，也可以靠近工兵或返回补给点。
Esc 或 P 暂停，M 打开部署。指挥中心可改键、调整下一场战局的规则、查看生涯、续玩或观看上一场回放。

正式战局每 30 秒自动存档，暂停也会保存。本机保留一个续玩档和最近一场已结束的回放，适用于同版游戏。
设置保存在当前用户 AppData\Roaming\RustlinePixel 下。游戏可离线游玩，在线更新需联网。
分享或使用一键更新时请下载正式便携版，解压至可写文件夹后运行「铁锈前线_像素版.exe」。
本程序为本地制作的未签名应用。完整操作说明见「战地手册」和 resources\app\README.md。
更新记录见 https://github.com/zihaoc689-maker/Rustline/releases
'@
[IO.File]::WriteAllText((Join-Path $outputRoot '开始游戏.txt'),$note,[Text.UTF8Encoding]::new($true))
$checks=[ordered]@{}
foreach($file in $appFiles){$relative=$file.FullName.Substring($appRoot.Length+1).Replace('\','/');$checks[$relative]=(Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()}
$verification=[ordered]@{product='铁锈前线';format='Portable Windows desktop folder';builtAt=(Get-Date).ToString('o');architecture='x64';electronVersion=$runtimeVersion;runtimeZipSHA256=(Get-FileHash -LiteralPath $ElectronZip -Algorithm SHA256).Hash.ToLowerInvariant();executable=$exe;exeSHA256=(Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant();requiresExternalNode=$false;requiresExternalBrowser=$false;offline=$true;files=$checks;smoke='pending'}
$verification | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $projectRoot 'desktop/verification.json') -Encoding utf8
Write-Output "Packaged: $exe"
Write-Output "Electron runtime: $runtimeVersion"
Write-Output "App files: $($appFiles.Count)"
