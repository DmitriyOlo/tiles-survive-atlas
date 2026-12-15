@echo off
cd /d "%~dp0"
node build.cjs
if errorlevel 1 (pause & exit /b 1)
start "" "dist\TilesSurvive-2026-12-15.html"
