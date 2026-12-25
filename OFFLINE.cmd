@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"
set "PATH=%~dp0runtime;%ProgramFiles%\nodejs;%ProgramFiles%\Tailscale;%PATH%"
where node.exe >nul 2>&1
if errorlevel 1 (
 echo Install Node.js LTS from https://nodejs.org/en/download
 pause
 exit /b 1
)
node bridge.js offline
pause
