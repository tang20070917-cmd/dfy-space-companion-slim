@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "CSC=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (
 echo .NET Framework 4.x compiler missing.
 pause
 exit /b 1
)
if not exist "%LOCALAPPDATA%\DFYGuard2\World3" mkdir "%LOCALAPPDATA%\DFYGuard2\World3"
"%CSC%" /nologo /codepage:65001 /target:winexe /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll /out:"%LOCALAPPDATA%\DFYGuard2\World3\DFYPet.exe" Pet.cs
if errorlevel 1 (
 echo Close any previous pet before starting a new one.
 pause
 exit /b 1
)
start "" "%LOCALAPPDATA%\DFYGuard2\World3\DFYPet.exe"
