using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Drawing;
using System.Linq;
using System.Text;

[assembly:AssemblyProduct("RustlinePixel")]
[assembly:AssemblyFileVersion("__FILE_VERSION__")]
internal static class PortableLauncher {
 const string BuildId = "__BUILD_ID__";
 const string ProductName = "铁锈前线";
 [STAThread]
 static void Main(string[] args) {
  Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
  string cacheRoot=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"RustlinePixel");
  string target=Path.Combine(cacheRoot,"build-"+BuildId),exe=Path.Combine(target,"铁锈前线.exe");
  if(Ready(target,exe)){Launch(exe,target,args);return;}
  Color gold=Color.FromArgb(255,190,95),sky=Color.FromArgb(16,28,39);
  Form form=new Form {Text=ProductName+" · 准备游戏",ClientSize=new Size(472,166),StartPosition=FormStartPosition.CenterScreen,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,MinimizeBox=false,BackColor=sky,AutoScaleMode=AutoScaleMode.Dpi,AutoScaleDimensions=new SizeF(96,96)};
  if(args.Contains("--smoke-test")){form.ShowInTaskbar=false;form.Opacity=0;}
  Label title=new Label {Left=24,Top=20,Width=206,Height=39,ForeColor=Color.FromArgb(255,243,215),Text=ProductName,Font=new Font("Microsoft YaHei UI",19,FontStyle.Bold)};
  Label version=new Label {Left=246,Top=29,Width=196,Height=24,TextAlign=ContentAlignment.MiddleRight,ForeColor=gold,Text="R U S T L I N E   /   v3.07",Font=new Font("Segoe UI",10,FontStyle.Bold)};
  Label label=new Label {Left=26,Top=72,Width=350,Height=24,ForeColor=Color.FromArgb(191,213,222),Text="首次启动，正在解压本地游戏资源…",Font=new Font("Microsoft YaHei UI",10)};
  Label percentText=new Label {Left=372,Top=70,Width=70,Height=24,TextAlign=ContentAlignment.MiddleRight,ForeColor=gold,Text="0%",Font=new Font("Consolas",11,FontStyle.Bold)};
  Panel rail=new Panel {Left=28,Top=112,Width=414,Height=7,BackColor=Color.FromArgb(46,65,80)};
  Panel filled=new Panel {Left=0,Top=0,Width=0,Height=7,BackColor=gold};
  rail.Controls.Add(filled);
  form.Controls.AddRange(new Control[]{title,version,label,percentText,rail,new Panel{Dock=DockStyle.Top,Height=3,BackColor=gold}});
  bool prepared=false;
  form.FormClosing+=(sender,e)=>{if(!prepared)e.Cancel=true;};
  form.Shown+=(sender,e)=>Task.Run(()=>{
   try {
    Directory.CreateDirectory(cacheRoot);
    using(Mutex gate=new Mutex(false,"Local\\RustlinePixel-"+BuildId)){
     bool acquired=false;
     try {try{acquired=gate.WaitOne(TimeSpan.FromMinutes(5));}catch(AbandonedMutexException){acquired=true;}
      if(!acquired)throw new IOException("另一个启动器仍在准备游戏，请稍后重试。");
      if(!Ready(target,exe)) {
       string temporary=Path.Combine(cacheRoot,"build-"+BuildId+".tmp-"+Process.GetCurrentProcess().Id);
       Directory.CreateDirectory(temporary);
       string safeRoot=Path.GetFullPath(temporary)+Path.DirectorySeparatorChar;
       using(Stream payload=Assembly.GetExecutingAssembly().GetManifestResourceStream("RustlinePayload"))
       using(ZipArchive zip=new ZipArchive(payload,ZipArchiveMode.Read,false)){
        long done=0,total=Math.Max(1L,zip.Entries.Sum(entry=>entry.Length));
        foreach(ZipArchiveEntry entry in zip.Entries) {
         string output=Path.GetFullPath(Path.Combine(temporary,entry.FullName.Replace('/',Path.DirectorySeparatorChar)));
         if(!output.StartsWith(safeRoot,StringComparison.OrdinalIgnoreCase))throw new IOException("资源路径校验失败。");
         if(String.IsNullOrEmpty(entry.Name)){Directory.CreateDirectory(output);continue;}
         Directory.CreateDirectory(Path.GetDirectoryName(output));
         using(Stream input=entry.Open())using(FileStream dest=new FileStream(output,FileMode.Create,FileAccess.Write,FileShare.None))input.CopyTo(dest);
         done+=entry.Length;
         int percent=(int)(done*100/total);
         form.BeginInvoke((Action)(()=>{filled.Width=rail.Width*percent/100;percentText.Text=percent+"%";}));
        }
       }
       File.WriteAllText(Path.Combine(temporary,".complete"),BuildId);
       if(Directory.Exists(target))throw new IOException("游戏缓存目录不完整。请重命名 "+target+" 后重试。");
       Directory.Move(temporary,target);
      }
     } finally {if(acquired)gate.ReleaseMutex();}
    }
    form.BeginInvoke((Action)(()=>{prepared=true;form.Close();Launch(exe,target,args);}));
   } catch(Exception error){form.BeginInvoke((Action)(()=>{prepared=true;MessageBox.Show(form,error.Message,ProductName+" 启动失败",MessageBoxButtons.OK,MessageBoxIcon.Error);form.Close();Environment.ExitCode=1;}));}
  });
  Application.Run(form);
 }
 static bool Ready(string folder,string exe){try{return File.Exists(exe)&&File.ReadAllText(Path.Combine(folder,".complete"))==BuildId;}catch{return false;}}
 static void Launch(string exe,string folder,string[] args){
  try {ProcessStartInfo info=new ProcessStartInfo(exe,String.Join(" ",args.Select(Quote).ToArray())){WorkingDirectory=folder,UseShellExecute=false};
   info.EnvironmentVariables["RUSTLINE_PORTABLE"]=Application.ExecutablePath;
   Process process=Process.Start(info);
   if(args.Contains("--smoke-test")){process.WaitForExit();Environment.ExitCode=process.ExitCode;}
  }catch(Exception error){MessageBox.Show(error.Message,ProductName+" 启动失败",MessageBoxButtons.OK,MessageBoxIcon.Error);Environment.ExitCode=1;}
 }
 static string Quote(string value){
  StringBuilder result=new StringBuilder("\"");int slash=0;
  foreach(char ch in value){if(ch=='\\'){slash++;continue;}if(ch=='\"'){result.Append('\\',slash*2+1).Append(ch);slash=0;continue;}result.Append('\\',slash).Append(ch);slash=0;}
  return result.Append('\\',slash*2).Append('"').ToString();
 }
}
