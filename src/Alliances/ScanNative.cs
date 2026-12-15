using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Text;
using System.Runtime.CompilerServices;
unsafe class ScanNative{
 public static readonly string Root=Environment.GetEnvironmentVariable("ATLAS_SURVEY") ?? @"outputs/MapSurveyHD/HD-20261215-024625-a747/";
 const string Out="work/native/";
 [MethodImpl(MethodImplOptions.AggressiveInlining)]
 static int On(byte* p){
    return p[1]>=158&&p[0]>=130&&p[2]>=178&&p[2]-p[1]<55?1:0;
 }
 static string Enc(byte* px,int stride,int length,int tall){
 byte[] bits=new byte[(tall*length+7)/8];
 int k=0;
 for(int y=0;y<tall;y++,px+=stride)for(int x=0;x<length;x++,k++){
  if(On(px+x*4)!=0)bits[k>>3]|=(byte)(1<<(k%8));
 }
 return Convert.ToBase64String(bits);
 }
 static int Br(byte* p,int st,int sign){
  int middle=0,gap=0,end=0;
  int stem=sign>0?4:16,tick=sign>0?20:0;
  for(int j=0;j<24;j++,p+=st){
    middle+=On(p+stem)+On(p+stem+4);
    if(j>=4&&j<=19)gap+=On(p+tick);else end+=On(p+tick)+On(p+tick+(sign>0?-4:4));
  }
  return middle+end-gap*3;
 }
 class Tag {public int X,Y,R,Q;}
 internal static Bitmap Normalized(string path){
  Bitmap b=new Bitmap(path);
  if(b.Height==1398)return b;
  using(b){
   int width=(int)Math.Round(b.Width*1398.0/b.Height);
   if(width<3000||width>4600)throw new InvalidDataException("Unexpected aspect ratio");
   Bitmap scaled=new Bitmap(width,1398,PixelFormat.Format32bppArgb);
   using(var g=Graphics.FromImage(scaled)){
    g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
    g.DrawImage(b,0,0,width,1398);
   }
   return scaled;
  }
 }
 internal static void Frame(StringBuilder log,int id,string path){
  int shot=int.Parse(Path.GetFileNameWithoutExtension(path));
  using(Bitmap b=Normalized(path)){
   int w=b.Width,h=b.Height;
   if(w<3000||w>4600||h!=1398)throw new Exception("size "+w+"x"+h);
   var d=b.LockBits(new Rectangle(0,0,w,h),ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
   byte* a=(byte*)d.Scan0;int st=d.Stride;
   var tags=new List<Tag>();
   for(int y=7;y<h-5;y+=12){
    byte* p=a+st*y+4*4;
    for(int x=4;x<w-32;x++,p+=4){
     if(p[1]<158||On(p)==0||On(p-5*st)==0||On(p+5*st)==0||On(p+4)==0)continue;
     int u=y,v=y;
     while(u>0&&y-u<29&&On(a+(u-1)*st+x*4)>0)u--;
     while(v<h-1&&v-y<29&&On(a+(v+1)*st+x*4)>0)v++;
     if(v-u<21||v-u>27||u<2||u+28>=h)continue;
     int B=0,L=0,R=0,Y=0;
     int minY=Math.Max(2,u-2),maxY=Math.Min(h-28,u+2);
     for(int j=minY;j<=maxY;j++)for(int l=x-2;l<=x;l++){
      byte* start=a+st*j+l*4;
      if(On(start+12*st+20)!=0||On(start+9*st+4)==0||On(start+14*st+8)==0)continue;
      int left=Br(start,st,1);
      if(left<49)continue;
      for(int z=l+17;z<Math.Min(w-7,l+87);z++){
       byte* ri=a+st*j+z*4;
       if(On(ri+12*st)!=0||On(ri+12*st+16)==0||On(ri+19*st+20)==0||On(ri+3*st+20)==0)continue;
       int right=Br(ri,st,-1),cost=left+right;
       if(right>=48&&cost>B){L=l;R=z;B=cost;Y=j;}
      }
     }
     if(B>=100){
       Tag t=null;foreach(var e in tags)if(Math.Abs(e.X-L)<5&&Math.Abs(e.Y-Y)<6){t=e;break;}
       if(t==null){t=new Tag();tags.Add(t);}
       if(t.Q<B){t.X=L;t.Y=Y;t.R=R;t.Q=B;}
     }
    }
   }
   int count=0;
   foreach(var tag in tags.OrderBy(e=>e.Y)){
     int l=tag.X,r=tag.R,y=tag.Y;
     byte* at=a+y*st+l*4;
     int blank=0;
     for(int j=-2;j<0;j++)for(int x=0;x<=r-l+5;x++)blank+=On(at+j*st+x*4);
     if(blank>=12)continue;
     int red=0;
     for(int j=1;j<24;j+=3)for(int x=l;x<r;x+=4){
      byte* z=a+st*(y+j)+x*4;
      if(z[2]>130&&z[2]-z[1]>58&&z[1]<145&&z[0]<145)red++;
     }
     int last=r+5;
     for(int x=r+6;x<Math.Min(w,l+460)&&x-last<=14;x++){
      byte* check=a+y*st+x*4;
      int n=0;
      for(int j=0;j<24;j+=2)n+=On(check+j*st);
      if(n>0)last=x;
     }
     int x0=Math.Max(0,l-84),y0=Math.Max(0,y-28);
     log.AppendLine(string.Join("\t",id,shot,++count,x0,y0,Math.Min(w,last+26)-x0,Math.Min(h,y+60)-y0,0,red>=6?"red":"grey",l<=56||last>w-28||y<12||y>h-36?1:0,l-x0,r-x0,y-y0,tag.Q,
       Enc(at-st*2,st,r-l+6,30),r+70<=w?Enc(a+(y-1)*st+(r+6)*4,st,64,28):"",l>=44?Enc(at-44*4-st,st,27,28):""));
   }
   b.UnlockBits(d);
  }
 }
 static void Run(int id){
  string dest=Out+id+".tsv";if(File.Exists(dest))return;
  var result=new StringBuilder();
  foreach(string file in Directory.GetFiles(Root+"raw/"+id,"*.png").OrderBy(t=>t))Frame(result,id,file);
  File.WriteAllText(dest+".tmp",result.ToString(),new UTF8Encoding(false));File.Move(dest+".tmp",dest);
 }
 static void Main(string[] args){
  try{Process.GetCurrentProcess().PriorityClass=ProcessPriorityClass.BelowNormal;}catch{}
  Directory.CreateDirectory(Out);
  var ids=File.ReadAllLines(Root+"Список.csv").Skip(1).Select(a=>a.Split(';')).Where(a=>a[3]=="готово").Select(a=>int.Parse(a[0])).ToArray();
  if(args.Length>0)ids=args.Select(int.Parse).ToArray();
  var sw=Stopwatch.StartNew();
  Parallel.ForEach(ids,new ParallelOptions{MaxDegreeOfParallelism=5},id=>Run(id));
  Console.WriteLine("snapshot "+ids.Length+" active, took "+sw.Elapsed);
 }
}
