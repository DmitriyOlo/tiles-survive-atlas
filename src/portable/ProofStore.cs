using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Linq;
using System.Threading.Tasks;
class ProofStore {
 public static void Main(){
  var list=File.ReadAllLines("work/check-review.tsv").Select(l=>l.Split('\t')).ToArray();
  Directory.CreateDirectory("work/share-proof");
  Parallel.For(0,(list.Length+63)/64,new ParallelOptions{MaxDegreeOfParallelism=4},k=>{
    string filename="work/share-proof/"+k+".png";
    using(var b=new Bitmap(512*4,88*16,PixelFormat.Format24bppRgb))
    using(var g=Graphics.FromImage(b)){
      g.Clear(Color.FromArgb(12,29,40));
      for(int n=0;n<64&&k*64+n<list.Length;n++){
        var row=list[k*64+n];
        using(var src=new Bitmap("outputs/"+row[0])){
         int x=Math.Max(0,int.Parse(row[1])-72),y=Math.Max(0,int.Parse(row[2])-30);
         int w=Math.Min(src.Width-x,512),h=Math.Min(src.Height-y,88);
         using(var roi=src.Clone(new Rectangle(x,y,w,h),PixelFormat.Format24bppRgb)){
          g.DrawImageUnscaled(roi,(n%4)*512,(n/4)*88);
         }
        }
      }
      b.Save(filename,ImageFormat.Png);
    }
  });
  Console.WriteLine(list.Length);
 }
}
