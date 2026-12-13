@echo off
cd /d "%~dp0"
start "" "http://localhost:8765/"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0web\serve.ps1"
