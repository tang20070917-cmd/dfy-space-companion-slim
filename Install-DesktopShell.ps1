# DFY-Space Companion Slim - native WebView2 desktop shell installer
# Windows PowerShell 5.1. Run after extracting this portable package.
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$base = Join-Path $root 'desktop-shell'
$csFile = Join-Path $base 'DFY-Space-Desktop.cs'
$bridge = Join-Path $root 'bridge.js'
$start = Join-Path $root 'START.cmd'
if (!(Test-Path $csFile) -or !(Test-Path $bridge) -or !(Test-Path $start)) {
    throw '缺少精简版程序文件。请先完整解压 ZIP，并从解压目录运行本脚本。'
}

# Require the WebView2 Runtime; this is the runtime, not the browser UI.
$wvRoots = @(
 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\*',
 'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\*',
 'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\*'
)
$wv = foreach ($rk in $wvRoots) {
    Get-ItemProperty $rk -ErrorAction SilentlyContinue | Where-Object { $_.name -match 'WebView2 Runtime' }
}
if (!$wv) {
    throw '未检测到 Microsoft Edge WebView2 Runtime。请先安装官方 WebView2 Evergreen Runtime。'
}

# Download official WebView2 SDK package for compilation.
$pkgDir = Join-Path $base 'webview2-package'
$nuget = Join-Path $base 'Microsoft.Web.WebView2.nupkg'
$zip = Join-Path $base 'Microsoft.Web.WebView2.zip'
$indexUrl = 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/index.json'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$idx = Invoke-RestMethod -Uri $indexUrl -TimeoutSec 30
$stable = @($idx.versions | Where-Object { $_ -notmatch '-' })
if (!$stable.Count) { throw 'NuGet 未返回稳定版本。' }
$version = $stable[-1]
$pkgUrl = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg"
Write-Host "正在获取 Microsoft.Web.WebView2 $version ..."
Invoke-WebRequest -Uri $pkgUrl -OutFile $nuget -UseBasicParsing -TimeoutSec 120
Copy-Item $nuget $zip -Force
if (Test-Path $pkgDir) { Remove-Item $pkgDir -Recurse -Force }
Expand-Archive -Path $zip -DestinationPath $pkgDir -Force

$lib = Join-Path $pkgDir 'lib\net462'
$winformsDll = Join-Path $lib 'Microsoft.Web.WebView2.WinForms.dll'
$coreDll = Join-Path $lib 'Microsoft.Web.WebView2.Core.dll'
$nativeCandidates = @(
 (Join-Path $pkgDir 'build\native\x64\WebView2Loader.dll'),
 (Join-Path $pkgDir 'runtimes\win-x64\native\WebView2Loader.dll')
)
$loader = $nativeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (!(Test-Path $winformsDll) -or !(Test-Path $coreDll) -or !$loader) {
    throw 'WebView2 NuGet 包缺少所需的 net462 或 x64 文件。'
}

$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (!(Test-Path $csc)) { throw '未找到 .NET Framework C# 编译器 csc.exe。' }

$tmpExe = Join-Path $base 'DFY-Space-Desktop.new.exe'
$exe = Join-Path $base 'DFY-Space-Desktop.exe'
& $csc /nologo /target:winexe /out:$tmpExe /reference:System.dll /reference:System.Core.dll /reference:System.Drawing.dll /reference:System.Windows.Forms.dll /reference:$winformsDll /reference:$coreDll $csFile
if ($LASTEXITCODE -ne 0 -or !(Test-Path $tmpExe)) {
    throw '桌面窗口编译失败。旧 EXE（如果存在）未覆盖。'
}
Move-Item $tmpExe $exe -Force
Copy-Item $winformsDll $base -Force
Copy-Item $coreDll $base -Force
Copy-Item $loader (Join-Path $base 'WebView2Loader.dll') -Force

$wrapper = Join-Path $root 'DFY-Desktop-Backend.cmd'
if (!(Test-Path $wrapper)) {
    [IO.File]::WriteAllText($wrapper, "@echo off`r`nset DFY_DESKTOP_SHELL=1`r`ncall `"%~dp0START.cmd`"`r`n", (New-Object Text.ASCIIEncoding))
}
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcut = Join-Path $desktop 'DFY-Space Companion Slim.lnk'
$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($shortcut)
$sc.TargetPath = $exe
$sc.Arguments = ''
$sc.WorkingDirectory = $root
$sc.IconLocation = "$env:SystemRoot\System32\shell32.dll,220"
$sc.Description = 'DFY-Space Companion Slim - 独立窗口、任务栏与系统托盘'
$sc.Save()

Write-Host ''
Write-Host '精简版原生桌面窗口已安装。' -ForegroundColor Green
Write-Host "桌面快捷方式：$shortcut"
Write-Host "桌面程序：$exe"
Write-Host '关闭窗口会隐藏到托盘；双击托盘图标恢复；托盘菜单退出会停止本次后台进程树。'
Write-Host '如需固定到任务栏，请启动后右键任务栏图标并选择“固定到任务栏”。'
