@echo off
chcp 65001 >nul
setlocal
title DT WEB - Auto Build ^& Run (127.0.0.1:8000)

cd /d "%~dp0"

where php >nul 2>nul
if errorlevel 1 (
    if exist "C:\xampp\php\php.exe" (
        set "PATH=C:\xampp\php;%PATH%"
    ) else (
        echo [LOI] Khong tim thay PHP trong PATH hoac C:\xampp\php.
        cmd /k
        exit /b 1
    )
)

echo [1/2] Dang build giao dien React (npm.cmd run build)...
call npm.cmd run build
if errorlevel 1 (
    echo.
    echo [LOI] Build giao dien that bai.
    cmd /k
    exit /b 1
)

echo.
netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul
if not errorlevel 1 (
    echo [THONG BAO] Da build xong! Cong 8000 dang co server chay san tai http://127.0.0.1:8000
    start "" "http://127.0.0.1:8000"
    echo.
    cmd /k
    exit /b 0
)

echo [2/2] Dang khoi dong Laravel server...
echo ====================================================
echo   DT WEB dang chay tai: http://127.0.0.1:8000
echo   Nhan Ctrl+C (chon N) de dung server va giu terminal.
echo ====================================================
echo.

start "" "http://127.0.0.1:8000"
php artisan serve --host=127.0.0.1 --port=8000

echo.
echo [THONG BAO] Server da dung. Terminal van giu mo tai %CD%.
cmd /k
