@echo off
cd /d "%~dp0"
echo =========================================
echo   Starting ATHAR ^| أثر
echo =========================================
echo.
echo Starting the Backend Server...

:: Start the Node.js server and keep window open (cmd /k)
start "ATHAR Server" cmd /k "node server.js"

echo.
echo Waiting for server to initialize (3 seconds)...
timeout /t 3 /nobreak >nul

echo.
echo Opening the UI via HTML file...
start "" "%~dp0public\index.html"
exit
