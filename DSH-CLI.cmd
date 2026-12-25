@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"
set "PATH=%~dp0runtime;%ProgramFiles%\nodejs;%PATH%"
where node.exe >nul 2>&1
if errorlevel 1 (
 echo Please install Node.js 24.9 or later.
 pause
 exit /b 1
)
echo Install optional DeepSeek Harness CLI 0.2.2-rc.5 from npm in your private DFY folder?
choice /C YN /M "Download CLI and dependencies"
if errorlevel 2 exit /b 0
call npm.cmd install --prefix "%LOCALAPPDATA%\DFYGuard2\PrivateHarness\cli" --no-audit --no-fund --no-save @deepseek-ai/dsh@0.2.2-rc.5
pause
