using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Linq;
using System.Threading.Tasks;
class Topology{
 const string baseDir=@"outputs/MapSurveyHD/HD-20261215-024625-a747/";
 const int N=130;
 static unsafe byte* At(BitmapData d,double u,double v){
   int x=(int)(5036+.5*(u+v)),y=(int)(3562+.35355339*(u-v));
   if(x<0||y<0||x>=10072||y>=7124)return (byte*)d.Scan0;
   return (byte*)d.Scan0+y*d.Stride+x*4;
 }
 static unsafe void Run(int id){
  string dest="work/grids/"+id+".edge";if(File.Exists(dest))return;
  using(var b=new Bitmap(baseDir+"maps/"+id+".jpg")){
   var d=b.LockBits(new Rectangle(0,0,b.Width,b.Height),ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
   byte[] vec=new byte[N*N*3];double step=154.845/2;
   for(int a=0;a<N;a++)for(int j=0;j<N;j++){
     double u=(a-64)*step-27,v=(j-64)*step-55;
     int index=a+j*N;
     for(int axis=0;axis<2;axis++){
      int yes=0;
      for(int k=0;k<11;k++){
       double along=(k+1)*step/12;
       int white=0;
       for(int shift=-31;shift<=31;shift+=2){
        byte* c=At(d,u+(axis==0?shift:along),v+(axis==0?along:shift));
        if(c[0]>201&&c[1]>211&&c[2]>208&&++white>=2)break;
       }
       if(white>=2)yes++;
      }
      vec[index+axis*N*N]=(byte)yes;
     }
     int grey=0;
     for(int x=0;x<5;x++)for(int y=0;y<5;y++){
      byte* c=At(d,u+step*(.22+x*.14),v+step*(.22+y*.14));
      if(c[0]>150&&c[1]>150&&c[2]>150&&Math.Abs(c[1]-c[2])<19&&Math.Abs(c[1]-c[0])<19)grey++;
     }
     vec[index+2*N*N]=(byte)grey;
   }
   b.UnlockBits(d);File.WriteAllBytes(dest,vec);
  }
 }
 static void Main(string[] args){
  Directory.CreateDirectory("work/grids");
  var ids=File.ReadAllLines(baseDir+"Список.csv").Skip(1).Select(a=>a.Split(';')).Where(a=>a[3]=="готово").Select(a=>int.Parse(a[0])).ToArray();
  int[] examples={1093,327,192,1,7,1107,1117,1116,1090,1065,706,975,539,657};
  foreach(var id in examples)Run(id);
  Parallel.ForEach(ids,new ParallelOptions{MaxDegreeOfParallelism=4},id=>Run(id));
 }
}
