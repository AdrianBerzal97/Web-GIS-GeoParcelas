@echo off
setlocal
cd /d "%~dp0" || exit /b 1
title GeoParcelas Estudios

python --version >nul 2>&1
if errorlevel 1 (
    echo Se requiere Python 3 disponible en PATH.
    pause
    exit /b 1
)

set "GEOPARCELAS_CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%GEOPARCELAS_CHROME%" set "GEOPARCELAS_CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%GEOPARCELAS_CHROME%" set "GEOPARCELAS_CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not exist "%GEOPARCELAS_CHROME%" (
    echo No se ha encontrado Google Chrome.
    pause
    exit /b 1
)

set "GEOPARCELAS_URL=http://127.0.0.1:8010/"
python -c "import socket; s=socket.socket(); s.bind(('127.0.0.1',8010))" >nul 2>&1
if errorlevel 1 (
    echo El puerto 8010 no esta disponible.
    pause
    exit /b 1
)

start "GeoParcelas Estudios - Servidor local" python -m http.server 8010 --bind 127.0.0.1
powershell -NoProfile -Command "for ($attempt=0; $attempt -lt 20; $attempt++) { try { $null=Invoke-WebRequest -UseBasicParsing -Uri $env:GEOPARCELAS_URL -TimeoutSec 1; exit 0 } catch { Start-Sleep -Milliseconds 250 } }; exit 1"
if errorlevel 1 (
    echo No se pudo iniciar el servidor local.
    pause
    exit /b 1
)
start "" "%GEOPARCELAS_CHROME%" "%GEOPARCELAS_URL%"
