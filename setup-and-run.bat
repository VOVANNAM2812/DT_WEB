@echo off
chcp 65001 >nul
setlocal EnableExtensions EnableDelayedExpansion
title DT WEB - 1-Click Setup ^& Run (127.0.0.1:8000)

cd /d "%~dp0"

echo ============================================================
echo   DT WEB - 1-CLICK SETUP ^& RUN (TU SAU CLONE DEN KHI CHAY)
echo ============================================================
echo.

:: ------------------------------------------------------------
:: Buoc 0: Kiem tra moi truong (PHP, Composer, Node/npm)
:: ------------------------------------------------------------
echo [0/7] Kiem tra moi truong ^(PHP, Composer, Node/npm^)...
where php >nul 2>nul
if errorlevel 1 (
    if exist "C:\xampp\php\php.exe" (
        set "PATH=C:\xampp\php;%PATH%"
    ) else (
        echo [LOI] Khong tim thay PHP trong PATH hoac C:\xampp\php.
        echo       Vui long cai XAMPP hoac PHP ^>= 8.2 roi thu lai.
        goto :fail
    )
)

where composer >nul 2>nul
if errorlevel 1 (
    echo [LOI] Khong tim thay Composer trong PATH.
    echo       Vui long cai Composer 2: https://getcomposer.org/
    goto :fail
)

where npm.cmd >nul 2>nul
if errorlevel 1 (
    echo [LOI] Khong tim thay npm ^(Node.js^) trong PATH.
    echo       Vui long cai Node.js LTS ^(20.19+, 22.12+ hoac 24 LTS^): https://nodejs.org/
    goto :fail
)

php -r "exit(extension_loaded('pdo_mysql') ? 0 : 1);"
if errorlevel 1 (
    echo [LOI] PHP chua bat extension pdo_mysql.
    echo       Hay mo C:\xampp\php\php.ini, bo dau ; truoc extension=pdo_mysql roi thu lai.
    goto :fail
)
echo       Moi truong hop le.
echo.

:: Dam bao thu muc cache/storage ton tai truoc khi chay composer scripts
if not exist "bootstrap\cache" mkdir "bootstrap\cache"
if not exist "storage\framework\cache\data" mkdir "storage\framework\cache\data"
if not exist "storage\framework\sessions" mkdir "storage\framework\sessions"
if not exist "storage\framework\views" mkdir "storage\framework\views"
if not exist "storage\logs" mkdir "storage\logs"

:: ------------------------------------------------------------
:: Buoc 1: Cai dat thu vien PHP (vendor)
:: ------------------------------------------------------------
echo [1/7] Kiem tra thu vien PHP ^(vendor^)...
if not exist "vendor\autoload.php" (
    echo       Dang chay composer install --no-interaction...
    call composer install --no-interaction
    if errorlevel 1 (
        echo [LOI] composer install that bai.
        echo       Neu bi treo o buoc optimize-autoloader, xem muc Luu y trong run.md.
        goto :fail
    )
) else (
    echo       Da co vendor\autoload.php - bo qua.
)
echo.

:: ------------------------------------------------------------
:: Buoc 2: Cai dat thu vien giao dien (node_modules)
:: ------------------------------------------------------------
echo [2/7] Kiem tra thu vien giao dien ^(node_modules^)...
if not exist "node_modules" (
    echo       Dang chay npm.cmd ci...
    call npm.cmd ci
    if errorlevel 1 (
        echo       Thu lai voi npm.cmd ci --allow-remote=root...
        call npm.cmd ci --allow-remote=root
        if errorlevel 1 (
            echo [LOI] Cai thu vien npm that bai.
            goto :fail
        )
    )
) else (
    echo       Da co node_modules - bo qua.
)
echo.

:: ------------------------------------------------------------
:: Buoc 3: Tao .env, thu muc cache/storage va sinh APP_KEY
:: ------------------------------------------------------------
echo [3/7] Cau hinh .env, thu muc cache va APP_KEY...
if not exist ".env" (
    copy /Y ".env.example" ".env" >nul
    echo       Da tao file .env tu .env.example.
) else (
    echo       Da co file .env - giu nguyen.
)

php artisan package:discover --ansi
if errorlevel 1 (
    echo [LOI] php artisan package:discover that bai.
    goto :fail
)

php -r "$c = @file_get_contents('.env'); exit(preg_match('/^APP_KEY=\S+/m', (string)$c) ? 0 : 1);"
if errorlevel 1 (
    echo       APP_KEY dang trong - dang sinh khoa moi...
    php artisan key:generate --ansi
    if errorlevel 1 (
        echo [LOI] Khong the sinh APP_KEY.
        goto :fail
    )
) else (
    echo       APP_KEY da ton tai - giu nguyen.
)

php artisan config:clear
echo.

:: ------------------------------------------------------------
:: Buoc 4: Kiem tra va khoi dong MySQL (XAMPP)
:: ------------------------------------------------------------
echo [4/7] Kiem tra va khoi dong MySQL...
call :check_mysql
if errorlevel 1 (
    if exist "C:\xampp\mysql\bin\mysqld.exe" (
        echo       MySQL chua chay - dang khoi dong MySQL cua XAMPP...
        start "DT WEB - MySQL" /MIN "C:\xampp\mysql\bin\mysqld.exe" --defaults-file="C:\xampp\mysql\bin\my.ini" --standalone
        set "MYSQL_READY=0"
        for /L %%i in (1,1,15) do (
            if "!MYSQL_READY!"=="0" (
                timeout /t 1 /nobreak >nul
                call :check_mysql
                if not errorlevel 1 set "MYSQL_READY=1"
            )
        )
        if "!MYSQL_READY!"=="0" (
            echo [LOI] Da thu khoi dong MySQL nhung chua ket noi duoc sau 15 giay.
            echo       Hay mo XAMPP Control Panel va bat MySQL thu cong roi chay lai.
            goto :fail
        )
        echo       MySQL da san sang.
    ) else (
        echo [LOI] Khong ket noi duoc MySQL va khong tim thay C:\xampp\mysql\bin\mysqld.exe.
        echo       Hay bat MySQL/MariaDB roi chay lai script nay.
        goto :fail
    )
) else (
    echo       MySQL dang hoat dong.
)
echo.

:: ------------------------------------------------------------
:: Buoc 5: Tao database, chay migration va nap du lieu mau
:: ------------------------------------------------------------
echo [5/7] Tao database va cap nhat du lieu...
for /f "usebackq delims=" %%T in (`php -r "$e=[]; foreach(@file('.env',2)?:[] as $l){$l=trim($l); if($l===''||$l[0]==='#')continue; $p=explode('=',$l,2); if(count($p)==2)$e[trim($p[0])]=trim($p[1],chr(34).chr(39).' ');} $h=$e['DB_HOST']??'127.0.0.1'; $pt=$e['DB_PORT']??'3306'; $db=preg_replace('/[^a-zA-Z0-9_]/','',$e['DB_DATABASE']??'dt_web_connect_api'); $u=$e['DB_USERNAME']??'root'; $pw=$e['DB_PASSWORD']??''; $pdo=new PDO('mysql:host='.$h.';port='.$pt,$u,$pw); $pdo->exec('CREATE DATABASE IF NOT EXISTS '.$db.' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'); echo count($pdo->query('SHOW TABLES FROM '.$db)->fetchAll(PDO::FETCH_COLUMN));"`) do set "TABLE_COUNT=%%T"

if not defined TABLE_COUNT (
    echo [LOI] Khong the tao hoac kiem tra database trong MySQL.
    goto :fail
)

if "%TABLE_COUNT%"=="0" (
    echo       Database dang trong - dang chay migrate va nap du lieu demo ^(CuaHangDemoSeeder^)...
    php artisan migrate --seed --seeder=CuaHangDemoSeeder --force
) else (
    echo       Database da co %TABLE_COUNT% bang - chi chay migrate bo sung ^(giu nguyen du lieu^)...
    php artisan migrate --force
)
if errorlevel 1 (
    echo [LOI] Chay migration/seed that bai.
    goto :fail
)
echo.

:: ------------------------------------------------------------
:: Buoc 6: Build giao dien React (Vite)
:: ------------------------------------------------------------
echo [6/7] Dang build giao dien React ^(npm.cmd run build^)...
if exist "public\hot" (
    del /F /Q "public\hot" >nul 2>nul
    echo       Da xoa file public\hot cu ^(tranh tro ve Vite dev server^).
)
call npm.cmd run build
if errorlevel 1 (
    echo [LOI] Build giao dien that bai.
    goto :fail
)
echo.

:: ------------------------------------------------------------
:: Buoc 7: Khoi dong Laravel server va truy cap
:: ------------------------------------------------------------
echo [7/7] Khoi dong Laravel server...
netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul
if not errorlevel 1 (
    echo [THONG BAO] Cong 8000 dang co server chay san tai http://127.0.0.1:8000
    start "" "http://127.0.0.1:8000"
    echo.
    cmd /k
    exit /b 0
)

echo ============================================================
echo   Cua hang:   http://127.0.0.1:8000/
echo   Tra cuu:    http://127.0.0.1:8000/tra-cuu-don-hang
echo               ^(Ma don: DTDEMO003 ^| SDT: 0000000003^)
echo   Quan tri:   http://127.0.0.1:8000/admin/dang-nhap
echo               ^(admin / admin123 hoac demo_nhanvien / DemoLocal!2026^)
echo   Nhan Ctrl+C de dung server.
echo ============================================================
echo.

start "" "http://127.0.0.1:8000"
php artisan serve --host=127.0.0.1 --port=8000

echo.
echo [THONG BAO] Server da dung.
cmd /k
exit /b 0

:check_mysql
php -r "$e=[]; foreach(@file('.env',2)?:[] as $l){$l=trim($l); if($l===''||$l[0]==='#')continue; $p=explode('=',$l,2); if(count($p)==2)$e[trim($p[0])]=trim($p[1],chr(34).chr(39).' ');} $h=$e['DB_HOST']??'127.0.0.1'; $pt=$e['DB_PORT']??'3306'; $u=$e['DB_USERNAME']??'root'; $pw=$e['DB_PASSWORD']??''; try{new PDO('mysql:host='.$h.';port='.$pt,$u,$pw,[PDO::ATTR_TIMEOUT=>2]); exit(0);}catch(Throwable $x){exit(1);}" >nul 2>nul
exit /b %errorlevel%

:fail
echo.
echo [THAT BAI] Qua trinh cai dat/khoi chay gap loi. Xem thong bao o tren.
cmd /k
exit /b 1
