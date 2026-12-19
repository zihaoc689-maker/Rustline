using System;
using System.IO;
using System.Linq;
using System.IO.Compression;
using System.Diagnostics;
using System.Threading;
using System.Security.Cryptography;
using System.Windows.Forms;

// A separate process keeps the entry point replaceable after Electron exits.
internal static class InstallUpdate {
 const string Entry = "铁锈前线_像素版.exe";
 static string folder, target, staged, backup, token, version, original;
 static bool committed, replaced;
 static string Job(string file){ return Path.Combine(folder,file); }
 static string Hash(Stream stream){
  using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
 }
 static string HashFile(string file){ using(var input=File.OpenRead(file))return Hash(input); }
 static void Remove(string file){ try{ File.Delete(file); }catch{} }
 static void Require(bool ok){ if(!ok)throw new InvalidDataException(); }
 static void Prepare(string zipPath,string expected){
  using(var source=File.OpenRead(zipPath)){
   Require(Hash(source)==expected);
   source.Position=0;
   using(var zip=new ZipArchive(source,ZipArchiveMode.Read)){
    // Do not expand arbitrary paths, dependencies or scripts from the release.
    var exe=zip.Entries.Single(e=>e.FullName==Entry);
    Require(exe.Length>0 && exe.Length<=1073741824L);
    using(var input=exe.Open())
    using(var output=new FileStream(staged,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
     byte[] buf=new byte[131072];int count;
     while((count=input.Read(buf,0,buf.Length))!=0){
      Require(output.Position+count<=exe.Length);
      output.Write(buf,0,count);
     }
     Require(output.Position==exe.Length);
     output.Flush(true);
    }
   }
  }
  var meta=FileVersionInfo.GetVersionInfo(staged);
  Require(meta.ProductName=="RustlinePixel" && meta.FileVersion==version+".0");
 }
 static void Start(bool verify){
  var info=new ProcessStartInfo(target){WorkingDirectory=Path.GetDirectoryName(target),UseShellExecute=false};
  info.EnvironmentVariables.Remove("RUSTLINE_PORTABLE");
  info.EnvironmentVariables.Remove("RUSTLINE_UPDATE_ID");
  if(verify)info.EnvironmentVariables["RUSTLINE_UPDATE_ID"]=token;
  using(var launched=Process.Start(info)){
   if(!verify)return;
   // The portable launcher exits as soon as the actual game has been started.
   var elapsed=Stopwatch.StartNew();
   while(elapsed.Elapsed.TotalSeconds<120){
    if(File.Exists(Job("ready")) && File.ReadAllText(Job("ready"))==version)return;
    if(launched.HasExited && launched.ExitCode!=0)break;
    if(File.Exists(Job("failed")))break;
    Thread.Sleep(200);
   }
   throw new IOException("新版未能完成启动。");
  }
 }
 static void Apply(Process parent,string archive,string digest){
  Require(!parent.HasExited && HashFile(target)==original);
  Require((File.GetAttributes(target)&(FileAttributes.ReparsePoint|FileAttributes.ReadOnly))==0);
  Require(String.Equals(parent.MainModule.FileName,target,StringComparison.OrdinalIgnoreCase) ||
   FileVersionInfo.GetVersionInfo(target).ProductName=="RustlinePixel");
  Prepare(archive,digest);
  string verified=HashFile(staged);
  File.WriteAllText(Job("prepared"),"ok");
  var clock=Stopwatch.StartNew();
  while(!File.Exists(Job("apply"))){
   if(parent.HasExited||clock.Elapsed.TotalSeconds>30)return;
   Thread.Sleep(100);
  }
  if(!parent.WaitForExit(30000))return;
  committed=true;
  Require(HashFile(target)==original && HashFile(staged)==verified);
  for(int i=0;;i++){
   try{ File.Replace(staged,target,backup);replaced=true;break; }
   catch(IOException){ if(i>=20||File.Exists(backup))throw; Thread.Sleep(250); }
  }
  Start(true);
  Remove(backup);
 }
 [STAThread]
 static int Main(string[] args){
  if(args.Length!=6)return 2;
  token=Guid.ParseExact(args[0],"N").ToString("N");
  folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"RustlinePixel","updates",token);
  target=Path.GetFullPath(args[2]);
  if(!target.EndsWith(".exe",StringComparison.OrdinalIgnoreCase)||!Directory.Exists(folder))return 2;
  staged=target+"."+token+".new";
  backup=target+"."+token+".bak";
  version=Version.Parse(args[4]).ToString(3);
  original=args[5];
  string archive=Job("release.zip");
  try{
   using(var parent=Process.GetProcessById(Int32.Parse(args[1])))Apply(parent,archive,args[3]);
   return 0;
  }catch(Exception ex){
   if(!committed){
    File.WriteAllText(Job("error"),ex is InvalidDataException || ex is InvalidOperationException?"integrity":"disk");
   }else{
    try{
     if(replaced)File.Replace(backup,target,null);
     if(HashFile(target)!=original)throw new IOException();
     Start(false);
     MessageBox.Show("更新未完成，已重新启动原版本。请稍后重试。","铁锈前线");
    }catch{
     MessageBox.Show("无法自动重启，请检查游戏目录。"+(File.Exists(backup)?"\n原版备份位于 "+backup:""),"铁锈前线");
    }
   }
   return 1;
  }finally{
   Remove(staged);
   if(committed){
    foreach(string name in new[]{"release.zip","prepared","apply","ready","failed"})Remove(Job(name));
    try{Directory.Delete(folder);}catch{}
   }
  }
 }
}