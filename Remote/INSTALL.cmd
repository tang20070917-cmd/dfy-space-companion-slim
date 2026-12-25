@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title DFY Remote Desktop - Setup
echo DFY Remote Desktop 1.1 - Windows x64 / Android
echo Checking all 4 installer files. Please wait...
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; if ((Get-FileHash -LiteralPath '.\Windows\Sunshine-Windows-AMD64-installer.msi' -Algorithm SHA256).Hash -ne '1d7fed8beecd5889dc7ff14cf9f42d6d38f37c3066c13c6c2a5f4e91847e0ccf') {exit 1}"
if errorlevel 1 goto bad
echo OK  Windows\Sunshine-Windows-AMD64-installer.msi
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; if ((Get-FileHash -LiteralPath '.\Android\app-nonRoot-release.apk' -Algorithm SHA256).Hash -ne 'a871f6190365386ef3ac5722a016d4da015ee1555631ec257f6e5dc3f4a45fe0') {exit 1}"
if errorlevel 1 goto bad
echo OK  Android\app-nonRoot-release.apk
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; if ((Get-FileHash -LiteralPath '.\Android\tailscale-android-universal-1.106.7.apk' -Algorithm SHA256).Hash -ne 'de7e58c3c3fbda418580a9048a5d4e12edebf57990ac2c2aa44ddc78f3109463') {exit 1}"
if errorlevel 1 goto bad
echo OK  Android\tailscale-android-universal-1.106.7.apk
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; if ((Get-FileHash -LiteralPath '.\Windows\tailscale-setup-1.106.6-amd64.msi' -Algorithm SHA256).Hash -ne '9b7bef47bc3b6eb717118fc591413321eb0737c59b801c5347ec71dd25cab38b') {exit 1}"
if errorlevel 1 goto bad
echo OK  Windows\tailscale-setup-1.106.6-amd64.msi

if /i "%~1"=="check" goto done
echo.
echo Personal use only. Review Tailscale terms at https://tailscale.com/terms
echo Skip any program you already have installed.
if exist "%ProgramFiles%\Tailscale\tailscale.exe" echo Existing Tailscale detected.
choice /C YN /N /M "1. Open Tailscale setup? [Y/N] "
if errorlevel 2 goto sunshine
if not errorlevel 1 goto done
call :setup "Windows\tailscale-setup-1.106.6-amd64.msi"
:sunshine
if exist "%ProgramFiles%\Sunshine\sunshine.exe" echo Existing Sunshine detected.
choice /C YN /N /M "2. Open Sunshine setup? [Y/N] "
if errorlevel 2 goto phone
if not errorlevel 1 goto done
call :setup "Windows\Sunshine-Windows-AMD64-installer.msi"
:phone
echo.
echo Copy both APK files to your Android phone. Skip already installed apps.
start "" explorer.exe "%~dp0Android"
echo Next: run START.cmd for the optional pairing assistant.
goto done
:setup
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $s=Get-AuthenticodeSignature -LiteralPath '.\%~1'; Write-Host $s.Status $s.SignerCertificate.Subject; if ($s.Status -ne 'Valid') {exit 1}"
if errorlevel 1 (
 echo Windows could not verify the signature. Setup skipped. Check Windows Update and network.
 exit /b 1
)
start "" /wait "%SystemRoot%\System32\msiexec.exe" /i "%~dp0%~1" /norestart
set "MSI_RESULT=%errorlevel%"
if "%MSI_RESULT%"=="3010" echo Restart Windows later to finish setup.
if not "%MSI_RESULT%"=="0" echo Windows Installer returned code %MSI_RESULT%.
exit /b 0
:bad
echo Missing file or hash mismatch. Stop and extract again.
pause
exit /b 1
:done
echo Done.
pause
exit /b 0