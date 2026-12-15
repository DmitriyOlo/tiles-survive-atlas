using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;
using System.Threading;
using System.Threading.Tasks;
using System.Globalization;

// The working directory belongs to a single survey. Only numeric ids from the validated manifest are used.
class AtlasMedia {
 static readonly string Root=Environment.GetEnvironmentVariable("ATLAS_SURVEY");
 static readonly ImageCodecInfo Jpeg=ImageCodecInfo.GetImageEncoders().First(c=>c.MimeType=="image/jpeg");
 static readonly string[] Settings=File.ReadAllText(Path.Combine(Root,"settings.txt")).Trim().Split(';');
 static readonly string Ext="."+Settings[3];
 static readonly int Width=int.Parse(Settings[1]), Height=int.Parse(Settings[2]);
 static void Save(Bitmap b,string dst,long quality){
  using(var p=new EncoderParameters(1)){
   p.Param[0]=new EncoderParameter(System.Drawing.Imaging.Encoder.Quality,quality);
   b.Save(dst+".tmp",Jpeg,p);
  }
  Finish(dst);
 }
 static void Finish(string dst){
  if(File.Exists(dst))File.Replace(dst+".tmp",dst,null);
  else File.Move(dst+".tmp",dst);
 }
 static string Raw(int id,int shot){
  return Path.Combine(Root,"raw",id.ToString(),shot.ToString("D3")+Ext);
 }
 static void ProcessState(string task){
  var fields=task.Split('\t');
  int id=int.Parse(fields[0]);
  string token=fields[1];
  string key="work/native/"+id, photo="photos/"+id+".jpg";
  if(fields[2]=="1"){
   var b=new StringBuilder();
   foreach(string number in fields[3].Split(',')){
    string path=Raw(id,int.Parse(number));
    using(var header=Image.FromFile(path)){
     if(header.Width!=Width||header.Height!=(int)(Height*.68))throw new InvalidDataException("Frame size: "+path);
    }
    ScanNative.Frame(b,id,path);
   }
   File.WriteAllText(key+".tsv.tmp",b.ToString(),new UTF8Encoding(false));
   Finish(key+".tsv");
  }
  if(fields[4]=="1"){
   using(var source=new Bitmap(Path.Combine(Root,"maps",id+".jpg"))){
    int w=Math.Min(int.Parse(fields[5]),source.Width),h=(int)Math.Round(w*(double)source.Height/source.Width);
    if(h<1||Math.Abs((double)source.Height/source.Width-.70735)>.015)throw new InvalidDataException("Panorama size #"+id);
    using(var reduced=new Bitmap(w,h,PixelFormat.Format24bppRgb)){
     using(var g=Graphics.FromImage(reduced)){
      g.InterpolationMode=InterpolationMode.HighQualityBicubic;
      g.PixelOffsetMode=PixelOffsetMode.HighQuality;
      g.DrawImage(source,new Rectangle(0,0,w,h),0,0,source.Width,source.Height,GraphicsUnit.Pixel);
     }
     Save(reduced,photo,85L);
    }
   }
  }
  File.WriteAllText(key+".ok.tmp",token,new UTF8Encoding(false)); Finish(key+".ok");
 }
 static void Proofs(){
  var list=File.ReadAllLines("proof.tsv").Select(l=>l.Split('\t').Select(int.Parse).ToArray()).ToArray();
  Directory.CreateDirectory("proof");
  Parallel.For(0,(list.Length+63)/64,new ParallelOptions{MaxDegreeOfParallelism=3},page=>{
   using(var image=new Bitmap(512*4,88*16,PixelFormat.Format24bppRgb))
   using(var g=Graphics.FromImage(image)){
    g.Clear(Color.FromArgb(17,35,43));
    foreach(var group in list.Skip(page*64).Take(64).GroupBy(t=>Raw(t[1],t[2]))){
     using(var b=ScanNative.Normalized(group.Key)){
      foreach(var row in group){
       int i=row[0]%64,left=Math.Max(0,row[3]-72),top=Math.Max(0,row[4]-30);
       var rect=new Rectangle(left,top,Math.Min(512,b.Width-left),Math.Min(88,b.Height-top));
       g.DrawImage(b,new Rectangle((i%4)*512,(i/4)*88,rect.Width,rect.Height),rect,GraphicsUnit.Pixel);
      }
     }
    }
    Save(image,"proof/"+page+".jpg",95L);
   }
  });
 }
 static double Edge(Bitmap b,int x,int r,int y,bool bottom){
  var a=new double[37];
  for(int j=0;j<a.Length;j++)for(int i=x;i<=r;i++){
   int v=y+j-6;
   if(i>=0&&i<b.Width&&v>=0&&v<b.Height)
    a[j]=Math.Max(a[j],Math.Min(1,(b.GetPixel(i,v).G-88.0)/156));
  }
  if(bottom){
   for(int j=34;j>=19;j--)if(a[j]>.5&&a[j-1]>.5)return j+(a[j]-.5)/(a[j]-a[j+1]+.00001);
  }else{
   for(int j=1;j<=16;j++)if(a[j]>.5&&a[j+1]>.5)return j-(a[j]-.5)/(a[j]-a[j-1]+.00001);
  }
  return Double.NaN;
 }
 // Distinguish capital I and lowercase l by their top edge relative to both brackets.
 static void Measure(){
  var groups=File.ReadAllLines("measure.tsv").Select(l=>l.Split('\t').Select(int.Parse).ToArray())
    .GroupBy(v=>Raw(v[1],v[2])).ToArray();
  var output=new string[groups.Length];
  Parallel.For(0,groups.Length,new ParallelOptions{MaxDegreeOfParallelism=4},i=>{
   var group=groups[i];
   var result=new StringBuilder();
   using(var b=ScanNative.Normalized(group.Key)){
    foreach(var a in group){
     int x=a[3],y=a[4],w=a[5],left=x+a[6],right=x+a[7];
     double top=(Edge(b,x+1,x+3,y,false)+Edge(b,x+w-4,x+w-2,y,false))/2;
     double bot=(Edge(b,x+1,x+3,y,true)+Edge(b,x+w-4,x+w-2,y,true))/2;
     double t=Edge(b,left,right,y,false),u=Edge(b,left,right,y,true);
     double d=t-top,lo=bot-u,h=u-t;
     if(d>=.9&&d<=3.5&&lo>=3&&lo<=5.5&&h>=16.4&&h<=21&&bot-top>=23&&bot-top<=27)
      result.AppendLine(a[0]+"\t"+d.ToString("F4",CultureInfo.InvariantCulture));
    }
   }
   output[i]=result.ToString();
  });
  File.WriteAllText("measured.tsv",String.Concat(output),new UTF8Encoding(false));
 }
 public static int Main(string[] args){
  try{
   if(args.Length>0&&args[0]=="proof"){Proofs();return 0;}
   if(args.Length>0&&args[0]=="measure"){Measure();return 0;}
   var tasks=File.ReadAllLines("tasks.tsv");
   int done=0;
   Parallel.ForEach(tasks,new ParallelOptions{MaxDegreeOfParallelism=Math.Min(4,Math.Max(1,Environment.ProcessorCount/2))},task=>{
    ProcessState(task);
    Console.WriteLine("{0}/{1}",Interlocked.Increment(ref done),tasks.Length);
   });
   return 0;
  }catch(Exception e){Console.Error.WriteLine(e.GetBaseException().Message);return 1;}
 }
}
