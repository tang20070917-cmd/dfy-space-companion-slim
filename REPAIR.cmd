@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
set "PATH=%~dp0runtime;%ProgramFiles%\nodejs;%PATH%"
node recover.js
if not "%errorlevel%"=="2" goto end
echo Close the running DFY Space windows first. Existing changed files will be backed up.
choice /C YN /M "Restore changed program files from the tested bundled copy"
if errorlevel 2 goto end
if errorlevel 1 node recover.js --restore
:end
pause
