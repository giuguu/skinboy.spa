@echo off
chcp 65001 >nul
title SkinBody Spa - Servidor
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  No se encontro Node.js en este computador.
  echo  Descargalo e instalalo desde https://nodejs.org  ^(version LTS^) y vuelve a abrir este archivo.
  echo.
  start "" https://nodejs.org
  pause
  exit /b
)

if not exist "node_modules\transbank-sdk" (
  echo  Instalando el SDK oficial de Transbank ^(solo la primera vez^)...
  call npm install --omit=dev
  if errorlevel 1 (
    echo  No se pudo instalar. Revisa tu conexion a internet y vuelve a intentarlo.
    pause
    exit /b
  )
)

if not exist ".env" (
  copy ".env.example" ".env" >nul
  echo  Se creo el archivo .env con la configuracion. Ahi van las claves de Webpay / Mercado Pago.
)

echo.
echo  Iniciando SkinBody Spa...  NO CIERRES ESTA VENTANA mientras uses el sitio.
echo  Sitio:  http://localhost:3000
echo  Panel:  http://localhost:3000/admin.html
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
node server.js
echo.
echo  El servidor se detuvo.
pause
