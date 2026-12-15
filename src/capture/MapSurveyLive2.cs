// MapSurveyHD. Native camera survey and local mosaics. No network access.
using System.Linq;
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Text;
using System.Globalization;
using System.Threading;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows.Forms;

public static class Survey
{
    public static readonly string[] Directions = { "NW", "NE", "SW", "SE" };
    // The map moves in the opposite direction to the viewport.
    public static Point Path(Rectangle r, int dir, double t)
    {
        double d = Math.Min(r.Width * .51, r.Height * .59);
        double q = (t*t*(3-2*t)-.5) * d;
        return new Point(r.Left + r.Width/2 + (int)Math.Round((dir%2==0?1:-1)*q),
                         r.Top + r.Height/2 + (int)Math.Round((dir<2?1:-1)*q*.703));
    }
    public static int Absolute(int x,int origin,int size)
    {
        return (int)Math.Round(65535.0*(x-origin)/(size-1));
    }
    public static Bitmap Portion(Bitmap src, Rectangle area, int w, int h)
    {
        Bitmap b = new Bitmap(w,h,PixelFormat.Format24bppRgb);
        using (Graphics g=Graphics.FromImage(b))
        {
            g.InterpolationMode=InterpolationMode.HighQualityBilinear;
            g.PixelOffsetMode=PixelOffsetMode.HighQuality;
            g.DrawImage(src,new Rectangle(0,0,w,h),area,GraphicsUnit.Pixel);
        }
        return b;
    }
    static int Light(Color c) { return (c.R*3+c.G*6+c.B)/10; }
    static bool Cream(Color c)
    {
        return c.R>=157 && c.G>=154 && c.B>=125 && c.R-c.B<78 &&
               c.B-c.R<22 && Math.Abs(c.R-c.G)<35;
    }
    // Test the four edges of the overview frame in the top right.
    public static double FrameScore(Bitmap m)
    {
        int yes=0,total=0;
        foreach (int y in new int[]{22,255})
        for(int x=42;x<=322;x+=5)
        {
            total++;
            for(int j=-7;j<=7;j++) if(Cream(m.GetPixel(x,y+j))){yes++;break;}
        }
        foreach (int x in new int[]{21,344})
        for(int y=40;y<=235;y+=5)
        {
            total++;
            for(int j=-7;j<=7;j++) if(Cream(m.GetPixel(x+j,y))){yes++;break;}
        }
        return (double)yes/total;
    }
    // Bright lettering against the shaded title plate. Reject menus and load screens.
    public static bool Title(Bitmap title)
    {
        int light=0,dark=0,rows=0,second=0;
        for(int y=25;y<100;y+=2){
            int n=0;
            for(int x=25;x<285;x+=2){
                Color p=title.GetPixel(x,y);
                if(p.R>190 && p.G>185 && p.B>165 && Math.Abs(p.R-p.B)<58)
                { n++; light++; if(x>151)second++; }
                if(Light(p)<152) dark++;
            }
            if(n>=8) rows++;
        }
        return light>=110 && light<2300 && dark>1540 && rows>=8 && second>20;
    }
    // A movement requires visible change spread across the map away from headings,
    // timers at the very top and the chat strip at the bottom.
    public static double Change(Bitmap a, Bitmap b)
    {
        int count=0,total=0,blocks=0;
        for(int u=0;u<5;u++)for(int v=0;v<3;v++){
            int hit=0;
            for(int x=32+u*52;x<84+u*52;x+=2)
            for(int y=36+v*34;y<70+v*34;y+=2){
                Color c=a.GetPixel(x,y),d=b.GetPixel(x,y);
                int diff=Math.Abs(c.R-d.R)+Math.Abs(c.G-d.G)+Math.Abs(c.B-d.B);
                if(diff>=80){hit++;count++;}
                total++;
            }
            if(hit>9)blocks++;
        }
        return blocks>=4?(double)count/total:0;
    }
    public static string Check(int gestures, bool tested, bool visible, double changed)
    {
        if(!visible)return "Не вижу обзор штатов. Открой карту и отдали её до появления мини-карты.";
        if(gestures>1 && !tested)return "Сначала проверь одиночный сдвиг клавишей F8.";
        if(changed>=0 && changed<.018)return "Сдвиг не подтверждён. Серия остановлена.";
        return "";
    }
}

// All navigation is based on the visible minimap and number, not on numeric succession.
public static class Region
{
// Binary text shapes of both lines from an existing Russian overview header.
    // Infer the font scale from the line width. Keep the second line independent
    // of the governor's name, terrain, and background colour.
    static readonly byte[] noticeMask=Convert.FromBase64String("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAAAAAAAAAAAAAAAAAAAAAAMAGAAAAAAAAAAAAAAAAAAAAAABGPsYHmXyMDz8F49AwPhGP4cAB/PP8sOn3/fD7eT6f77f5vB9++IwZA5sYEAOz2WwzwRifaZ5hBsyYMbCJ4TMwm/0es49xmYYfPkaMGQObGDMDs9lgMskYl2nwYcbG+DHwj7EzMPtdPpuPMZ0+GX44DA8D/xg2A7OP5/H4GNPImeEDAAAAAAAAAAAYAAADAAAAAAAAAAAAAAAAAACAAQAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAAAAAAAAAAAAA4AcAAAAAAABQxLOZIIAZw0DkNRyR6DfNZoIBZp4Hm/f5bLbZtps5BvjMM2zGJPL4Ztrv5xtgNvxwGbPY45o5t5lsgNEwwGVMIo/r59xmvgl+3wWTsdlsJg==");
    public static double NoticeScore(Bitmap pic){
        var pixels=new byte[360*150];
        int right=0,second=0,top=0;
        for(int y=96;y<150;y++){
            int ink=0,rowRight=0;
            for(int x=27;x<=338;x++){
                Color c=pic.GetPixel(x,y);
                if(c.R<184||c.G<181||c.B<160||Math.Abs(c.R-c.B)>=65)continue;
                pixels[y*360+x]=1;ink++;rowRight=x;
                if(y>=139&&x<209)second++;
            }
            if(ink>=55&&y<129){if(top==0)top=y;right=Math.Max(right,rowRight);}
        }
        // A single governor line and a blank title cannot contain the notice.
        if(top==0||second<115||right<240)return 0;
        double scale=(right-33)/292.0, best=0;
        var cols=new int[148];
        for(int tweak=-2;tweak<=2;tweak++){
            double sx=scale+tweak*.005;
            for(int j=0;j<148;j++)cols[j]=33+(int)Math.Round((2*j-1)*sx);
            for(int dy=-3;dy<=3;dy++)for(int dx=-2;dx<=2;dx++){
                int k=0,both=0,sum=0,both2=0,sum2=0;
                for(int y=101;y<=147;y+=2){
                    int v=top+dy+(int)Math.Round((y-109)*sx);
                    int n=y<130?148:106;
                    if(v<96||v>=150){k+=n;continue;}
                    int row=v*360+dx;
                    int a=0,b=0;
                    for(int j=0;j<n;j++,k++){
                        int sample=pixels[row+cols[j]],refBit=(noticeMask[k>>3]>>(k&7))&1;
                        a+=sample&refBit;b+=sample+refBit;
                    }
                    if(y<130){both+=a;sum+=b;}else{both2+=a;sum2+=b;}
                }
                double first=2.0*both/Math.Max(1,sum),last=2.0*both2/Math.Max(1,sum2);
                best=Math.Max(best,Math.Min(.60*first+.40*last,Math.Min(first+.06,last+.10)));
                if(best>.89)return best;
            }
        }
        return best;
    }
    public static bool Ruins(Bitmap pic){return NoticeScore(pic)>=.69;}

    class Glyph{
        public int Value;
        public double Aspect;
        public float[] Feature=new float[16*24];
        public Glyph(bool[,] p,int left,int right,int value){
            Value=value;
            int top=p.GetLength(1),bot=-1;
            for(int x=left;x<=right;x++)for(int y=0;y<p.GetLength(1);y++)if(p[x,y]){
                top=Math.Min(top,y);bot=Math.Max(bot,y);
            }
            int w=right-left+1,h=bot-top+1;
            Aspect=(double)w/h;
            for(int i=0;i<16*24;i++){
                int n=0;
                for(int u=0;u<3;u++)for(int v=0;v<3;v++){
                    int x=left+(int)((i%16+(u+.5)/3)*w/16);
                    int y=top +(int)((i/16+(v+.5)/3)*h/24);
                    if(p[x,y])n++;
                }
                Feature[i]=n/9f;
            }
        }
        public double Cost(Glyph b){
            double x=0;
            for(int i=0;i<Feature.Length;i++)x+=Math.Abs(Feature[i]-b.Feature[i]);
            return x/Feature.Length+.15*Math.Abs(Aspect-b.Aspect);
        }
    }
    static List<Glyph> fonts;
    static void Load(){
        fonts=new List<Glyph>();
        foreach(string name in new string[]{"Segoe UI","Calibri","Arial","Tahoma","Verdana","Bahnschrift","Trebuchet MS","Arial Black"})
        using(Font f=new Font(name,46,FontStyle.Bold,GraphicsUnit.Pixel))
        using(Bitmap b=new Bitmap(65,70))
        using(Graphics g=Graphics.FromImage(b)){
            for(int k=0;k<=9;k++){
                g.Clear(Color.Black);g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
                g.DrawString(k.ToString(),f,Brushes.White,0,0);
                int left=65,right=-1;bool[,] bits=new bool[65,70];
                for(int x=0;x<65;x++)for(int y=0;y<70;y++)if(b.GetPixel(x,y).R>=155){
                    left=Math.Min(left,x);right=Math.Max(right,x);bits[x,y]=true;
                }
                if(right>left)fonts.Add(new Glyph(bits,left,right,k));
            }
        }
    }
    public static string Number(Bitmap pic){
        if(fonts==null)Load();
        bool[,] p=new bool[146,46];int[] ink=new int[146];
        for(int x=0;x<145;x++)for(int y=0;y<46;y++){
            Color c=pic.GetPixel(x+189,y+34);
            if(c.R>=207&&c.G>=202&&c.B>=176&&Math.Abs(c.R-c.B)<52){p[x,y]=true;ink[x]++;}
        }
        int start=-1;string s="";
        for(int x=0;x<146;x++){
            if(ink[x]>=2&&start<0)start=x;
            if(ink[x]>=2||start<0)continue;
            if(x-start<5){start=-1;continue;}
            if(x-start>28||Math.Abs(start-(s.Length*26+4))>6)break;
            Glyph a=new Glyph(p,start,x-1,0);start=-1;
            double[] cost={2,2,2,2,2,2,2,2,2,2};
            foreach(Glyph b in fonts)cost[b.Value]=Math.Min(cost[b.Value],a.Cost(b));
            int best=0;
            for(int n=1;n<10;n++)if(cost[n]<cost[best])best=n;
            if(cost[best]>.29)return "";
            for(int n=0;n<10;n++)if(n!=best&&cost[n]-cost[best]<.009)return "";
            s+=best.ToString();
        }
        return s.StartsWith("0")?"":s;
    }
}

// All navigation is based on the visible minimap and number, not on numeric succession.
public sealed class Sight
{
    public double A,B,Quality;
    public bool[] Digits;
    public string Id=""; public bool Ruined;
    public int Diff(Sight other){
        int n=0;
        for(int i=0;i<Digits.Length;i++)if(Digits[i]!=other.Digits[i]&&++n>=100)return n;
        return n;
    }
    static int Side(int[] sum,int start,int stride,int len,int off)
    {
        int best=0;
        for(int k=-2;k<=2;k++){
            int i=start+k*off;
            best=Math.Max(best,sum[i+stride*len]-sum[i]);
        }
        return best;
    }
    public static Sight Read(Bitmap pic)
    {
        const int W=366,H=276;
        int[] rs=new int[W*H],cs=new int[W*H];
        for(int y=1;y<H;y++)for(int x=1;x<W;x++){
            Color c=pic.GetPixel(x+510,y);
            int mi=Math.Min((int)c.R,Math.Min((int)c.G,c.B)),ma=Math.Max((int)c.R,Math.Max((int)c.G,c.B));
            int v=mi>185&&ma-mi<35?1:0;
            int i=y*W+x;
            rs[i]=rs[i-1]+v;cs[i]=cs[i-W]+v;
        }
        double best=0;int bx=0,by=0;
        for(int y=1;y<188;y++)for(int x=16;x<299;x++){
            if(Math.Abs(x+26-183)/148.5+Math.Abs(y+43-138)/104.5>1.10)continue;
            int i=y*W+x;
            int left=Side(cs,i,W,86,1);
            if(left<29)continue;
            int right=Side(cs,i+51,W,86,1);
            if(right<29)continue;
            int top=y<3?0:Side(rs,i,1,51,W),bot=Side(rs,i+86*W,1,51,W);
            int inner=0;
            for(int j=12;j<78;j+=10)inner+=rs[i+j*W+43]-rs[i+j*W+8];
            double score=((left+right)/86.0+(top+bot)/51.0)/4-.65*inner/245.0;
            // The minimap clips the top/bottom of the reticle at rows 36 and 240.
            // Only compensate when both vertical sides and the opposite horizontal are present.
            if((y<20&&bot>=43||y>168&&top>=43)&&left>=43&&right>=43&&Math.Abs(left-right)<=8&&inner<=30)
                score+=.155;
            if(score>best){best=score;bx=x+26;by=y+43;}
        }
        // At the left and right corners the game clips a vertical side.
        // Require an inner side and BOTH horizontal segments before using it.
        if(best<.60){
            for(int y=52;y<=137;y++)for(int x=5;x<=310;x++){
                if(x>48&&x<266)continue;
                int i=y*W+x;
                int vert=Side(cs,i+(x<48?51:0),W,86,1);
                if(vert<73)continue;
                int top=Side(rs,i,1,51,W),bot=Side(rs,i+86*W,1,51,W);
                if(top<21||bot<21||Math.Abs(top-bot)>7)continue;
                double score=.40*vert/86.0+.60*Math.Min(top,bot)/51.0;
                if(score>best){best=score;bx=x+26;by=y+43;}
            }
        }
        // A clipped side can bias the maximum by several pixels. Refit the
        // centre using the intact thin horizontal edge, excluding broad white areas.
        if(best>.50&&bx>25&&bx<W-25&&(by<87||by>185)){
            int refY=by<87?by+45:by-41;
            int begin=-1,nearest=10,corrected=by;
            for(int y=refY-11;y<=refY+11;y++){
                int idx=y*W+bx;
                bool white=rs[idx+19]-rs[idx-19]>=34;
                if(white&&begin<0)begin=y;
                if(!white&&begin>=0){
                    int mid=(y+begin-1)/2;
                    if(y-begin<=5&&Math.Abs(mid-refY)<nearest){
                        nearest=Math.Abs(mid-refY);corrected=by+mid-refY;
                    }
                    begin=-1;
                }
            }
            by=corrected;
        }
        Sight s=new Sight();
        s.Id=Region.Number(pic);s.Ruined=Region.Ruins(pic);
        s.Quality=best;
        s.A=((bx-181.0)/148.5+(by-136.0)/104.5)/2;
        s.B=(-(bx-181.0)/148.5+(by-136.0)/104.5)/2;
        s.Digits=new bool[110*38];
        int n=0;
        for(int y=38;y<76;y++)for(int x=188;x<298;x++){
            Color p=pic.GetPixel(x,y);
            bool on=p.R>218&&p.G>214&&p.B>195&&Math.Abs(p.R-p.B)<55;
            s.Digits[(y-38)*110+x-188]=on;if(on)n++;
        }
        if(n<95 || n>2300)s.Quality=0;
        return s;
    }
}

public static class HD {
 public const int W=1278,H=904;
 public const double K=.000167;
 public static readonly CultureInfo Inv=CultureInfo.InvariantCulture;
 public static int Round(double x){return (int)Math.Round(x);}
 public static string Num(double x){return x.ToString("0.000",Inv);}
 public static double ReadNum(string v){return Double.Parse(v,Inv);}
 public static string Now(){return DateTimeOffset.Now.ToString("yyyy-MM-dd HH:mm:ss.fff zzz",Inv);}
 public static int Number(Sight s){
  int id;return int.TryParse(s.Id,out id)&&id>0&&id<10000?id:0;
 }
 public static Point Camera(Sight s){return new Point(Round((s.A-s.B)*148.5/148.65*W),Round((s.A+s.B)*104.5/105*H+7));}
 public static double Dist(Point a,Point b){return Math.Max(Math.Abs(a.X-b.X),Math.Abs(a.Y-b.Y));}
 public static void Atomic(string dest,Action<string> save){
  string tmp=dest+".tmp";
  save(tmp);
  if(File.Exists(dest))File.Replace(tmp,dest,null);else File.Move(tmp,dest);
 }
 public static void Write(string file,string text){Atomic(file,p=>File.WriteAllText(p,text,new UTF8Encoding(true)));}
 public static void Add(string file,string line){
  using(var st=new FileStream(file,FileMode.Append,FileAccess.Write,FileShare.Read))
  using(var sw=new StreamWriter(st,new UTF8Encoding(true))){sw.WriteLine(line);sw.Flush();st.Flush(true);}
 }
 static readonly ImageCodecInfo jpg=ImageCodecInfo.GetImageEncoders().First(a=>a.FormatID==ImageFormat.Jpeg.Guid);
 public static void JPG(Bitmap im,string name,int quality){
  Atomic(name,file=>{using(EncoderParameters p=new EncoderParameters(1)){
   p.Param[0]=new EncoderParameter(System.Drawing.Imaging.Encoder.Quality,(long)quality);
   im.Save(file,jpg,p);
  }});
 }
 public static void PNG(Bitmap im,string name){Atomic(name,file=>im.Save(file,ImageFormat.Png));}
 public static Point[] Path(){
  var list=new List<Point>();
  list.Add(new Point(-907,218));list.Add(new Point(-960,0));list.Add(new Point(-907,-218));
  foreach(int y in new int[]{-490,-288,-86,116,319})list.Add(new Point(-474,y));
  list.Add(new Point(-410,548));list.Add(new Point(-148,756));list.Add(new Point(148,756));
  foreach(int y in new int[]{548,331,114,-103,-320,-537,-754})list.Add(new Point(0,y));
  foreach(int y in new int[]{-490,-288,-86,116,319})list.Add(new Point(474,y));
  list.Add(new Point(410,548));list.Add(new Point(907,218));list.Add(new Point(960,0));list.Add(new Point(907,-218));
  return list.ToArray();
 }
 public static readonly Point[] Stops=Path();
 public static double Rad(int x,int y){return Math.Abs((double)x)/W+Math.Abs((double)y)/H;}
 public static bool Sees(int x,int y,double half,int n){
  double k=1/(1-y*K),u=x*k,v=y*k;
  if(Math.Abs(u)>half-n||v< -180+n||v>173-n)return false;
  if(v< -122+n&&u>half-106-n)return false;
  if(v>83-n&&v<135+n&&Math.Abs(u)<90+n)return false;
  return true;
 }
 public static readonly Point[] Check=Enumerable.Range(-113,227).SelectMany(y=>Enumerable.Range(-160,321)
  .Where(x=>Rad(x*8,y*8)<=1.006).Select(x=>new Point(x*8,y*8))).ToArray();
 public static List<Point> Holes(IEnumerable<Point> views,double half){
  var pts=views.ToArray();var missing=new List<Point>();
  foreach(Point p in Check){
   bool yes=false;
   foreach(Point c in pts){if(Sees(p.X-c.X,p.Y-c.Y,half,13)){yes=true;break;}}
   if(!yes)missing.Add(p);
  }
  return missing;
 }
 public static Point Patch(List<Point> gaps,double half,Point from){
  Point first=gaps[0],best=first;double high=-1;
  foreach(Point c in Stops.Concat(Enumerable.Range(-13,27).SelectMany(j=>Enumerable.Range(-20,41).Select(i=>new Point(i*48,j*57))))){
   if(Rad(c.X,c.Y)>.966||!Sees(first.X-c.X,first.Y-c.Y,half,24))continue;
   int n=0;
   for(int i=0;i<gaps.Count;i+=Math.Max(1,gaps.Count/500)){
    Point pt=gaps[i];if(Sees(pt.X-c.X,pt.Y-c.Y,half,24))n++;
   }
   double score=n+.42/(1+Dist(c,from)/300)+.2/(1+Dist(c,first)/100);
   if(score>high){high=score;best=c;}
  }
  // The extreme diamond tips constrain how far the camera can be shifted.
  if(high<0)foreach(Point c in Stops)if(Sees(first.X-c.X,first.Y-c.Y,half,13))return c;
  if(high<0)throw new Exception("Нет безопасной позиции для досъёмки. Проверь размер окна.");
  return best;
 }
 public static Point Delta(Point a,Point b,double half){
  double x=b.X-a.X,y=b.Y-a.Y;
  double ratio=Math.Max(1,Math.Max(Math.Abs(x)/Math.Min(half*1.22,526),Math.Abs(y)/278));
  return new Point(Round(x/ratio),Round(y/ratio));
 }
 public static Point DragPoint(Rectangle box,Point vector,double t){
  double s=box.Height/522.0;
  double progress=.5-t*t*(3-2*t);
  // Start away from the return-to-home control at the foot of the screen.
  int offset=vector.Y>144&&Math.Abs(vector.X)<244?(vector.X<0?-1:1)*Round(s*121):0;
  return new Point(box.Left+box.Width/2+offset+Round(s*vector.X*progress),box.Top+box.Height/2+Round(s*vector.Y*progress));
 }
 public static Point Neighbour(Point p,int d){return new Point(p.X+(d==0?-1:d==3?1:0),p.Y+(d==1?-1:d==2?1:0));}
 public static Point Edge(int d,double fraction){
  Point k=Neighbour(Point.Empty,d);
  return new Point(Round(W*fraction*(k.X-k.Y)),Round(H*fraction*(k.X+k.Y)));
 }
 public static double Signed(Point p,int d){
  var n=Neighbour(Point.Empty,d);return .5*((n.X-n.Y)*p.X/(double)W+(n.X+n.Y)*p.Y/(double)H);
 }
}
public class Shot {
 public int N,Slot;
 public Point Center;
 public double X,Y;
 public string File,Time;
 public bool Ruins;
}
public class Place {
 public int Id;public Point Pos;
 public bool Done,Seen,Skipped;public string End="";
 public bool HasMap {get{return Done&&!Skipped;}}
 public List<Shot> Shots=new List<Shot>();
 public Place(int id,Point pos){Id=id;Pos=pos;}
 public bool Ruins {get{return Skipped||Shots.Count(q=>q.Ruins)>Shots.Count/2;}}
 public Point? Next(Point camera,double half){
  var done=new bool[HD.Stops.Length];
  foreach(Shot q in Shots)if(q.Slot>=0)done[q.Slot]=true;
  var todo=Enumerable.Range(0,done.Length).Where(i=>!done[i]).ToArray();
  if(todo.Length>0){
   int i=todo.First(),j=todo.Last();
   if(HD.Dist(camera,HD.Stops[i])>HD.Dist(camera,HD.Stops[j]))i=j;
   return HD.Stops[i];
  }
  List<Point> holes=HD.Holes(Shots.Select(t=>t.Center),half);
  if(holes.Count==0)return null;
  if(Shots.Count(q=>q.Slot<0)>15)throw new Exception("Не удалось закрыть остаточные пробелы. Штат оставлен незавершённым.");
  return HD.Patch(holes,half,camera);
 }
}
public class WorldHD {
 public Dictionary<Point,Place> Grid=new Dictionary<Point,Place>();
 public Dictionary<int,Place> ByID=new Dictionary<int,Place>();
 public HashSet<string> Walls=new HashSet<string>();
 public WorldHD(){
  // Coordinates from the prior survey. Only a fresh title confirms an observation.
  string[] xy="-11,17|-11,16|-10,16|-10,17|-10,18|-11,18|-12,18|-12,17|-12,16|-12,15|-11,15|-10,15|-9,15|-9,16|-9,17|-9,18|-9,19|-10,19|-11,19|-12,19|-13,19|-13,18|-13,17|-13,16|-13,15|-13,14|-12,14|-11,14|-10,14|-9,14|-8,14|-8,15|-8,16|-8,17|-8,18|-8,19|-8,20|-9,20|-10,20|-11,20|-12,20|-13,20|-14,20|-14,19|-14,18|-14,17|-14,16|-14,15|-14,14|-14,13|-13,13|-12,13|-11,13|-10,13|-9,13|-8,13|-7,13|-7,14|-7,15|-7,16|-7,17|-7,18|-7,19|-7,20|-7,21|-8,21|-9,21|-10,21|-11,21|-12,21|-13,21|-14,21|-15,21|-15,20|-15,19|-15,18|-15,17|-15,16|-15,15|-15,14|-15,13|-15,12|-14,12|-13,12|-12,12|-11,12|-10,12|-9,12|-8,12|-7,12|-6,12|-6,13|-6,14|-6,15|-6,16|-6,17|-6,18|-6,19|-6,20|-6,21|-6,22|-7,22|-8,22|-9,22|-10,22|-11,22|-12,22|-13,22|-14,22|-15,22|-16,22|-16,21|-16,20|-16,19|-16,18|-16,17|-16,16|-16,15|-16,14|-16,13|-16,12|-16,11|-15,11|-14,11|-13,11|-12,11|-11,11|-10,11|-9,11|-8,11|-7,11|-6,11|-5,11|-5,12|-5,13|-5,14|-5,15|-5,16|-5,17|-5,18|-5,19|-5,20|-5,21|-5,22|-5,23|-6,23|-7,23|-8,23|-9,23|-10,23|-11,23|-12,23|-13,23|-14,23|-15,23|-16,23|-17,23|-17,22|-17,21|-17,20|-17,19|-17,18|-17,17|-17,16|-17,15|-17,14|-17,13|-17,12|-17,11|-17,10|-16,10|-15,10|-14,10|-13,10|-12,10|-11,10|-10,10|-9,10|-8,10|-7,10|-6,10|-5,10|-4,10|-4,11|-4,12|-4,13|-4,14|-4,15|-4,16|-4,17|-4,18|-4,19|-4,20|-4,21|-4,22|-4,23|-4,24|-5,24|-6,24|-7,24|-8,24|-9,24|-10,24|-11,24|-12,24|-13,24|-14,24|-15,24|-16,24|-17,24|-18,24|-18,23|-18,22|-18,21|-18,20|-18,19|-18,18|-18,17|-18,16|-18,15|-18,14|-18,13|-18,12|-18,11|-18,10|-18,9|-17,9|-16,9|-15,9|-14,9|-13,9|-12,9|-11,9|-10,9|-9,9|-8,9|-7,9|-6,9|-5,9|-4,9|-3,9|-3,10|-3,11|-3,12|-3,13|-3,14|-3,15|-3,16|-3,17|-3,18|-3,19|-3,20|-3,21|-3,22|-3,23|-3,24|-3,25|-4,25|-5,25|-6,25|-7,25|-8,25|-9,25|-10,25|-11,25|-12,25|-13,25|-14,25|-15,25|-16,25|-17,25|-18,25|-19,25|-19,24|-19,23|-19,22|-19,21|-19,20|-19,19|-19,18|-19,17|-19,16|-19,15|-19,14|-19,13|-19,12|-19,11|-19,10|-19,9|-19,8|-18,8|-17,8|-16,8|-15,8|-14,8|-13,8|-12,8|-11,8|-10,8|-9,8|-8,8|-7,8|-6,8|-5,8|-4,8|-3,8|-2,8|-2,9|-2,10|-2,11|-2,12|-2,13|-2,14|-2,15|-2,16|-2,17|-2,18|-2,19|-2,20|-2,21|-2,22|-2,23|-2,24|-2,25|-2,26|-3,26|-4,26|-5,26|-6,26|-7,26|-8,26|-9,26|-10,26|-11,26|-12,26|-13,26|-14,26|-15,26|-16,26|-17,26|-18,26|-19,26|-20,26|-20,25|-20,24|-20,23|-20,22|-20,21|-20,20|-20,19|-20,18|-20,17|-20,16|-20,15|-20,14|-20,13|-20,12|-20,11|-20,10|-20,9|-20,8|-20,7|-19,7|-18,7|-17,7|-16,7|-15,7|-14,7|-13,7|-12,7|-11,7|-10,7|-9,7|-8,7|-7,7|-6,7|-5,7|-4,7|-3,7|-2,7|-1,7|-1,8|-1,9|-1,10|-1,11|-1,12|-1,13|-1,14|-1,15|-1,16|-1,17|-1,18|-1,19|-1,20|-1,21|-1,22|-1,23|-1,24|-1,25|-1,26|-1,27|-2,27|-3,27|-4,27|-5,27|-6,27|-7,27|-8,27|-9,27|-10,27|-11,27|-12,27|-13,27|-14,27|-15,27|-16,27|-17,27|-18,27|-19,27|-20,27|-21,27|-21,26|-21,25|-21,24|-21,23|-21,22|-21,21|-21,20|-21,19|-21,18|-21,17|-21,16|-21,15|-21,14|-21,13|-21,12|-21,11|-21,10|-21,9|-21,8|-21,7|-21,6|-20,6|-19,6|-18,6|-17,6|-16,6|-15,6|-14,6|-13,6|-12,6|-11,6|-10,6|-9,6|-8,6|-7,6|-6,6|-5,6|-4,6|-3,6|-2,6|-1,6|0,6|0,7|0,8|0,9|0,10|0,11|0,12|0,13|0,14|0,15|0,16|0,17|0,18|0,19|0,20|0,21|0,22|0,23|0,24|0,25|0,26|0,27|0,28|-1,28|-2,28|-3,28|-4,28|-5,28|-6,28|-7,28|-8,28|-9,28|-10,28|-11,28|-12,28|-13,28|-14,28|-15,28|-16,28|-17,28|-18,28|-19,28|-20,28|-21,28|-22,28|-22,27|-22,26|-22,25|-22,24|-22,23|-22,22|-22,21|-22,20|-22,19|-22,18|-22,17|-22,16|-22,15|-22,14|-22,13|-22,12|-22,11|-22,10|-22,9|-22,8|-22,7|-22,6|-22,5|-21,5|-20,5|-19,5|-18,5|-17,5|-16,5|-15,5|-14,5|-13,5|-12,5|-11,5|-10,5|-9,5|-8,5|-7,5|-6,5|-5,5|-4,5|-3,5|-2,5|-1,5|0,5|1,5|1,6|1,7|1,8|1,9|1,10|1,11|1,12|1,13|1,14|1,15|1,16|1,17|1,18|1,19|1,20|1,21|1,22|1,23|1,24|1,25|1,26|1,27|1,28|1,29|0,29|-1,29|-2,29|-3,29|-4,29|-5,29|-6,29|-7,29|-8,29|-9,29|-10,29|-11,29|-12,29|-13,29|-14,29|-15,29|-16,29|-17,29|-18,29|-19,29|-20,29|-21,29|-22,29|-23,29|-23,28|-23,27|-23,26|-23,25|-23,24|-23,23|-23,22|-23,21|-23,20|-23,19|-23,18|-23,17|-23,16|-23,15|-23,14|-23,13|-23,12|-23,11|-23,10|-23,9|-23,8|-23,7|-23,6|-23,5|-23,4|-22,4|-21,4|-20,4|-19,4|-18,4|-17,4|-16,4|-15,4|-14,4|-13,4|-12,4|-11,4|-10,4|-9,4|-8,4|-7,4|-6,4|-5,4|-4,4|-3,4|-2,4|-1,4|0,4|1,4|2,4|2,5|2,6|2,7|2,8|2,9|2,10|2,11|2,12|2,13|2,14|2,15|2,16|2,17|2,18|2,19|2,20|2,21|2,22|2,23|2,24|2,25|2,26|2,27|2,28|2,29|2,30|1,30|0,30|-1,30|-2,30|-3,30|-4,30|-5,30|-6,30|-7,30|-8,30|-9,30|-10,30|-11,30|-12,30|-13,30|-14,30|-15,30|-16,30|-17,30|-18,30|-19,30|-20,30|-21,30|-22,30|-23,30|-24,30|-24,29|-24,28|-24,27|-24,26|-24,25|-24,24|-24,23|-24,22|-24,21|-24,20|-24,19|-24,18|-24,17|-24,16|-24,15|-24,14|-24,13|-24,12|-24,11|-24,10|-24,9|-24,8|-24,7|-24,6|-24,5|-24,4|-24,3|-23,3|-22,3|-21,3|-20,3|-19,3|-18,3|-17,3|-16,3|-15,3|-14,3|-13,3|-12,3|-11,3|-10,3|-9,3|-8,3|-7,3|-6,3|-5,3|-4,3|-3,3|-2,3|-1,3|0,3|1,3|2,3|3,3|3,4|3,5|3,6|3,7|3,8|3,9|3,10|3,11|3,12|3,13|3,14|3,15|3,16|3,17|3,18|3,19|3,20|3,21|3,22|3,23|3,24|3,25|3,26|3,27|3,28|3,29|3,30|3,31|2,31|1,31|0,31|-1,31|-2,31|-3,31|-4,31|-5,31|-6,31|-7,31|-8,31|-9,31|-10,31|-11,31|-12,31|-13,31|-14,31|-15,31|-16,31|-17,31|-18,31|-19,31|-20,31|-21,31|-22,31|-23,31|-24,31|-25,31|-25,30|-25,29|-25,28|-25,27|-25,26|-25,25|-25,24|-25,23|-25,22|-25,21|-25,20|-25,19|-25,18|-25,17|-25,16|-25,15|-25,14|-25,13|-25,12|-25,11|-25,10|-25,9|-25,8|-25,7|-25,6|-25,5|-25,4|-25,3|-25,2|-24,2|-23,2|-22,2|-21,2|-20,2|-19,2|-18,2|-17,2|-16,2|-15,2|-14,2|-13,2|-12,2|-11,2|-10,2|-9,2|-8,2|-7,2|-6,2|-5,2|-4,2|-3,2|-2,2|-1,2|0,2|1,2|2,2|3,2|4,2|4,3|4,4|4,5|4,6|4,7|4,8|4,9|4,10|4,11|4,12|4,13|4,14|4,15|4,16|4,17|4,18|4,19|4,20|4,21|4,22|4,23|4,24|4,25|4,26|4,27|4,28|4,29|4,30|4,31|4,32|3,32|2,32|1,32|0,32|-1,32|-2,32|-3,32|-4,32|-5,32|-6,32|-7,32|-8,32|-9,32|-10,32|-11,32|-12,32|-13,32|-14,32|-15,32|-16,32|-17,32|-18,32|-19,32|-20,32|-21,32|-22,32|-23,32|-24,32|-25,32|-26,32|-26,31|-26,30|-26,29|-26,28|-26,27|-26,26|-26,25|-26,24|-26,23|-26,22|-26,21|-26,20|-26,19|-26,18|-26,17|-26,16|-26,15|-26,14|-26,13|-26,12|-26,11|-26,10|-26,9|-26,8|-26,7|-26,6|-26,5|-26,4|-26,3|-26,2|-26,1|-25,1|-24,1|-23,1|-22,1|-21,1|-20,1|-19,1|-18,1|-17,1|-16,1|-15,1|-14,1|-13,1|-12,1|-11,1|-10,1|-9,1|-8,1|-7,1|-6,1|-5,1|-4,1|-3,1|-2,1|-1,1|0,1|1,1|2,1|3,1|4,1|5,1|5,2|5,3|5,4|5,5|5,6|5,7|5,8|5,9|5,10|5,11|5,12|5,13|5,14|5,15|5,16|5,17|5,18|5,19|5,20|5,21|5,22|5,23|5,24|5,25|5,26|5,27|5,28|5,29|5,30|5,31|5,32|5,33|4,33|3,33|2,33|1,33|0,33|-1,33|-2,33|-3,33|-4,33|-5,33|-6,33|-7,33|-8,33|-9,33|-10,33|-11,33|-12,33|-13,33|-14,33|-15,33|-16,33|-17,33|-18,33|-19,33|-20,33|-21,33|-22,33|-23,33|-24,33|-25,33|-26,33|-27,33|-27,32|-27,31|-27,30|-27,29|-27,28|-27,27|-27,26|-27,25|-27,24|-27,23|-27,22|-27,21|-27,20|-27,19|-27,18|-27,17|-27,16|-27,15|-27,14|-27,13|-27,12|-27,11|-27,10|-27,9|-27,8|-27,7|-27,6|-27,5|-27,4|-27,3|-27,2|-27,1|-27,0|-26,0|-25,0|-24,0|-23,0|-22,0|-21,0|-20,0|-19,0|-18,0|-17,0|-16,0|-15,0|-14,0|-13,0|-12,0|-11,0|-10,0|-9,0|-8,0|-7,0|-6,0|-5,0|-4,0|-3,0|-2,0|-1,0|0,0".Split('|');
  for(int j=0;j<xy.Length;j++){var n=xy[j].Split(',');Put(j+1,new Point(int.Parse(n[0]),int.Parse(n[1])));}
 }
 public Place Put(int id,Point at){
  if(ByID.ContainsKey(id)&&ByID[id].Pos!=at||Grid.ContainsKey(at)&&Grid[at].Id!=id)
    throw new Exception("Номер штата расходится с координатами, обход приостановлен.");
  if(!ByID.ContainsKey(id)){Place p=new Place(id,at);Grid[at]=p;ByID[id]=p;}
  return ByID[id];
 }
 public string Key(Place p,int d){return p.Id+"_"+d;}
 public int Plan(Place start){
  // Breadth first through known neighbours. Prioritize unrecorded states, then verify every outer edge.
  var q=new Queue<Place>();var dir=new Dictionary<int,int>();dir[start.Id]=-1;q.Enqueue(start);
  int pending=-1;
  while(q.Count>0){
   var p=q.Dequeue();
   foreach(int d in new int[]{0,3,2,1}){
    Place v;int first=p==start?d:dir[p.Id];
    if(!Grid.TryGetValue(HD.Neighbour(p.Pos,d),out v)){
     if(pending<0&&!Walls.Contains(Key(p,d)))pending=first;continue;
    }
    if(!v.Done)return first;
    if(!dir.ContainsKey(v.Id)){dir[v.Id]=first;q.Enqueue(v);}
   }
  }
  return pending;
 }
 public bool Complete(){
  return ByID.Values.All(p=>p.Done&&Enumerable.Range(0,4).All(d=>Grid.ContainsKey(HD.Neighbour(p.Pos,d))||Walls.Contains(Key(p,d))));
 }
}

class Tie {
 const int W=876,H=355,R=15;
 static bool UI(int x,int y,int r){return (x>=779-r&&y<=57+r)||(x>=353-r&&x<=519+r&&y>=268-r&&y<=315+r);}
 public static string Solve(int[] p,byte[] a,byte[] b){
 int xx=p[3],yy=p[4],shift=xx+W*yy;
 int r=R+20;
 int xl=Math.Max(r,r-xx),yl=Math.Max(r,r-yy),xr=Math.Min(W-r,W-r-xx),yr=Math.Min(H-r,H-r-yy);
 if(xr<=xl||yr<=yl)return "";
 int step=Math.Max(2,(int)Math.Sqrt((xr-xl)*(yr-yl)/1400.0));
 List<int> pts=new List<int>(),sm=new List<int>();
 for(int y=yl;y<yr;y+=step)for(int x=xl;x<xr;x+=step){
 if(UI(x,y,1)||UI(x+xx,y+yy,R))continue;
 int i=y*W+x;
 int g=Math.Abs(b[i+2]-b[i-2])+Math.Abs(b[i+2*W]-b[i-2*W]);
 if(g>=13)pts.Add(i);
 else if(g>=3)sm.Add(i);
 }
 int qual=pts.Count, cap=32;
 if(pts.Count<20){pts=sm;cap=7;}
 if(pts.Count<9)return "";
 int n=Math.Min(pts.Count,144);
 int[] ix=new int[n],v=new int[n];
 for(int j=0;j<n;j++){ix[j]=pts[j*pts.Count/n];v[j]=b[ix[j]];}
 int best=Int32.MaxValue,alt=Int32.MaxValue,bx=0,by=0;
 int[] costs=new int[(2*R+1)*(2*R+1)];int pos=0;
 for(int y=-R;y<=R;y++)for(int x=-R;x<=R;x++){
 int s=0,k=shift+y*W+x;
 for(int l=0;l<n;l++){
 int dif=a[ix[l]+k]-v[l];
 if(dif<0)dif=-dif;
 s+=dif>cap?cap:dif;
 }
 costs[pos++]=s;
 if(s<best){best=s;bx=x;by=y;}
 }
 pos=0;
 for(int y=-R;y<=R;y++)for(int x=-R;x<=R;x++){
 int c=costs[pos++];if((Math.Abs(x-bx)>2||Math.Abs(y-by)>2)&&c<alt)alt=c;
 }
 return String.Join("\t",p[1],p[2],xx+bx,yy+by,best,alt,n,qual,bx,by);
 }
}

public static class HDLabels {
 // Detect label bars on a reduced working copy, but keep exact native pixels.
 public static unsafe int Extract(Bitmap field,string stem){
 const int H=355;
 int W=HD.Round(field.Width*355.0/field.Height);
 using(var b=Survey.Portion(field,new Rectangle(0,0,field.Width,field.Height),W,H)){
  var d=b.LockBits(new Rectangle(0,0,W,H),ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
 int stride=d.Stride;
 var data=new List<string>();
 byte[] mask=new byte[W*H];
 for(int y=0;y<H;y++){
 byte* a=(byte*)d.Scan0+y*stride;
 for(int x=0;x<W;x++,a+=4){
 int r=a[2],g=a[1],v=a[0];
 if(x>W-100&&y<=56||x>W/2-90&&x<W/2+90&&y>266&&y<315)continue;
 if(r>=148&&r<219&&g<133&&r-g>60&&v<132&&v>36&&g-v<31)mask[x+y*W]=1;
 if(r>=70&&r<=143&&g>=73&&g<146&&Math.Abs(r-g)<=10&&Math.Abs(g-v)<22)mask[x+y*W]=2;
 }}
 var boxes=new List<int[]>();
 for(int t=1;t<=2;t++){
 int[] hist=new int[W];
 for(int y=0;y<H;y++){
 int start=-1,end=-1;
 for(int x=0;x<=W;x++){
 if(x<W){
 if(mask[y*W+x]==t)hist[x]++;
 if(y>=11&&mask[(y-11)*W+x]==t)hist[x]--;
 if(hist[x]>=5){if(start<0)start=x;end=x;}
 }
 if(start>=0&&(x==W||x-end>3)){
 int len=end-start+1;
 if(len>=31&&len<=155&&y>=10){
 int q=0;
 for(int i=start;i<=end;i++)q+=hist[i];
 if(q>=len*5.45){
 int[] box=new int[]{start,y-5,end,q,t};
 bool insert=true;
 for(int i=boxes.Count-1;i>=0;i--){
 int[] z=boxes[i];if(box[1]-z[1]>15)break;
 if(Math.Min(end,z[2])-Math.Max(start,z[0])>Math.Min(len,z[2]-z[0])*.65&&Math.Abs(z[1]-box[1])<10){
 if(z[3]>=q){insert=false;break;}boxes.RemoveAt(i);
 }}
 if(insert)boxes.Add(box);
 }}
 start=-1;
 }
 }}
 }

 b.UnlockBits(d);
 double sx=field.Width/(double)W,sy=field.Height/(double)H;
 var cuts=boxes.Where(q=>q[2]-q[0]>30).OrderBy(q=>q[1]).Take(140).ToList();
 if(cuts.Count==0)return 0;
 int width=HD.Round(182*sx),height=HD.Round(24*sy);
 using(var sheet=new Bitmap(width,height*cuts.Count,PixelFormat.Format24bppRgb)){
  using(var g=Graphics.FromImage(sheet)){
   g.Clear(Color.FromArgb(24,38,48));
   data.Add("row;field_left;field_top;pixel_width;pixel_height;sheet_top;bar_colour;near_edge");
   for(int k=0;k<cuts.Count;k++){
    int[] q=cuts[k];
    int x=Math.Max(0,HD.Round((q[0]-10)*sx)),y=Math.Max(0,HD.Round((q[1]-11)*sy));
    int w=Math.Min(width,Math.Min(field.Width-x,HD.Round((q[2]+12)*sx)-x)),h=Math.Min(height,field.Height-y);
    Rectangle crop=new Rectangle(x,y,w,h);
    using(var part=field.Clone(crop,PixelFormat.Format24bppRgb))g.DrawImageUnscaled(part,0,k*height);
    data.Add(String.Join(";",k+1,x,y,w,h,k*height,q[4]==1?"red":"grey",x==0||x+w==field.Width||y==0||y+h==field.Height?1:0));
   }
  }
  HD.PNG(sheet,stem+".png");HD.Write(stem+".csv",String.Join("\r\n",data)+"\r\n");
 }
 return cuts.Count;
 }}
}

public sealed class HDRender {
 public readonly double S;
 readonly int radius,ry;
 public HDRender(int h){S=h/522.0;radius=HD.Round(HD.W*S);ry=HD.Round(HD.H*S);}
 unsafe byte[] Gray(Shot q){
  byte[] gray=new byte[876*355];
  using(var b=new Bitmap(q.File)){
   int w=b.Width,h=b.Height;
   var d=b.LockBits(new Rectangle(0,0,w,h),ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
   int f=Math.Max(0,HD.Round(S*.26));
   for(int y=0;y<355;y++){
    double k=S/(1-HD.K*(y-180.5));int v=HD.Round((y-180.5)*k+181*S-.5);
    if(v<f||v>=h-f)continue;
    byte* pt=(byte*)d.Scan0+v*d.Stride;
    for(int x=0;x<876;x++){
     int u=HD.Round((x-437.5)*k+w*.5-.5);
     if(u<f||u>=w-f)continue;
     int i=4*u+1;
     gray[y*876+x]=(byte)((pt[i-f*4]+pt[i+f*4]+pt[i-f*d.Stride]+pt[i+f*d.Stride])/4);
    }
   }
   b.UnlockBits(d);
  }
  return gray;
 }
 class Constraint {public Shot Other;public double X,Y,Weight;}
 public int Align(List<Shot> photos){
  var gray=new byte[photos.Count][];int ties=0;
  var graph=photos.ToDictionary(a=>a,a=>new List<Constraint>());
  System.Threading.Tasks.Parallel.For(0,photos.Count,new System.Threading.Tasks.ParallelOptions{MaxDegreeOfParallelism=4},i=>gray[i]=Gray(photos[i]));
  for(int i=0;i<photos.Count;i++){
   Shot a=photos[i];a.X=a.Center.X;a.Y=a.Center.Y;
   for(int j=0;j<i;j++){
    Shot b=photos[j];int dx=b.Center.X-a.Center.X,dy=b.Center.Y-a.Center.Y;
    if(Math.Abs(dx)>770||Math.Abs(dy)>260)continue;
    string s=Tie.Solve(new[]{0,i,j,dx,dy},gray[i],gray[j]);if(s=="")continue;
    var u=s.Split('\t').Select(int.Parse).ToArray();
    double cost=u[4]/(double)u[6],contrast=(u[5]-u[4])/(double)(u[5]+u[6]);
    if(u[7]<20||cost>11||contrast<.25||Math.Abs(u[8])>12||Math.Abs(u[9])>12)continue;
    double wt=22*contrast*contrast/(1+cost/10);
    graph[a].Add(new Constraint{Other=b,X=u[2],Y=u[3],Weight=wt});
    graph[b].Add(new Constraint{Other=a,X=-u[2],Y=-u[3],Weight=wt});ties++;
   }
  }
  for(int pass=0;pass<72;pass++)foreach(var a in photos){
   double w=.085,x=w*a.Center.X,y=w*a.Center.Y;
   foreach(var e in graph[a]){
    double px=e.Other.X-e.X,py=e.Other.Y-e.Y;
    double wt=e.Weight;if(pass>10)wt/=1+Math.Pow(Math.Max(Math.Abs(a.X-px),Math.Abs(a.Y-py))/3,2);
    x+=px*wt;y+=py*wt;w+=wt;
   }
   a.X=a.Center.X+Math.Min(8,Math.Max(-8,x/w-a.Center.X));
   a.Y=a.Center.Y+Math.Min(8,Math.Max(-8,y/w-a.Center.Y));
  }
  return ties;
 }
 unsafe void Paint(Shot q,BitmapData dst,byte[] score,int[] edges){
  int w=radius*2,h=ry*2;
  using(var b=new Bitmap(q.File)){
   int fw=b.Width,fh=b.Height;double cx=radius+q.X*S,cy=ry+q.Y*S;
   if(fw<800*S||fh<350*S||fh>360*S)throw new Exception("Размер исходника не соответствует журналу.");
   var src=b.LockBits(new Rectangle(0,0,fw,fh),ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
   bool card=false;int count=0;
   for(int i=90;i<176;i+=3){
    byte* sample=(byte*)src.Scan0+src.Stride*HD.Round(293*S)+4*HD.Round(fw*.5+i*S);
    if(sample[0]>sample[1]+8&&sample[0]>sample[2]+15&&sample[0]>=90)count++;
   }
   card=count>11;
   fixed(byte* rank=score){
    for(int y=Math.Max(0,(int)(cy-192*S));y<Math.Min(h,(int)(cy+175*S));y++){
     double dv=(y+.5-cy)/S,k=1/(1-HD.K*dv);
     double v=dv*k+181,ty=v*S-.5;
     if(ty<1||ty>=fh-2)continue;
     int iy=(int)ty,jy=(int)((ty-iy)*256);
     int xl=Math.Max(edges[y],(int)Math.Ceiling(cx-.5+(1.5-fw*.5)/k));
     int xr=Math.Min(w-edges[y],(int)Math.Floor(cx-.5+(fw*.5-1.5)/k));
     byte* at=(byte*)src.Scan0+iy*src.Stride;
     int* dest=(int*)((byte*)dst.Scan0+y*dst.Stride);
     byte* r=rank+y*w;
     double tx=(xl+.5-cx)*k+fw*.5-.5;
     int pad=HD.Round(Math.Min(v,355-v));
     double half=fw/(2*S);
     for(int x=xl;x<xr;x++,tx+=k){
      double u=(tx+.5)/S-half;
      if(u>half-104&&v<59||v>265&&v<315&&u> -88&&u<(card?190:86))continue;
      int p=1+Math.Max(0,Math.Min(195,Math.Min(pad,(int)(half-Math.Abs(u)))+(int)(27-Math.Abs(u)*.044)));
      if(p<=r[x])continue;
      int ix=(int)tx,jx=(int)((tx-ix)*256);
      byte* a=at+4*ix;byte* c=a+src.Stride;
      int l=(256-jx)*(256-jy),m=jx*(256-jy),n=(256-jx)*jy,o=jx*jy;
      int blue=(a[0]*l+a[4]*m+c[0]*n+c[4]*o+32768)>>16;
      int green=(a[1]*l+a[5]*m+c[1]*n+c[5]*o+32768)>>16;
      int red=(a[2]*l+a[6]*m+c[2]*n+c[6]*o+32768)>>16;
      dest[x]=unchecked((int)0xff000000)|(red<<16)|(green<<8)|blue;r[x]=(byte)p;
     }
    }
   }
   b.UnlockBits(src);
  }
 }
 public Point? Build(Place state,string folder,Action guard){
  var a=state.Shots;
  int w=radius*2,h=ry*2,links=Align(a);guard();
  var meta=new StringBuilder("frame;time;camera_x;camera_y;registered_x;registered_y;scale;number_of_matches\r\n");
  byte[] score=new byte[w*h];int[] edges=new int[h];
  for(int y=0;y<h;y++)edges[y]=(int)Math.Ceiling(Math.Abs((y+.5-ry)/ry)*radius-.5);
  using(var map=new Bitmap(w,h,PixelFormat.Format32bppRgb)){
   var dst=map.LockBits(new Rectangle(0,0,w,h),ImageLockMode.WriteOnly,PixelFormat.Format32bppRgb);
   try{
    foreach(var q in a){
     guard();Paint(q,dst,score,edges);
     meta.AppendLine(String.Join(";",q.N,q.Time,q.Center.X,q.Center.Y,HD.Num(q.X),HD.Num(q.Y),HD.Num(S),links));
    }
   }finally{map.UnlockBits(dst);}
   for(int y=0;y<h;y++)for(int x=edges[y];x<w-edges[y];x++)if(score[y*w+x]==0){
    return new Point(HD.Round((x-radius)/S),HD.Round((y-ry)/S));
   }
   string name=Path.Combine(folder,"maps",state.Id.ToString());
   HD.Write(name+".csv",meta.ToString());
   HD.JPG(map,name+".jpg",97);
   using(var thumb=Survey.Portion(map,new Rectangle(0,0,w,h),420,298))
    HD.JPG(thumb,Path.Combine(folder,"mini",state.Id+".jpg"),92);
   using(var mid=Survey.Portion(map,new Rectangle(0,0,w,h),2100,1486))
    HD.JPG(mid,Path.Combine(folder,"mid",state.Id+".jpg"),93);
  }
  return null;
 }
}

public sealed class HDStore {
 public readonly string Folder;
 public readonly WorldHD World=new WorldHD();
 public readonly int Width,Height;
 public readonly bool Lossless;
 public int Count,Done,Last,Skipped;
 public double Half{get{return Width*261.0/Height;}}
 public string FileAt(string file){return Path.Combine(Folder,file);}
 const string view=@"<!doctype html>
<html lang=""ru""><head>
<meta charset=""utf-8""><meta name=""viewport"" content=""width=device-width,initial-scale=1"">
<title>Обзор штатов · MapSurvey HD</title>
<style>
*{box-sizing:border-box} body{margin:0;color:#eaf1f4;font:15px/1.45 ""Segoe UI"",sans-serif;background:#0b1821}
header,footer,.row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
body{display:flex;flex-direction:column;height:100dvh}header,footer{padding:14px 20px;background:#102633}header{border-bottom:1px solid #264352}
b{font-weight:600}header b{font-size:19px;letter-spacing:-.4px;margin-right:8px}small,#stats,footer{font-size:14px;color:#a6bbc6}
button,a,input{font:inherit;color:inherit;background:#203d4e;border:1px solid #36566a;padding:7px 12px;border-radius:7px;text-decoration:none}
button,a{cursor:pointer}button:hover,a:hover{background:#315c6b}input{width:125px;background:#091b25}form{display:flex;gap:5px}
form button,#open{color:#052929;background:#66d5be;border-color:transparent;font-weight:600}#stats{margin-right:auto}main{position:relative;flex:1;min-height:60px;overflow:hidden}
canvas{position:absolute;width:100%;height:100%;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}
#info{position:absolute;top:15px;left:15px;background:#112a38f5;border:1px solid #385665;border-radius:13px;width:min(315px,94%);max-height:calc(100% - 30px);overflow:auto;padding:17px}
#close{float:right;padding:1px 9px}#title{font-size:22px;font-weight:600}#meta{margin:9px 0 15px;color:#c5d4dd;white-space:pre-line}
#info a,#info button{font-size:14px}#frames div{display:flex;align-items:center;gap:6px;margin:6px 0}#frames a{padding:3px 7px}summary{cursor:pointer;margin-top:16px}
#zoom{position:absolute;right:15px;bottom:15px;display:grid;gap:6px}#zoom button{font-size:21px;width:42px}
footer{padding:9px 20px}footer span{margin-right:auto}footer label{cursor:pointer}input[type=checkbox]{width:auto;accent-color:#66d5be}
[hidden]{display:none!important}#warn{color:#ffcb83}#error{position:absolute;right:12px;top:12px;background:#652e23;padding:5px 12px}
</style></head>
<body><header><b>Карта штатов</b><span id=""stats""></span>
<form id=""search""><input id=""number"" inputmode=""numeric"" placeholder=""№ штата"" aria-label=""Номер штата"" required><button>Найти</button></form>
<button id=""fit"">Весь мир</button><a href=""Список.csv"" download>Список CSV ↓</a></header>
<main><canvas id=""map""></canvas><div id=""error"" hidden>Не удалось открыть один из снимков</div>
<aside id=""info"" hidden><button id=""close"" title=""Скрыть"">×</button><div id=""title""></div><div id=""meta""></div>
<div class=""row""><button id=""look"">Приблизить</button><a id=""open"" target=""_blank"">Снимок HD ↗</a></div>
<details id=""photos""><summary>Исходные кадры и подписи</summary><div id=""frames""></div></details></aside>
<div id=""zoom""><button id=""plus"">+</button><button id=""minus"">−</button></div></main>
<footer><span id=""warn""></span><span>Колесо меняет масштаб · Тяни для перемещения · F5 обновляет данные</span>
<label><input id=""numbers"" type=""checkbox"" checked> Номера</label><label><input id=""borders"" type=""checkbox"" checked> Границы</label></footer>
<script src=""data.js""></script><script>
""use strict"";
const $=id=>document.getElementById(id),cv=$(""map""),ctx=cv.getContext(""2d""),ratio=904/1278,all=HDdata,byId=new Map(all.map(p=>[p[0],p]));
const n=all.filter(p=>p[3]).length;
const skips=all.filter(p=>p[7]).length;
$(""stats"").textContent=(finished?""Обход завершён"":""Проверено ""+(n+skips)+"" / ""+all.length)+""  ·  Снято ""+n+""  ·  Пропущено руин ""+skips;
$(""warn"").textContent=skips?""Серым отмечены руины без снимков"":n?""Тёмные участки ещё не сняты"":""Пока показан план обхода"";
let width,height,scale=20,cx=0,cy=0,focus=null,drag=null,queued=false,epoch=0;
const cache=new Map(),failed=new Set(),pending=new Map();
let todo=[];
const minX=Math.min(...all.map(p=>p[1]))-1,maxX=Math.max(...all.map(p=>p[1]))+1,
minY=Math.min(...all.map(p=>p[2]))-1,maxY=Math.max(...all.map(p=>p[2]))+1;
function redraw(){if(!queued){queued=true;requestAnimationFrame(draw)}}
function fit(){cx=(maxX+minX)/2;cy=(maxY+minY)/2;scale=.94*Math.min(width/(maxX-minX),height/((maxY-minY)*ratio));hide();redraw()}
function resize(){let d=Math.min(2,window.devicePixelRatio||1);width=cv.clientWidth;height=cv.clientHeight;cv.width=width*d;cv.height=height*d;ctx.setTransform(d,0,0,d,0,0);redraw()}
function zoom(f,x=width/2,y=height/2){
 const next=Math.max(2,Math.min(11600,scale*f));
 cx+=(x-width/2)*(1/scale-1/next);cy+=(y-height/2)*(1/scale-1/next)/ratio;scale=next;redraw()
}
function load(){
 while(pending.size<5&&todo.length){
  let key=todo.shift(),im=new Image();pending.set(key,im);
  im.onload=()=>{
   pending.delete(key);cache.set(key,im);
   let level=key.split(""/"")[0],limit=level===""mini""?1250:level===""mid""?12:1;
   let keys=Array.from(cache.keys()).filter(q=>q.startsWith(level+""/""));
   while(keys.length>limit)cache.delete(keys.shift());
   redraw();load()
  };
  im.onerror=()=>{pending.delete(key);failed.add(key);$(""error"").hidden=false;load()};
  im.src=key
 }
}
function want(key){if(!cache.has(key)&&!pending.has(key)&&!failed.has(key))todo.push(key);return cache.get(key)}
function draw(){
 queued=false;todo=[];ctx.clearRect(0,0,width,height);let list=[],a=scale,b=scale*ratio;
 for(let p of all){
  let x=width/2+(p[1]-cx)*a,y=height/2+(p[2]-cy)*b;
  if(Math.max(0,Math.abs(x-width/2)-width/2)/a+Math.max(0,Math.abs(y-height/2)-height/2)/b>1.003)continue;
  list.push({p,x,y,dist:Math.abs(x-width/2)/a+Math.abs(y-height/2)/b})
 }
 list.sort((s,t)=>s.dist-t.dist);
 let detail=list.find(o=>o.p[3]&&o.dist<=1.001),midCount=0;
 for(let it of list){
  let {p,x,y}=it,id=p[0],im;
  if(p[3]){
   if(a>=1120&&it===detail)im=want(""maps/""+id+"".jpg"");
   if(!im&&a>=200&&midCount++<10)im=want(""mid/""+id+"".jpg"");
   if(!im)im=want(""mini/""+id+"".jpg"")
  }
  ctx.beginPath();ctx.moveTo(x-a,y);ctx.lineTo(x,y-b);ctx.lineTo(x+a,y);ctx.lineTo(x,y+b);ctx.closePath();
  if(im){ctx.save();ctx.clip();ctx.drawImage(im,x-a,y-b,2*a,2*b);ctx.restore()}
  else{ctx.fillStyle=p[7]?""#535961"":p[3]?""#325763"":p[5]?""#61492e"":""#152b38"";ctx.fill()}
  if($(""borders"").checked||focus===p){
   ctx.lineWidth=focus===p?2.8:1;ctx.strokeStyle=focus===p?""#fbd17c"":p[3]?""#e0f7fa88"":""#294454"";ctx.stroke()
  }
  if($(""numbers"").checked&&a>26&&a<820){
   ctx.textAlign=""center"";ctx.textBaseline=""middle"";
   ctx.font=""600 ""+Math.floor(Math.min(17,a*.275))+""px Segoe UI"";
   ctx.lineWidth=3.5;ctx.strokeStyle=""#0a1e2b"";ctx.strokeText(id,x,y);
   ctx.fillStyle=p[3]?""white"":""#9eb1c1"";ctx.fillText(id,x,y)
  }
 }
 load()
}
function hide(){focus=null;$(""info"").hidden=true;redraw()}
function jump(){if(!focus)return;scale=Math.max(170,Math.min((width-350)*.46,height*.65));cx=focus[1]-(width>680?160/scale:0);cy=focus[2];redraw()}
function show(p,go){
 focus=p;$(""info"").hidden=false;$(""title"").textContent=""Штат № ""+p[0];
 $(""meta"").textContent=p[7]?""Руины · Съёмка пропущена""+(p[5]?""\nРанее сохранено кадров ""+p[5]:""""):(p[3]?""Площадь проверена"":p[5]?""Съёмка не завершена"":""Ещё не снят"")+(p[4]?"" · Руины"":"""")+""\nКадров ""+p[5]+(p[6]?""\nПоследний кадр ""+p[6]:"""");
 $(""open"").hidden=$(""photos"").hidden=!p[3];$(""open"").href=""maps/""+p[0]+"".jpg"";$(""photos"").open=false;$(""frames"").textContent="""";
 if(p[3]){let s=document.createElement(""script"");s.src=""maps/""+p[0]+"".js"";s.onload=()=>s.remove();document.body.append(s)}
 if(go)jump();redraw()
}
window.showFrames=(id,rows)=>{
 if(!focus||focus[0]!==id)return;
 $(""frames"").textContent="""";
 for(let [num,t,x,y,bars] of rows){
  let div=document.createElement(""div""),stem=id+""/""+String(num).padStart(3,""0"");div.title=t+"" · X ""+x+"" · Y ""+y;
  let link=(label,href)=>{let a=document.createElement(""a"");a.textContent=label;a.href=href;a.target=""_blank"";div.append(a)};
  link(""№ ""+num,""raw/""+stem+"".""+ext);if(bars)link(""Подписи"",""labels/""+stem+"".png"");link(""Рамка"",""proof/""+stem+"".png"");$(""frames"").append(div)
 }
};
cv.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,cx,cy};cv.setPointerCapture(e.pointerId)};
cv.onpointermove=e=>{if(!drag)return;cx=drag.cx-(e.clientX-drag.x)/scale;cy=drag.cy-(e.clientY-drag.y)/(scale*ratio);redraw()};
cv.onpointerup=e=>{
 if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4){
 let x=cx+(e.offsetX-width/2)/scale,y=cy+(e.offsetY-height/2)/(scale*ratio);
 let p=all.find(p=>Math.abs(p[1]-x)+Math.abs(p[2]-y)<=1);if(p)show(p,false);else hide()
 }drag=null
};
cv.onpointercancel=()=>drag=null;
cv.addEventListener(""wheel"",e=>{e.preventDefault();zoom(Math.pow(1.33,-Math.sign(e.deltaY)),e.offsetX,e.offsetY)},{passive:false});
$(""search"").onsubmit=e=>{e.preventDefault();let p=byId.get(Number($(""number"").value.trim().replace(/^[№#]/,"""")));
 if(p){$(""warn"").textContent="""";show(p,true)}else $(""warn"").textContent=""Такого номера пока нет в списке""};
$(""numbers"").onchange=$(""borders"").onchange=redraw;$(""plus"").onclick=()=>zoom(1.6);$(""minus"").onclick=()=>zoom(1/1.6);
$(""fit"").onclick=fit;$(""close"").onclick=hide;$(""look"").onclick=jump;window.onresize=resize;resize();fit();
</script></body></html>
";
 public HDStore(string folder,int width,int height,bool lossless){
  Folder=folder;Directory.CreateDirectory(folder);
  foreach(string dir in new[]{"maps","mid","mini","raw","labels","proof"})Directory.CreateDirectory(FileAt(dir));
  string cfg=FileAt("settings.txt");
  if(File.Exists(cfg)){
   var v=File.ReadAllText(cfg).Trim().Split(';');
   if(v.Length!=4||v[0]!="hd1")throw new Exception("Формат проекта не поддерживается.");
   Width=int.Parse(v[1]);Height=int.Parse(v[2]);Lossless=v[3]=="png";
   if(width!=Width||height!=Height)throw new Exception("Для продолжения нужен прежний размер клиентской области "+Width+" × "+Height+".");
  }else{
   Width=width;Height=height;Lossless=lossless;
   HD.Write(cfg,"hd1;"+width+";"+height+";"+(lossless?"png":"jpg"));
  }
  string csv=FileAt("frames.csv");
  if(!File.Exists(csv))HD.Write(csv,"time_local;state;axis_se;axis_sw;shot;target;camera_x;camera_y;quality;notice;labels;frame;proof\r\n");
  if(!File.Exists(FileAt("events.csv")))HD.Write(FileAt("events.csv"),"time_local;event;state;axis_se;axis_sw;direction\r\n");
  Load();HD.Write(FileAt("Карта.html"),view);Publish();
  if(repaired>0&&Done>Skipped)Panorama();
 }
 public Place Identify(int id){
  if(!World.ByID.ContainsKey(id))throw new Exception("Для старта выбери уже известный штат, например № 1117. Новые штаты добавляются при переходах.");
  return World.ByID[id];
 }
 int repaired;
 void RecheckNotices(){
  // Only projects created with the earlier fixed-width detector need this pass.
  string marker=FileAt("notice-v2.txt");
  if(File.Exists(marker))return;
  foreach(Place p in World.ByID.Values.Where(x=>!x.Skipped&&x.Shots.Count>=2)){
   int yes=0;
   foreach(int i in new[]{p.Shots.Count-1,p.Shots.Count/2,0}.Distinct()){
    string proof=FileAt("proof/"+p.Id+"/"+p.Shots[i].N.ToString("D3")+".png");
    if(!File.Exists(proof))continue;
    using(var header=new Bitmap(proof)){
     if(header.Width>=420&&header.Height>=150&&Region.Ruins(header)&&Region.Number(header)==p.Id.ToString())yes++;
    }
    if(yes==2)break;
   }
   if(yes<2)continue;
   string now=HD.Now();
   HD.Add(FileAt("events.csv"),String.Join(";",now,"skip_ruins",p.Id,p.Pos.X,p.Pos.Y,-1));
   FinishRuins(p,now);repaired++;
  }
  HD.Write(marker,HD.Now()+"   Подтверждено руин по прежним кадрам — "+repaired);
 }
 void Load(){
  var complete=new HashSet<int>();
  foreach(var row in File.ReadLines(FileAt("events.csv")).Skip(1)){
   if(String.IsNullOrWhiteSpace(row))continue;
   var c=row.Split(';');if(c.Length!=6)throw new Exception("Повреждён журнал событий. Снимки сохранены.");
   var p=World.Put(int.Parse(c[2]),new Point(int.Parse(c[3]),int.Parse(c[4])));p.Seen=true;Last=p.Id;
   if(c[1]=="edge")World.Walls.Add(World.Key(p,int.Parse(c[5])));
   if(c[1]=="skip_ruins")FinishRuins(p,c[0]);
   if(c[1]=="complete"){complete.Add(p.Id);p.End=c[0];}
  }
  foreach(var row in File.ReadLines(FileAt("frames.csv")).Skip(1)){
   if(String.IsNullOrWhiteSpace(row))continue;
   var c=row.Split(';');if(c.Length!=13)throw new Exception("Повреждён журнал кадров. Снимки сохранены.");
   var p=World.Put(int.Parse(c[1]),new Point(int.Parse(c[2]),int.Parse(c[3])));p.Seen=true;
   string file=FileAt(c[11]);
   if(!File.Exists(file)||!File.Exists(FileAt(c[12])))throw new Exception("Не найден файл кадра "+c[11]+" или его заголовок.");
   p.Shots.Add(new Shot{File=file,Time=c[0],N=int.Parse(c[4]),Slot=int.Parse(c[5]),Center=new Point(int.Parse(c[6]),int.Parse(c[7])),Ruins=c[9]=="ruins"});Count++;
  }
  RecheckNotices();
  foreach(var id in complete){
   Place p=World.ByID[id];
   if(!p.Done&&p.Shots.Count>=27&&new[]{"maps","mid","mini"}.All(x=>File.Exists(FileAt(x+"/"+id+".jpg")))){
    p.Done=true;Done++;
   }
  }
 }
 void FinishRuins(Place p,string time){
  if(p.Done)return;
  p.Skipped=true;p.Done=true;p.End=time;Skipped++;Done++;
 }
 public bool SkipRuins(Place p,Sight title){
  if(HD.Number(title)!=p.Id)throw new Exception("Изменился номер при проверке руин.");
  if(p.Done)return p.Skipped;
  if(!title.Ruined)return false;
  Mark(p,"skip_ruins",-1);Publish();return true;
 }
 public void Mark(Place p,string ev,int d){
  string time=HD.Now();
  if(ev=="complete")WriteFrames(p);
  HD.Add(FileAt("events.csv"),String.Join(";",time,ev,p.Id,p.Pos.X,p.Pos.Y,d));
  Last=p.Id;p.Seen=true;
  if(ev=="edge")World.Walls.Add(World.Key(p,d));
  if(ev=="skip_ruins")FinishRuins(p,time);
  if(ev=="complete"){p.End=time;p.Done=true;Done++;}
 }
 void WriteFrames(Place p){
  var rows=new StringBuilder("window.showFrames("+p.Id+",[");
  foreach(Shot q in p.Shots){
   string stem=p.Id+"/"+q.N.ToString("D3");
   rows.AppendLine("["+q.N+",'"+q.Time.Substring(0,19)+"',"+q.Center.X+","+q.Center.Y+","+(File.Exists(FileAt("labels/"+stem+".png"))?1:0)+"],");
  }
  HD.Write(FileAt("maps/"+p.Id+".js"),rows.ToString()+"]);");
 }
 public void Save(Place p,Point loc,int slot,Bitmap field,Bitmap proof,Sight s,string time){
  if(p.Skipped||s.Ruined)throw new Exception("Съёмка руин отключена.");
  if(HD.Number(s)!=p.Id||HD.Camera(s)!=loc)throw new Exception("Несогласованная позиция кадра.");
  foreach(string k in new[]{"raw","labels","proof"})Directory.CreateDirectory(FileAt(k+"/"+p.Id));
  int n=p.Shots.Count==0?1:p.Shots.Last().N+1;
  string stem;
  do{stem=p.Id+"/"+n.ToString("D3");n++;}while(File.Exists(FileAt("raw/"+stem+".jpg"))||File.Exists(FileAt("raw/"+stem+".png"))||File.Exists(FileAt("proof/"+stem+".png")));
  n--;
  string path="raw/"+stem+(Lossless?".png":".jpg"),header="proof/"+stem+".png";
  if(Lossless)HD.PNG(field,FileAt(path));else HD.JPG(field,FileAt(path),98);
  HD.PNG(proof,FileAt(header));
  int items=HDLabels.Extract(field,FileAt("labels/"+stem));
  HD.Add(FileAt("frames.csv"),String.Join(";",time,p.Id,p.Pos.X,p.Pos.Y,n,slot,loc.X,loc.Y,HD.Num(s.Quality),s.Ruined?"ruins":"unknown",items,path,header));
  p.Shots.Add(new Shot{N=n,File=FileAt(path),Time=time,Center=loc,Slot=slot,Ruins=s.Ruined});
  Count++;p.Seen=true;
 }
 public void Publish(){
  var csv=new StringBuilder("Штат;Ось SE;Ось SW;Съёмка;Руины;Кадров;Первый кадр;Последний кадр;Панорама\r\n");
  var js=new StringBuilder("const HDdata=[\n");
  foreach(Place p in World.ByID.Values.OrderBy(p=>p.Id)){
   string first=p.Shots.Count==0?"":p.Shots.First().Time,last=p.Shots.Count==0?"":p.Shots.Last().Time;
   string state=p.Skipped?"пропущен":p.Done?"готово":p.Shots.Count>0?"снимается":p.Seen?"увиден":"в плане";
   csv.AppendLine(String.Join(";",p.Id,p.Pos.X,p.Pos.Y,state,p.Ruins?"руины":"",p.Shots.Count,first,last,p.HasMap?"maps/"+p.Id+".jpg":""));
   js.AppendLine("["+String.Join(",",p.Id,p.Pos.X-p.Pos.Y,p.Pos.X+p.Pos.Y,p.HasMap?1:0,p.Ruins?1:0,p.Shots.Count,"'"+(last.Length>18?last.Substring(0,19):"")+"'",p.Skipped?1:0)+"],");
  }
  js.AppendLine("];const finished="+(World.Complete()?"true":"false")+",ext='"+(Lossless?"png":"jpg")+"',halfView="+HD.Num(Half)+";");
  HD.Write(FileAt("Список.csv"),csv.ToString());
  HD.Write(FileAt("data.js"),js.ToString());
 }
 public void Panorama(){
  var all=World.Grid.Values;
  int x0=all.Min(p=>p.Pos.X-p.Pos.Y)-1,y0=all.Min(p=>p.Pos.X+p.Pos.Y)-1;
  int dx=all.Max(p=>p.Pos.X-p.Pos.Y)+1-x0,dy=all.Max(p=>p.Pos.X+p.Pos.Y)+1-y0;
  int a=Math.Min(164,12500/Math.Max(dx,dy)),b=HD.Round(a*.7074);
  using(var map=new Bitmap(dx*a,dy*b,PixelFormat.Format24bppRgb)){
   using(var g=Graphics.FromImage(map)){
    g.Clear(Color.FromArgb(15,31,43));g.InterpolationMode=InterpolationMode.HighQualityBilinear;
    foreach(var p in all.Where(v=>v.HasMap)){
     int x=(p.Pos.X-p.Pos.Y-x0)*a,y=(p.Pos.X+p.Pos.Y-y0)*b;
     using(var path=new GraphicsPath()){
      path.AddPolygon(new Point[]{new Point(x-a,y),new Point(x,y-b),new Point(x+a,y),new Point(x,y+b)});
      g.SetClip(path);
      using(Bitmap small=new Bitmap(FileAt("mini/"+p.Id+".jpg")))g.DrawImage(small,x-a,y-b,2*a,2*b);
      g.ResetClip();
     }
    }
   }
   HD.JPG(map,FileAt("Мир.jpg"),94);
  }
 }
}

#if !OFFLINE
sealed class ControlWindow : Form
{
    [StructLayout(LayoutKind.Sequential)] struct Mouse { public int x,y; public uint data,flags,time; public UIntPtr extra; }
    [StructLayout(LayoutKind.Sequential)] struct Input { public uint type; public Mouse mouse; }
    [StructLayout(LayoutKind.Sequential)] struct Rect { public int l,t,r,b; }
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint id);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h,out Rect r);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h,ref Point p);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point p);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h,uint what);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out Point p);
    [DllImport("user32.dll",SetLastError=true)] static extern uint SendInput(uint count, Input[] events,int size);
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    static readonly string GameFolder=Environment.GetEnvironmentVariable("TILES_SURVIVE_NGAME");
    static bool IsGameFolder(string path){
        if(String.IsNullOrEmpty(path))return false;
        if(!String.IsNullOrWhiteSpace(GameFolder))
            return String.Equals(path,GameFolder.TrimEnd('\\','/'),StringComparison.OrdinalIgnoreCase);
        return path.EndsWith(@"\Tiles Survive\ngame",StringComparison.OrdinalIgnoreCase);
    }
    static bool Held(Keys k){return (GetAsyncKeyState((int)k)&0x8000)!=0;}
    static bool Target(IntPtr h)
    {
        if(h==IntPtr.Zero || h!=GetForegroundWindow())return false;
        StringBuilder s=new StringBuilder(128);
        if(GetWindowText(h,s,128)==0 || s.ToString()!="TilesSurvive")return false;
        uint id; GetWindowThreadProcessId(h,out id);
        using(Process p=Process.GetProcessById((int)id))
            {
                string path=p.MainModule.FileName;
                string folder=Path.GetDirectoryName(path),version=Path.GetFileName(folder);
                Version number;
                return string.Equals(Path.GetFileName(path),"tspc.exe",StringComparison.OrdinalIgnoreCase)
                    &&Version.TryParse(version,out number)
                    &&IsGameFolder(Path.GetDirectoryName(folder));
            }
    }
    static Rectangle BoundsOf(IntPtr h)
    {
        Rect r;Point pos=new Point();
        if(!GetClientRect(h,out r)||!ClientToScreen(h,ref pos))throw new Exception("Нет игрового окна.");
        Rectangle box=new Rectangle(pos.X,pos.Y,r.r,r.b);
        if(box.Height<460||box.Width<box.Height*.75||box.Width>box.Height*3.1||
           !Screen.FromHandle(h).Bounds.Contains(box))
            throw new Exception("Размести окно игры целиком на одном экране. Нужна высота от 460 пикселей.");
        return box;
    }
    static bool Own(IntPtr h,Point p){return GetAncestor(WindowFromPoint(p),2)==h;}
    IntPtr game; Rectangle box;
    volatile bool abort,busy;
    void Guard()
    {
        if(abort || Held(Keys.Escape)|| Held(Keys.F10)|| Held(Keys.RButton)||
           Held(Keys.ControlKey)||Held(Keys.Menu)||Held(Keys.ShiftKey)||
           game!=GetForegroundWindow() || BoundsOf(game)!=box)
            throw new OperationCanceledException("Остановлено. Проверь фокус, положение окна и клавиши.");
    }
    void WaitFor(int ms)
    {
        Stopwatch sw=Stopwatch.StartNew();
        do {Guard();Thread.Sleep(12);} while(sw.ElapsedMilliseconds<ms);
        Guard();
    }
    void ClearView()
    {
        Guard();
        if(!Target(game))throw new Exception("Нужен активный ПК-клиент TilesSurvive.");
        for(int x=16;x<box.Width;x+=95)for(int y=15;y<box.Height*.84;y+=76)
            if(!Own(game,new Point(box.X+x,box.Y+y)))throw new Exception("Окно игры перекрыто. Остановлено.");
    }
    static void Send(uint flags,Point p)
    {
        Input ev=new Input();
        ev.mouse.flags=flags;
        if((flags&1)!=0){
            Rectangle desktop=SystemInformation.VirtualScreen;
            ev.mouse.x=Survey.Absolute(p.X,desktop.X,desktop.Width);
            ev.mouse.y=Survey.Absolute(p.Y,desktop.Y,desktop.Height);
        }
        if(SendInput(1,new Input[]{ev},Marshal.SizeOf(typeof(Input)))!=1)
            throw new Exception("Windows не приняла ввод. Код "+Marshal.GetLastWin32Error()+". Проверь права запуска.");
    }
    void At(Point p)
    {
        Guard();Point actual;
        if(!GetCursorPos(out actual)||Math.Abs(actual.X-p.X)>18||Math.Abs(actual.Y-p.Y)>18||!Own(game,actual))
            throw new OperationCanceledException("Курсор вне траектории. Движение прекращено.");
    }
    void Drag(Point move)
    {
        ClearView();
        if(Held(Keys.LButton))throw new Exception("Отпусти левую кнопку мыши.");
        Point prev=HD.DragPoint(box,move,0);
        if(!Own(game,prev))throw new Exception("Начало жеста перекрыто.");
        const uint Move=0x8000|0x4000|0x0001, Down=2, Up=4;
        Send(Move,prev);WaitFor(70);At(prev);
        if(Held(Keys.LButton))throw new Exception("ЛКМ уже зажата.");
        bool pressed=false;
        try {
            Send(Down,prev);pressed=true;WaitFor(52);
            for(int k=1;k<=24;k++){
                At(prev);
                Point next=HD.DragPoint(box,move,k/24.0);
                if(!Own(game,next))throw new OperationCanceledException("Карту перекрыли.");
                Send(Move,next);prev=next;Thread.Sleep(10);
            }
            At(prev);WaitFor(105);
        } finally {
            if(pressed)Send(Up,prev);
        }
    }
    sealed class SurveyPhoto:IDisposable {
        public Bitmap Field,Proof;
        public Sight Reading;
        public string Time;
        public int Id {get{return HD.Number(Reading);}}
        public Point Center {get{return HD.Camera(Reading);}}
        public bool Valid;
        public void Dispose(){if(Field!=null)Field.Dispose();if(Proof!=null)Proof.Dispose();}
    }
    SurveyPhoto ReadView(bool field){
        ClearView();
        int w=box.Width,h=box.Height;
        double s=h/1920.0;
        var f=new SurveyPhoto();
        try{
            int rows=field?(int)(h*.84):(int)(276*s);
            using(var top=new Bitmap(w,rows,PixelFormat.Format24bppRgb)){
                using(var g=Graphics.FromImage(top))g.CopyFromScreen(box.Location,Point.Empty,top.Size,CopyPixelOperation.SourceCopy);
                f.Time=HD.Now();
                ClearView();
                using(var title=Survey.Portion(top,new Rectangle(0,0,(int)(s*420),(int)(s*150)),420,150))
                using(var mini=Survey.Portion(top,new Rectangle(w-(int)(s*366),0,(int)(s*366),(int)(s*276)),366,276)){
                    f.Proof=new Bitmap(876,276,PixelFormat.Format24bppRgb);
                    using(var g=Graphics.FromImage(f.Proof)){
                        g.Clear(Color.FromArgb(25,34,40));
                        g.DrawImageUnscaled(title,0,0);g.DrawImageUnscaled(mini,510,0);
                    }
                    f.Reading=Sight.Read(f.Proof);
                    f.Valid=Survey.Title(title)&&Survey.FrameScore(mini)>=.76&&f.Id>0&&f.Reading.Quality>=.58&&HD.Rad(f.Center.X,f.Center.Y)<1.07;
                }
                if(field&&f.Valid)f.Field=top.Clone(new Rectangle(0,(int)(h*.154),w,(int)(h*.68)),PixelFormat.Format24bppRgb);
            }
            return f;
        }catch{f.Dispose();throw;}
    }
    SurveyPhoto live;
    void Stable(int delay,bool takeField=false){
        WaitFor(delay);Sight prev=null;
        for(int i=0;i<13;i++){
            var f=ReadView(takeField&&prev!=null&&!prev.Ruined);
            if(f.Valid&&prev!=null&&f.Id==HD.Number(prev)&&prev.Ruined==f.Reading.Ruined&&HD.Dist(f.Center,HD.Camera(prev))<=9&&f.Reading.Diff(prev)<=44){
                if(live!=null)live.Dispose();
                live=f;return;
            }
            prev=f.Valid?f.Reading:null;f.Dispose();WaitFor(i<2?125:380);
        }
        throw new Exception("Не вижу устойчивый номер и белую рамку. Открой отдалённый обзор штатов на русском языке.");
    }
    HDStore store;
    string folder;
    bool single,lossless;
    long Free(){return new DriveInfo(Path.GetPathRoot(folder)).AvailableFreeSpace;}
    void CheckSpace(){if(Free()<5L*1024*1024*1024)throw new Exception("Свободно менее 5 ГБ. Освободи место перед продолжением.");}
    void Status(string msg){
        if(!IsDisposed&&IsHandleCreated)BeginInvoke((Action)delegate{feedback.Text=msg;});
    }
    string Summary(){
        return store==null?"":"Обход "+store.Done+"/"+store.World.Grid.Count+"  ·  Снято "+(store.Done-store.Skipped)+"  ·  Руин пропущено "+store.Skipped+"  ·  № "+store.Last;
    }
    string Estimate(Place p,TimeSpan elapsed){
        try{
            long total=0;
            foreach(var sub in new[]{"raw","proof","labels"})
                foreach(string file in Directory.EnumerateFiles(store.FileAt(sub+"/"+p.Id)))
                    total+=new FileInfo(file).Length;
            foreach(var sub in new[]{"maps","mid","mini"})
                foreach(string file in Directory.EnumerateFiles(store.FileAt(sub),p.Id+".*"))
                    total+=new FileInfo(file).Length;
            int left=store.World.Grid.Count-store.Done;
            double gb=total*1.0*left/(1L<<30);
            return String.Format("Если все оставшиеся штаты живы, нужно ≈ {1:F0} ГБ. Свободно {2} ГБ.\r\nПроба № {0} заняла {3:F0} с. Руины будут пропущены.",p.Id,gb,Free()>>30,elapsed.TotalSeconds);
        }catch{return "";}
    }
    void Reach(Place p,Point dest,bool takeField=false){
        int stalls=0;
        for(int i=0;i<10;i++){
            Guard();
            if(live.Id!=p.Id)throw new Exception("Неожиданно изменился номер штата. Вернись к № "+p.Id+".");
            Point c=live.Center;
            if(HD.Dist(c,dest)<=14){
                if(!takeField||live.Field!=null||live.Reading.Ruined)return;
                Stable(100,true);continue;
            }
            Point v=HD.Delta(c,dest,store.Half);
            Drag(v);Stable(390,takeField);
            if(live.Id!=p.Id){Stable(670);continue;}
            if(HD.Dist(c,live.Center)<=4){
                if(++stalls>=3)throw new Exception("Камера не сдвинулась. Проверь масштаб и окно игры.");
                Stable(450);
            }else stalls=0;
        }
        throw new Exception("Камера не достигла нужного участка. Штат остаётся открытым для досъёмки.");
    }
    Place Cross(Place p,int d){
        Point at=HD.Neighbour(p.Pos,d);bool known=store.World.Grid.ContainsKey(at);
        Status(Summary()+"\r\n№ "+p.Id+"   →   "+Survey.Directions[d]+(known?"  № "+store.World.Grid[at].Id:"  ·  проверяю край карты"));
        Reach(p,HD.Edge(d,.29));
        int blocked=0;
        for(int i=0;i<6;i++){
            Point before=live.Center;
            double start=HD.Signed(before,d);
            Drag(HD.Edge(d,.24));Stable(645);
            if(live.Id!=p.Id||HD.Signed(live.Center,d)<-.06)Stable(600);
            double end=HD.Signed(live.Center,d);
            double side=Math.Abs(HD.Signed(before,d^1)-HD.Signed(live.Center,d^1));
            if(side>.105)throw new Exception("Боковой сдвиг на границе. Проверь карту.");
            if(live.Id!=p.Id){
                if(start<.24||end>-.08||start-end<.57||start-end>1.04)
                    throw new Exception("Переход не подтверждён белой рамкой. Вернись к № "+p.Id+".");
                Place next=store.World.Put(live.Id,at);
                store.Mark(next,"enter",d);return next;
            }
            if(end<start-.07)throw new Exception("Номер и положение рамки не совпали при переходе из № "+p.Id+".");
            if(start>.45&&end>.45&&Math.Abs(end-start)<.03){
                if(++blocked>=2){
                    if(known)throw new Exception("Не подтверждён переход в известный соседний штат. Прогресс сохранён.");
                    store.Mark(p,"edge",d);return p;
                }
            }else blocked=0;
        }
        throw new Exception("Нет подтверждения границы. Обход на паузе.");
    }
    void SurveyState(Place p){
        // The number may appear before the ruins notice. Recheck on the stationary header.
        if(!live.Reading.Ruined)Stable(510);
        if(store.SkipRuins(p,live.Reading))return;
        int fixes=0;
        while(true){
            Guard();CheckSpace();
            Point? next=p.Next(live.Center,store.Half);
            int slot=-1;
            if(next.HasValue){
                slot=Array.IndexOf(HD.Stops,next.Value);
                if(slot>=0&&p.Shots.Any(q=>q.Slot==slot))slot=-1;
            }else{
                Status(Summary()+"\r\nСклеиваю № "+p.Id+" и проверяю покрытие.");
                var gap=new HDRender(store.Height).Build(p,folder,Guard);
                if(!gap.HasValue){store.Mark(p,"complete",-1);store.Publish();return;}
                if(++fixes>10)throw new Exception("Остался пробел при склейке № "+p.Id+". Нужна проверка исходников.");
                Stable(210);
                next=HD.Patch(new List<Point>{gap.Value},store.Half,live.Center);
            }
            Status(Summary()+"\r\n№ "+p.Id+"   ·   "+(slot<0?"досъёмка":"кадр "+(p.Shots.Count+1)+" / 27")+"   ·   свободно "+(Free()>>30)+" ГБ");
            Reach(p,next.Value,true);Guard();
            if(store.SkipRuins(p,live.Reading))return;
            store.Save(p,live.Center,slot,live.Field,live.Proof,live.Reading,live.Time);
            if(p.Shots.Count%7==0)store.Publish();
        }
    }
    void Collect(){
        string msg="Пауза.";store=null;bool completed=false;
        try{
            if(!Target(game))throw new Exception("Нажми клавишу в активном окне ПК-клиента TilesSurvive.");
            box=BoundsOf(game);
            if(box.Height<1080||box.Height>2400||box.Width<box.Height*1.6||box.Width>box.Height*2.15)
                throw new Exception("Сейчас "+box.Width+" × "+box.Height+". Нужна высота 1080–2400 и ширина от 1,60 до 2,15 высоты.");
            CheckSpace();Stable(400);
            store=new HDStore(folder,box.Width,box.Height,lossless);
            Place p=store.Identify(live.Id);
            store.Mark(p,"enter",-1);
            Stable(120);
            if(live.Id!=p.Id)throw new Exception("При загрузке изменился номер штата.");
            while(true){
                Guard();CheckSpace();
                bool fresh=p.Shots.Count==0;
                var elapsed=Stopwatch.StartNew();
                if(!p.Done)SurveyState(p);
                if(single){
                    msg=p.Skipped?"№ "+p.Id+" — руины. Съёмка пропущена. F7 продолжит обход.":
                        "№ "+p.Id+" готов. F7 продолжит обход."+(fresh?"\r\n"+Estimate(p,elapsed.Elapsed):"");
                    break;
                }
                int dir=store.World.Plan(p);
                if(dir<0){
                    if(!store.World.Complete())throw new Exception("Остались недоступные участки. Проверь список.");
                    completed=true;msg="Обход завершён. Открой «Карта.html» в папке съёмки.";break;
                }
                // Validate again after potentially long rendering or disk operations.
                Stable(65);
                if(live.Id!=p.Id)throw new Exception("Карта сменилась во время сборки.");
                p=Cross(p,dir);
            }
        }catch(Exception e){msg="Пауза. "+e.GetBaseException().Message;}
        finally{
            if(live!=null){live.Dispose();live=null;}
            if(store!=null){
                try{
                    store.Publish();
                    if(store.Done>store.Skipped){Status(Summary()+"\r\nСохраняю общий обзор…");store.Panorama();}
                }catch(Exception e){msg+=" Не обновился обзор. "+e.Message;}
                try{HD.Add(store.FileAt("Сеансы.txt"),HD.Now()+"   "+Summary()+"   "+msg);}catch{}
            }
            string text=msg+"\r\n"+Summary();
            BeginInvoke((Action)delegate{
                busy=false;projects.Enabled=true;LoadFolders(folder);feedback.Text=text;
                if(completed&&autoBuild.Checked)StartAtlas(folder);
            });
        }
    }
    readonly ComboBox projects=new ComboBox();
    readonly CheckBox png=new CheckBox();
    readonly CheckBox autoBuild=new CheckBox();
    readonly Button buildButton=new Button(), importButton=new Button(), openButton=new Button();
    bool building;
    string lastOutput;
    static string OutputOf(string dir){return Path.Combine(dir,"Atlas","Atlas.html");}
    public static int BuildAtlas(string dir,Action<string> progress){
        if(!File.Exists(Path.Combine(dir,"Список.csv")))throw new Exception("Выберите папку HD с файлом Список.csv.");
        string app=Path.Combine(root,"app");
        if(!Directory.Exists(app))app=Path.GetFullPath(Path.Combine(root,".."));
        string entry=Path.Combine(app,"src","auto","pipeline.cjs");
        string runtime=Path.Combine(app,"runtime","node.exe");
        if(!File.Exists(entry)||!File.Exists(Path.Combine(app,"bin","AtlasMedia.exe")))
            throw new Exception("Распакуйте весь комплект программы. Для исходников запустите Compile.cmd.");
        if(!File.Exists(runtime)){
            if(Directory.Exists(Path.Combine(root,"app")))throw new Exception("Нет app/runtime/node.exe. Распакуйте весь ZIP.");
            runtime="node.exe";
        }
        var ps=new ProcessStartInfo(runtime,"\""+entry+"\" \""+Path.GetFullPath(dir).TrimEnd('\\')+"\""){
            WorkingDirectory=app,UseShellExecute=false,CreateNoWindow=true,
            RedirectStandardOutput=true,RedirectStandardError=true,
            StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8
        };
        ps.EnvironmentVariables.Remove("NODE_OPTIONS");
        ps.EnvironmentVariables.Remove("NODE_PATH");
        string log=Path.Combine(dir,"Atlas-build.log");
        using(var p=new Process{StartInfo=ps})
        using(var writer=new StreamWriter(log,false,Encoding.UTF8)){
            writer.AutoFlush=true;
            DataReceivedEventHandler receive=delegate(object s,DataReceivedEventArgs e){
                if(String.IsNullOrWhiteSpace(e.Data))return;
                lock(writer){writer.WriteLine(e.Data);}
                progress(e.Data);
            };
            p.OutputDataReceived+=receive;p.ErrorDataReceived+=receive;p.Start();
            p.BeginOutputReadLine();p.BeginErrorReadLine();p.WaitForExit();
            return p.ExitCode;
        }
    }
    void StartAtlas(string dir){
        if(busy||building)return;
        building=true;buildButton.Enabled=importButton.Enabled=projects.Enabled=png.Enabled=openButton.Enabled=false;
        feedback.Text="Идёт сборка атласа. Можно пользоваться мышью и свернуть игру.";
        new Thread(delegate(){
            string result;
            try{
                string last="";
                int exit=BuildAtlas(dir,delegate(string s){
                    last=s;Status("Атлас  /  Обработка на компьютере\r\n"+s+"\r\nИгру можно свернуть.");
                });
                if(exit==0&&File.Exists(OutputOf(dir))){
                    lastOutput=OutputOf(dir);
                    result="Готово. Для передачи достаточно файла Atlas.html.\r\n"+lastOutput;
                }else result="Ошибка сборки. Подробности в Atlas-build.log в папке съёмки.\r\n"+last;
            }catch(Exception e){result="Ошибка сборки. "+e.GetBaseException().Message;}
            BeginInvoke((Action)delegate{
                building=false;projects.Enabled=importButton.Enabled=true;
                png.Enabled=projects.SelectedIndex==0;buildButton.Enabled=projects.SelectedIndex>0;
                openButton.Enabled=File.Exists(lastOutput);feedback.Text=result;
            });
        }){IsBackground=true}.Start();
    }
    readonly Label feedback=new Label();
    readonly System.Windows.Forms.Timer tick=new System.Windows.Forms.Timer();
    static readonly string root=AppDomain.CurrentDomain.BaseDirectory;
    bool pressed;
    void LoadFolders(string prefer){
        projects.Items.Clear();projects.Items.Add("Новая съёмка");
        foreach(var f in Directory.GetDirectories(root,"HD-*").OrderByDescending(x=>x))
            if(File.Exists(Path.Combine(f,"settings.txt")))projects.Items.Add(Path.GetFileName(f));
        int i=prefer==null?-1:projects.Items.IndexOf(Path.GetFileName(prefer));
        projects.SelectedIndex=i>0?i:projects.Items.Count>1?1:0;
    }
    void Listen(object sender,EventArgs e){
        if(building)return;
        bool f7=Held(Keys.F7),f8=Held(Keys.F8),down=f7||f8,was=pressed;pressed=down;
        if(busy){
            if(Held(Keys.F10)||Held(Keys.Escape)||Held(Keys.RButton))abort=true;
            return;
        }
        if(!down||was||f7==f8)return;
        try{
            game=GetForegroundWindow();
            if(!Target(game)){feedback.Text="Нужен активный ПК-клиент TilesSurvive. Переключись в игру и повтори.";return;}
            folder=Path.Combine(root,projects.SelectedIndex>0?projects.Text:"HD-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+"-"+Guid.NewGuid().ToString("N").Substring(0,4));
            lossless=png.Checked;single=f8;abort=false;busy=true;
            projects.Enabled=png.Enabled=buildButton.Enabled=importButton.Enabled=openButton.Enabled=autoBuild.Enabled=false;
            feedback.Text="Проверяю обзор и загружаю журнал…";
            new Thread(Collect){IsBackground=true}.Start();
        }catch(Exception ex){busy=false;projects.Enabled=true;png.Enabled=projects.SelectedIndex==0;feedback.Text=ex.Message;}
    }
    void Line(string text,int y,int h){
        var a=new Label();a.SetBounds(23,y,574,h);a.Text=text;Controls.Add(a);
    }
    public ControlWindow(){
        Text="Tiles Survive Atlas   ·   Съёмка и сборка";
        Font=new Font("Segoe UI",15F,FontStyle.Regular,GraphicsUnit.Pixel);
        ForeColor=Color.FromArgb(25,46,60);BackColor=Color.FromArgb(240,245,247);
        AutoScaleMode=AutoScaleMode.None;ClientSize=new Size(620,560);
        FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;
        StartPosition=FormStartPosition.CenterScreen;
        Line("ТОЛЬКО ЖИВЫЕ ШТАТЫ     /     Руины отмечаются без съёмки",20,28);
        projects.DropDownStyle=ComboBoxStyle.DropDownList;projects.SetBounds(23,54,574,32);
        projects.SelectedIndexChanged+=delegate{
            autoBuild.Enabled=importButton.Enabled=true;
            png.Enabled=projects.SelectedIndex==0;png.Checked=projects.SelectedIndex==0;
            buildButton.Enabled=projects.SelectedIndex>0;
            lastOutput=projects.SelectedIndex>0?OutputOf(Path.Combine(root,projects.Text)):null;
            openButton.Enabled=File.Exists(lastOutput);
            if(projects.SelectedIndex>0)try{png.Checked=File.ReadAllText(Path.Combine(root,projects.Text,"settings.txt")).Trim().EndsWith(";png");}catch{}};
        Controls.Add(projects);LoadFolders(null);
        png.SetBounds(23,91,574,30);png.Text="Исходники PNG для распознавания тегов  ·  если выключено, JPEG 98";
        Controls.Add(png);
        Line("Разверни игру на одном экране. Отдали карту до обзора штатов с белой рамкой. Нажми нужную клавишу, когда игра активна.",139,51);
        Line("F8      Только текущий штат с проверкой покрытия\r\nF7      Весь мир или продолжение выбранной съёмки\r\nF10    Удерживай для паузы. Также работают Esc и правая кнопка.",199,86);
        Line("Во время работы оставь мышь и окно игры свободными. Для продолжения сохрани размер окна. Выбери «Новая съёмка» для повторного обхода.",289,65);
        autoBuild.SetBounds(23,345,574,28);autoBuild.Text="Автоматически собрать единый HTML после полного обхода F7";
        autoBuild.Checked=true;Controls.Add(autoBuild);
        buildButton.SetBounds(23,382,174,38);buildButton.Text="Собрать атлас";
        importButton.SetBounds(205,382,192,38);importButton.Text="Из другой папки…";
        openButton.SetBounds(405,382,192,38);openButton.Text="Открыть атлас";
        buildButton.Click+=delegate{if(projects.SelectedIndex>0)StartAtlas(Path.Combine(root,projects.Text));};
        importButton.Click+=delegate{
            using(var dlg=new FolderBrowserDialog{Description="Выберите папку HD с файлом Список.csv",ShowNewFolderButton=false}){
                if(dlg.ShowDialog(this)==DialogResult.OK)StartAtlas(dlg.SelectedPath);
            }
        };
        openButton.Click+=delegate{
            try{if(File.Exists(lastOutput))Process.Start(new ProcessStartInfo(lastOutput){UseShellExecute=true});}
            catch(Exception e){feedback.Text=e.Message;}
        };
        Controls.AddRange(new Control[]{buildButton,importButton,openButton});
        feedback.SetBounds(23,435,574,116);feedback.ForeColor=Color.FromArgb(0,96,98);
        feedback.Text="Готов к запуску. Рекомендуется сначала F8, затем F7.\r\nСнимки и склейка обрабатываются локально.";
        Controls.Add(feedback);
        FormClosing+=delegate(object sender,FormClosingEventArgs e){
            if(building){e.Cancel=true;feedback.Text="Дождитесь сохранения атласа. Программу можно свернуть.";return;}
            abort=true;if(busy){e.Cancel=true;feedback.Text="Заканчиваю запись. Закрой окно повторно после остановки.";}
        };
        tick.Interval=32;tick.Tick+=Listen;tick.Start();
    }

    [STAThread] public static void Main(string[] args){
        if(args.Length==2&&args[0]=="--build-only"){
            try{Environment.ExitCode=BuildAtlas(args[1],delegate(string s){});}
            catch(Exception e){Console.Error.WriteLine(e.Message);Environment.ExitCode=1;}
            return;
        }
        try{SetProcessDpiAwarenessContext(new IntPtr(-4));}catch(EntryPointNotFoundException){SetProcessDPIAware();}
        bool owner;
        using(Mutex mutex=new Mutex(true,"Local\\MapRouteTilesOnly",out owner)){
            if(!owner){MessageBox.Show("Уже открыта программа обхода. Закрой предыдущую перед запуском.");return;}
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new ControlWindow());
        }
    }
}
#endif
