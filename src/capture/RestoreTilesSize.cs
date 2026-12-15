using System;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

// Current project's client area, in physical pixels, excluding non-client borders.
// One operation on the one visible TilesSurvive window. No input, project I/O or elevation.
static class RestoreTilesSize
{
    const int Width=3654, Height=2057;
    static readonly Size Goal=new Size(Width,Height);
    public static Rectangle Plan(Rectangle outer, Rectangle client, Rectangle work, Rectangle screen)
    {
        int padX=outer.Width-client.Width,padY=outer.Height-client.Height;
        if(client.Width<1||client.Height<1||padX<0||padY<0||padX>256||padY>400)
            throw new InvalidOperationException("Не удалось измерить рамку. Переключи игру в обычный оконный режим.");
        int w=Goal.Width+padX,h=Goal.Height+padY;
        Rectangle area=w<=work.Width&&h<=work.Height?work:screen;
        if(w>area.Width||h>area.Height)
            throw new InvalidOperationException("На этом экране не хватает места для 3654 × 2057 с рамкой. Перемести окно на прежний монитор.");
        int x=Math.Max(area.Left,Math.Min(outer.Left+(outer.Width-w)/2,area.Right-w));
        int y=Math.Max(area.Top,Math.Min(outer.Top+(outer.Height-h)/2,area.Bottom-h));
        return new Rectangle(x,y,w,h);
    }
#if !OFFLINE
    [StructLayout(LayoutKind.Sequential)] struct RECT {public int left,top,right,bottom;}
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsHungAppWindow(IntPtr hwnd);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd,StringBuilder title,int size);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint pid);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd,out RECT rect);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr hwnd,out RECT rect);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr hwnd,ref Point point);
    [DllImport("user32.dll",SetLastError=true)] static extern bool SetWindowPos(IntPtr hwnd,IntPtr after,int x,int y,int cx,int cy,uint flags);
    static bool Matches(IntPtr window,int expected)
    {
        if(window==IntPtr.Zero||!IsWindowVisible(window))return false;
        uint actual;
        GetWindowThreadProcessId(window,out actual);
        if(actual!=expected)return false;
        var title=new StringBuilder(128);
        return GetWindowText(window,title,128)>0&&title.ToString()=="TilesSurvive";
    }
    static void Check(IntPtr window,int expected)
    {
        if(!Matches(window,expected)||IsHungAppWindow(window))throw new Exception("Окно игры недоступно. Дождись загрузки TilesSurvive.");
        if(IsIconic(window)||IsZoomed(window))throw new Exception("Верни игру в обычное окно и повтори запуск.");
    }
    static Rectangle Measure(IntPtr window,bool inside)
    {
        RECT r;
        if(inside){
            Point p=Point.Empty;
            if(!GetClientRect(window,out r)||!ClientToScreen(window,ref p))throw new Exception("Не удалось измерить игровую область.");
            return new Rectangle(p.X,p.Y,r.right-r.left,r.bottom-r.top);
        }
        if(!GetWindowRect(window,out r))throw new Exception("Не удалось измерить окно.");
        return Rectangle.FromLTRB(r.left,r.top,r.right,r.bottom);
    }
    static string SizeName(Rectangle rect){return rect.Width+" × "+rect.Height;}
    static string Apply()
    {
        int found=0,pid=0;
        IntPtr game=IntPtr.Zero;
        foreach(var proc in Process.GetProcessesByName("tspc"))using(proc){
            IntPtr h;
            try{h=proc.MainWindowHandle;}catch(InvalidOperationException){continue;}
            if(Matches(h,proc.Id)){game=h;pid=proc.Id;found++;}
        }
        if(found!=1)throw new Exception("Нужно одно открытое окно ПК-клиента TilesSurvive.");
        Check(game,pid);
        Rectangle initial=Measure(game,true);
        for(int pass=0;pass<3;pass++){
            Check(game,pid);
            Rectangle c=Measure(game,true),o=Measure(game,false);
            var screen=Screen.FromHandle(game);
            if(c.Size==Goal&&screen.Bounds.Contains(c)){
                Thread.Sleep(450);
                Check(game,pid);
                var stable=Measure(game,true);
                if(stable.Size==Goal&&screen.Bounds.Contains(stable))
                    return "Игровая область 3654 × 2057. Размер проверен.\r\n\r\nВернись в игру и нажми F7 для продолжения.";
                continue;
            }
            var plan=Plan(o,c,screen.WorkingArea,screen.Bounds);
            const uint NoZOrder=4,NoActivate=16,NoOwnerZOrder=512;
            if(!SetWindowPos(game,IntPtr.Zero,plan.X,plan.Y,plan.Width,plan.Height,NoZOrder|NoActivate|NoOwnerZOrder)){
                int code=Marshal.GetLastWin32Error();
                throw new Exception("Windows не изменила размер. Код "+code+". Размер до запуска "+SizeName(initial)+". Проверь, что игра и утилита запущены с одинаковыми правами.");
            }
            Thread.Sleep(450);
        }
        Check(game,pid);
        var now=Measure(game,true);
        if(now.Size==Goal&&Screen.FromHandle(game).Bounds.Contains(now))
            return "Проверено 3654 × 2057. Вернись в игру и нажми F7.";
        throw new Exception("Сейчас "+SizeName(now)+". Игра не сохранила требуемый размер на одном экране. Проверь оконный режим.");
    }
    [STAThread] static void Main()
    {
        try{
            try{if(!SetProcessDpiAwarenessContext(new IntPtr(-4)))SetProcessDPIAware();}
            catch(EntryPointNotFoundException){SetProcessDPIAware();}
            MessageBox.Show(Apply(),"TilesSurvive · Размер окна",MessageBoxButtons.OK,MessageBoxIcon.Information);
        }catch(Exception e){
            MessageBox.Show(e.Message,"TilesSurvive · Проверь окно",MessageBoxButtons.OK,MessageBoxIcon.Warning);
        }
    }
#endif
}
