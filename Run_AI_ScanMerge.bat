@echo off
title AI ScanMerge Pro - PC App Server
echo Starting AI ScanMerge Pro...
echo ===================================

if not exist "node_modules\" (
    echo [1/3] Installing dependencies... This may take a minute.
    call npm install
) else (
    echo [1/3] Dependencies found.
)

echo [2/3] Building the latest web app files...
call npm run build

echo [3/3] Starting the local PC server...
start "AI ScanMerge Server" cmd /c "npm start"

echo Waiting for the server to start...
timeout /t 3 >nul

echo Opening AI ScanMerge Pro in your default browser...
start http://localhost:3000

echo Done! You can close this window now. The server is running in the background window.
exit
