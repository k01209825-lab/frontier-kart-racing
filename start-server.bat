@echo off
title FRONTIER KART RACING - Local Dev Server
echo Membuka FRONTIER KART RACING di http://localhost:8080 ...
start "" "http://localhost:8080"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-server.ps1" -Port 8080
pause
