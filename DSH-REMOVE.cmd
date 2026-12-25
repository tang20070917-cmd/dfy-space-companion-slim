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
node deepseek.js remove
pause
