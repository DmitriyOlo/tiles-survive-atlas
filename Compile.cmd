@echo off
cd /d "%~dp0"
node build.cjs tools
if errorlevel 1 (pause & exit /b 1)
echo Open bin\MapSurveyLive2.exe to start.
pause
