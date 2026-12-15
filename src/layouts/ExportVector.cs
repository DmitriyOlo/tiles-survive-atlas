using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;
using System.Xml.Linq;
using System.Linq;
using System.Text.RegularExpressions;
using System.Globalization;
class ExportVector{
 static float F(string s){return float.Parse(s,CultureInfo.InvariantCulture);}
 static float V(XElement el,string p){return F((string)el.Attribute(p)??"0");}
 static Color ColorOf(string s){return ColorTranslator.FromHtml(s);}
 static void Draw(Graphics g,XElement el,string fill,string stroke,float sw){
  var state=g.Save();
  string transform=(string)el.Attribute("transform");
  if(transform!=null){
    string[] a=transform.Replace("translate(","").Replace(")","").Split(' ');
    g.TranslateTransform(F(a[0]),F(a[1]));
  }
  fill=(string)el.Attribute("fill")??fill;
  stroke=(string)el.Attribute("stroke")??stroke;
  if(el.Attribute("stroke-width")!=null)sw=V(el,"stroke-width");
  using(var brush=new SolidBrush(fill=="none"?Color.Transparent:ColorOf(fill)))
  using(var pen=new Pen(stroke=="none"?Color.Transparent:ColorOf(stroke),sw)){
   pen.LineJoin=LineJoin.Round;pen.StartCap=pen.EndCap=LineCap.Round;
   if(el.Attribute("stroke-dasharray")!=null)pen.DashPattern=new float[]{4,2.4f};
   float x=V(el,"x"),y=V(el,"y"),w=V(el,"width"),h=V(el,"height"),r=V(el,"r");
   switch(el.Name.LocalName){
    case "svg":case "g":
     foreach(var q in el.Elements())Draw(g,q,fill,stroke,sw);break;
    case "circle":
     g.FillEllipse(brush,-r,-r,r*2,r*2);g.DrawEllipse(pen,-r,-r,r*2,r*2);break;
    case "rect":
     r=V(el,"rx");
     if(r==0)g.FillRectangle(brush,x,y,w,h);
     else using(var p=new GraphicsPath()){
       p.AddArc(x,y,2*r,2*r,180,90);p.AddArc(x+w-2*r,y,2*r,2*r,270,90);p.AddArc(x+w-2*r,y+h-2*r,2*r,2*r,0,90);p.AddArc(x,y+h-2*r,2*r,2*r,90,90);p.CloseFigure();g.FillPath(brush,p);g.DrawPath(pen,p);
     }break;
    case "polygon":
     var points=((string)el.Attribute("points")).Split(' ').Select(s=>s.Split(',')).Select(a=>new PointF(F(a[0]),F(a[1]))).ToArray();
     g.FillPolygon(brush,points);g.DrawPolygon(pen,points);break;
    case "path":
     foreach(string t in ((string)el.Attribute("d")).Split('M').Skip(1)){
       float[] a=t.Split(' ','L').Select(F).ToArray();g.DrawLine(pen,a[0],a[1],a[2],a[3]);
     }break;
    case "text":
     var anchor=(string)el.Attribute("text-anchor");float sz=V(el,"font-size");
     using(var f=new Font("Segoe UI",sz,V(el,"font-weight")>500?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Pixel))
     using(var fmt=(StringFormat)StringFormat.GenericTypographic.Clone()){
      fmt.Alignment=anchor=="middle"?StringAlignment.Center:anchor=="end"?StringAlignment.Far:StringAlignment.Near;
      float ascent=f.FontFamily.GetCellAscent(f.Style)*sz/f.FontFamily.GetEmHeight(f.Style);
      g.DrawString(el.Value,f,brush,new PointF(x,y-ascent),fmt);
     }break;
   }
  }
  g.Restore(state);
 }
 static void Main(string[] args){
  string dir="outputs/Макеты-карт/";
  bool proof=args.Length>0;
  if(!proof)Directory.CreateDirectory(dir+"PNG/");
  foreach(string path in Directory.GetFiles(dir,"*.svg")){
   string name=Path.GetFileNameWithoutExtension(path);
   if(proof&&!args.Any(q=>name.StartsWith(q)))continue;
   float s=proof?.5f:2;
   using(var b=new Bitmap((int)(2640*s),(int)(1880*s),PixelFormat.Format24bppRgb))
   using(var g=Graphics.FromImage(b)){
    g.ScaleTransform(s,s);
    g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
    g.SmoothingMode=SmoothingMode.AntiAlias;
    Draw(g,XDocument.Load(path).Root,"#000000","none",1);
    b.Save((proof?"work/":dir+"PNG/")+name+".png",ImageFormat.Png);
   }
   Console.WriteLine(name);
  }
 }
}
