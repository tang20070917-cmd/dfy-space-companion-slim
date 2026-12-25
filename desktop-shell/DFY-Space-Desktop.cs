using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed class DfyMainForm : Form
{
    private readonly string pageUrl;
    private readonly int backendPid;
    private readonly WebView2 browser;
    private readonly NotifyIcon tray;
    private bool allowExit;
    private bool webReady;

    public DfyMainForm(string url, int pid)
    {
        pageUrl = url;
        backendPid = pid;
        Text = "DFY-Space 大肥鱼";
        Width = 1280;
        Height = 820;
        MinimumSize = new Size(900, 600);
        StartPosition = FormStartPosition.CenterScreen;
        ShowInTaskbar = true;
        Icon = SystemIcons.Application;

        browser = new WebView2();
        browser.Dock = DockStyle.Fill;
        Controls.Add(browser);

        ContextMenuStrip menu = new ContextMenuStrip();
        ToolStripMenuItem open = new ToolStripMenuItem("打开大肥鱼");
        ToolStripMenuItem status = new ToolStripMenuItem("查看运行状态");
        ToolStripMenuItem exit = new ToolStripMenuItem("退出并停止后台服务");
        menu.Items.Add(open);
        menu.Items.Add(status);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(exit);

        tray = new NotifyIcon();
        tray.Icon = SystemIcons.Application;
        tray.Text = "DFY-Space 大肥鱼（后台运行）";
        tray.ContextMenuStrip = menu;
        tray.Visible = true;
        tray.DoubleClick += delegate { RestoreWindow(); };
        open.Click += delegate { RestoreWindow(); };
        status.Click += delegate {
            bool pageAlive = false;
            int code = 0;
            try {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create(pageUrl);
                req.Method = "GET"; req.Timeout = 3000; req.ReadWriteTimeout = 3000;
                using (HttpWebResponse response = (HttpWebResponse)req.GetResponse()) {
                    code = (int)response.StatusCode;
                    pageAlive = code >= 200 && code < 500;
                }
            } catch (WebException ex) {
                HttpWebResponse response = ex.Response as HttpWebResponse;
                if (response != null) { code = (int)response.StatusCode; pageAlive = code >= 200 && code < 500; response.Close(); }
            } catch { }
            bool launcherAlive = false;
            try { Process p = Process.GetProcessById(backendPid); launcherAlive = !p.HasExited; } catch { }
            string message = pageAlive
                ? "大肥鱼页面服务正常。HTTP " + code + "\r\n后台启动器：" + (launcherAlive ? "运行中" : "进程状态未知/已退出") + "\r\n\r\n窗口可以隐藏到托盘，后台继续运行。"
                : "大肥鱼页面服务无响应。\r\n后台启动器：" + (launcherAlive ? "仍在运行" : "已退出") + "\r\n\r\n请检查日志：" + Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs\\DFY-Space-3.3\\DFY-Desktop-Backend-error.log");
            MessageBox.Show(message, "DFY-Space 运行状态", MessageBoxButtons.OK, pageAlive ? MessageBoxIcon.Information : MessageBoxIcon.Warning);
        };
        exit.Click += delegate {
            DialogResult r = MessageBox.Show("确定退出大肥鱼并停止后台服务吗？手机陪伴服务也会停止。",
                "退出 DFY-Space", MessageBoxButtons.YesNo, MessageBoxIcon.Question);
            if (r == DialogResult.Yes) {
                allowExit = true;
                StopBackend();
                Close();
            }
        };
        Shown += InitializeBrowser;
        FormClosing += OnFormClosing;
        Application.ApplicationExit += delegate { tray.Visible = false; tray.Dispose(); };
        SystemEvents.SessionEnding += OnSessionEnding;
    }

    private async void InitializeBrowser(object sender, EventArgs e)
    {
        try {
            string userData = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "DFY-Space-WebView2");
            Directory.CreateDirectory(userData);
            CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, userData);
            await browser.EnsureCoreWebView2Async(env);
            browser.CoreWebView2.Settings.AreDevToolsEnabled = false;
            browser.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
            browser.CoreWebView2.NavigationStarting += delegate(object navigationSender, CoreWebView2NavigationStartingEventArgs args) {
                try {
                    Uri target = new Uri(args.Uri);
                    Uri local = new Uri(pageUrl);
                    if (!String.Equals(target.Host, local.Host, StringComparison.OrdinalIgnoreCase) || target.Port != local.Port || target.Scheme != local.Scheme) {
                        args.Cancel = true;
                        Process.Start(new ProcessStartInfo(args.Uri) { UseShellExecute = true });
                    }
                } catch { args.Cancel = true; }
            };
            browser.CoreWebView2.Navigate(pageUrl);
            webReady = true;
        } catch (Exception ex) {
            MessageBox.Show("独立窗口初始化失败：\r\n" + ex.Message + "\r\n\r\n后台服务仍保留。可从托盘查看日志。",
                "DFY-Space WebView2", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    private void OnFormClosing(object sender, FormClosingEventArgs e)
    {
        if (!allowExit && e.CloseReason == CloseReason.UserClosing) {
            e.Cancel = true;
            Hide();
            tray.ShowBalloonTip(2200, "大肥鱼仍在运行", "窗口已隐藏到系统托盘，后台服务继续运行。", ToolTipIcon.Info);
        }
    }

    private void RestoreWindow()
    {
        Show();
        if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
        Activate();
        BringToFront();
    }

    private void OnSessionEnding(object sender, SessionEndingEventArgs e)
    {
        allowExit = true;
        StopBackend();
    }

    private void StopBackend()
    {
        try {
            ProcessStartInfo psi = new ProcessStartInfo("taskkill.exe", "/PID " + backendPid + " /T /F");
            psi.CreateNoWindow = true;
            psi.UseShellExecute = false;
            psi.WindowStyle = ProcessWindowStyle.Hidden;
            using (Process p = Process.Start(psi)) { p.WaitForExit(5000); }
        } catch { }
    }
}

internal static class Program
{
    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    private static extern int SetCurrentProcessExplicitAppUserModelID(string appID);

    private static string Quote(string value) { return "\"" + value.Replace("\"", "\"\"") + "\""; }

    private static void KillTree(int pid)
    {
        try {
            ProcessStartInfo k = new ProcessStartInfo("taskkill.exe", "/PID " + pid + " /T /F");
            k.CreateNoWindow = true; k.UseShellExecute = false; k.WindowStyle = ProcessWindowStyle.Hidden;
            using (Process p = Process.Start(k)) { p.WaitForExit(5000); }
        } catch { }
    }

    private static void StartBackendAndShow()
    {
        string root = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, ".."));
        string shell = Path.Combine(root, "desktop-shell");
        string wrapper = Path.Combine(root, "DFY-Desktop-Backend.cmd");
        string log = Path.Combine(root, "DFY-Desktop-Backend.log");
        string err = Path.Combine(root, "DFY-Desktop-Backend-error.log");
        string exe = Path.Combine(shell, "DFY-Space-Desktop.exe");
        if (!File.Exists(wrapper)) {
            File.WriteAllText(wrapper, "@echo off\r\nset DFY_DESKTOP_SHELL=1\r\ncall \"%~dp0START.cmd\"\r\n");
        }
        // Avoid launching a second copy over the existing phone receiver.
        try {
            TcpListener probe = new TcpListener(IPAddress.Loopback, 18766);
            probe.Start(); probe.Stop();
        } catch {
            MessageBox.Show("检测到本地手机服务端口 18766 已被占用。请先退出旧的大肥鱼实例，再启动桌面版。", "DFY-Space 已在运行", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }
        try { if (File.Exists(log)) File.Delete(log); if (File.Exists(err)) File.Delete(err); } catch { }
        ProcessStartInfo psi = new ProcessStartInfo();
        psi.FileName = Environment.GetEnvironmentVariable("ComSpec");
        psi.Arguments = "/c \"\"" + wrapper + "\" > \"" + log + "\" 2> \"" + err + "\"\"";
        psi.WorkingDirectory = root;
        psi.UseShellExecute = false;
        psi.CreateNoWindow = true;
        psi.WindowStyle = ProcessWindowStyle.Hidden;
        Process backend = null;
        try { backend = Process.Start(psi); }
        catch (Exception ex) { MessageBox.Show("无法启动大肥鱼后台：\r\n" + ex.Message, "DFY-Space 启动失败"); return; }

        string url = null;
        DateTime deadline = DateTime.Now.AddSeconds(90);
        while (DateTime.Now < deadline) {
            try {
                if (File.Exists(log)) {
                    string text;
                    using (FileStream fs = new FileStream(log, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                    using (StreamReader sr = new StreamReader(fs)) { text = sr.ReadToEnd(); }
                    Match m = Regex.Match(text, @"http://127\.0\.0\.1:\d+/[^/\r\n\s""<>]+/space/?");
                    if (m.Success) { url = m.Value; break; }
                }
            } catch { }
            try { if (backend.HasExited) break; } catch { break; }
            Thread.Sleep(400);
        }
        if (String.IsNullOrEmpty(url)) {
            string details = "";
            try { if (File.Exists(log)) using (FileStream fs = new FileStream(log, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) using (StreamReader sr = new StreamReader(fs)) details += sr.ReadToEnd(); } catch { }
            try { if (File.Exists(err)) details += "\r\n" + File.ReadAllText(err); } catch { }
            KillTree(backend.Id);
            MessageBox.Show("90 秒内没有取得大肥鱼管理页面地址。\r\n\r\n" + details + "\r\n日志：" + log, "DFY-Space 启动失败", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new DfyMainForm(url, backend.Id));
    }

    [STAThread]
    private static void Main(string[] args)
    {
        try { SetCurrentProcessExplicitAppUserModelID("OpenAI.DFYSpace.331.Desktop"); } catch { }
        StartBackendAndShow();
    }
}