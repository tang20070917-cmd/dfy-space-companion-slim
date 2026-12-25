using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Windows.Forms;
using System.Web.Script.Serialization;
class Fish : Form {
 readonly Timer timer=new Timer();
 readonly string data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"DFYGuard2","World3","pet.json");
 int t=0; string text="主人，打开共生空间来找我吧。";
 string mood="休息"; bool drag=false,mini=false;Point from;
 [STAThread] static void Main(){Application.EnableVisualStyles();Application.Run(new Fish());}
 Fish(){
  Text="大肥鱼 · 桌面伙伴";FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;TopMost=true;DoubleBuffered=true;
  BackColor=TransparencyKey=Color.Fuchsia;
  ClientSize=new Size(290,198);StartPosition=FormStartPosition.Manual;var r=Screen.PrimaryScreen.WorkingArea;Location=new Point(r.Right-325,r.Bottom-240);
  ContextMenuStrip menu=new ContextMenuStrip();
  menu.Items.Add("显示或隐藏气泡",null,delegate{mini=!mini;});
  menu.Items.Add("退出桌面宠物",null,delegate{Close();});ContextMenuStrip=menu;
  MouseDown+=delegate(object sender,MouseEventArgs e){if(e.Button==MouseButtons.Left){from=e.Location;drag=true;}};
  MouseMove+=delegate(object sender,MouseEventArgs e){if(drag){var pos=Control.MousePosition;Location=new Point(pos.X-from.X,pos.Y-from.Y);}};
  MouseUp+=delegate{drag=false;};
  DoubleClick+=delegate{mini=!mini;};
  timer.Interval=50;timer.Tick+=delegate{if(t++%60==0)Read();Invalidate();};timer.Start();
 }
 void Read(){
  try{
   var f=new FileInfo(data);
   if(!f.Exists||DateTime.UtcNow.Subtract(f.LastWriteTimeUtc).TotalSeconds>55){mood="休息";text="空间已离线。右键可退出。";return;}
   var p=new JavaScriptSerializer().DeserializeObject(File.ReadAllText(data)) as System.Collections.Generic.Dictionary<string,object>;
   mood=(string)p["mood"];text=(string)p["text"];
  }catch{}
 }
 protected override void OnPaint(PaintEventArgs e){
  var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
  if(!mini){
   using(var path=new GraphicsPath()){
    path.AddArc(3,3,24,24,180,90);path.AddArc(262,3,24,24,270,90);path.AddArc(262,55,24,24,0,90);path.AddArc(3,55,24,24,90,90);path.CloseFigure();
    g.FillPath(Brushes.AliceBlue,path);
   }
   g.FillPolygon(Brushes.AliceBlue,new Point[]{new Point(110,76),new Point(132,90),new Point(143,76)});
   using(var font=new Font("Microsoft YaHei UI",10)){g.DrawString("大肥鱼 · "+mood,font,Brushes.SlateBlue,15,6);g.DrawString(text,font,Brushes.MidnightBlue,new RectangleF(15,28,255,45));}
  }
  g.TranslateTransform((float)(105+45*Math.Sin(t*.028)),(float)(138+6*Math.Sin(t*.11)));
  using(var p=new SolidBrush(Color.FromArgb(67,163,229))){
   g.FillEllipse(p,38,-12,52,27);g.FillEllipse(p,72,-22,24,30);g.FillEllipse(p,78,0,21,24);
   g.FillEllipse(p,-57,-36,120,82);g.FillEllipse(Brushes.LightCyan,-54,3,104,40);
   g.FillEllipse(p,21,8,35,20);g.FillEllipse(Brushes.Pink,-48,0,13,7);g.FillEllipse(Brushes.Pink,9,0,13,7);
   foreach(int x in new int[]{-38,3})if(t%109<4||mood=="休息"||mood=="困倦")g.DrawLine(Pens.Navy,x,-4,x+8,-4);else{g.FillEllipse(Brushes.MidnightBlue,x,-10,9,12);g.FillEllipse(Brushes.White,x+1,-9,4,4);}
   g.DrawArc(Pens.Navy,-21,-4,14,10,10,160);g.FillEllipse(Brushes.LightSkyBlue,-4,-51,9,16);g.FillEllipse(Brushes.LightSkyBlue,7,-48,8,12);
  }
 }
}
