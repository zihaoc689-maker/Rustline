param([switch]$SkipDirectoryBuild)
$ErrorActionPreference='Stop'
$projectRoot=Split-Path $PSScriptRoot -Parent
$workspaceRoot=Split-Path $projectRoot -Parent
if(-not $SkipDirectoryBuild){& (Join-Path $PSScriptRoot 'package-win.ps1')}
$folder=Join-Path $workspaceRoot '铁锈前线_像素版'
$buildDir=Join-Path $workspaceRoot '_build/rustline-portable'
New-Item -ItemType Directory -Force -Path $buildDir | Out-Null
$payload=Join-Path $buildDir ('payload-'+(Get-Date -Format 'yyyyMMddHHmmss')+'.zip')
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($folder,$payload,[IO.Compression.CompressionLevel]::Optimal,$false)
$hash=(Get-FileHash -LiteralPath $payload -Algorithm SHA256).Hash.ToLowerInvariant()
$launcherTemplate=[IO.File]::ReadAllText((Join-Path $projectRoot 'desktop/PortableLauncher.cs'))
$packageVersion=(Get-Content -LiteralPath (Join-Path $projectRoot 'package.json') -Raw -Encoding utf8|ConvertFrom-Json).version
$launcherTemplate=$launcherTemplate.Replace('__FILE_VERSION__',($packageVersion+'.0'))
$launcherSource=Join-Path $buildDir 'PortableLauncher.cs'
[IO.File]::WriteAllText($launcherSource,$launcherTemplate.Replace('__BUILD_ID__',$hash.Substring(0,20)),[Text.UTF8Encoding]::new($true))
$framework=Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319'
$csc=Join-Path $framework 'csc.exe'
if(-not (Test-Path -LiteralPath $csc)){$framework=Join-Path $env:WINDIR 'Microsoft.NET/Framework/v4.0.30319';$csc=Join-Path $framework 'csc.exe'}
if(-not (Test-Path -LiteralPath $csc)){throw 'Windows .NET Framework C# compiler missing'}
$output=Join-Path $workspaceRoot '铁锈前线_像素版.exe'
$cscArgs=@('/nologo','/target:winexe','/platform:x64','/optimize+',('/out:'+$output),('/resource:'+$payload+',RustlinePayload'),('/reference:'+ $framework+'/System.Windows.Forms.dll'),('/reference:'+ $framework+'/System.Drawing.dll'),('/reference:'+ $framework+'/System.IO.Compression.dll'),('/reference:'+ $framework+'/System.IO.Compression.FileSystem.dll'),$launcherSource)
$icon=Join-Path $projectRoot 'assets/icon.ico'
if(Test-Path -LiteralPath $icon){$cscArgs=@('/win32icon:'+$icon)+$cscArgs}
& $csc @cscArgs
if($LASTEXITCODE -ne 0){throw 'Portable launcher compile failed'}
$record=[ordered]@{product='铁锈前线';format='Single-file portable EXE';builtAt=(Get-Date).ToString('o');executable=$output;bytes=(Get-Item -LiteralPath $output).Length;sha256=(Get-FileHash -LiteralPath $output -Algorithm SHA256).Hash.ToLowerInvariant();payloadSHA256=$hash;cacheDirectory=('%LOCALAPPDATA%/RustlinePixel/build-'+$hash.Substring(0,20));requiresExternalNode=$false;requiresExternalBrowser=$false;requiresAdmin=$false;smoke='pending'}
$record|ConvertTo-Json -Depth 4|Set-Content -LiteralPath (Join-Path $projectRoot 'desktop/portable-verification.json') -Encoding utf8
Write-Output "Portable EXE: $output"
Write-Output "Bytes: $($record.bytes)"
