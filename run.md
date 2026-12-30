# Hướng dẫn cài đặt và chạy dự án DT WEB (từ lúc mới clone)

Tài liệu này mô tả đầy đủ quy trình cài đặt và chạy dự án **DT WEB** (Laravel 12 + React 19 / Vite 7 + MySQL) trên Windows (XAMPP), được đồng bộ 1-1 với script tự động **`setup-and-run.bat`**.

> **Chạy nhanh 1-click:** Sau khi clone dự án, chỉ cần nháy đúp file **`setup-and-run.bat`** ở thư mục gốc. Script tự động chạy đúng 8 bước từ `[0/7]` đến `[7/7]` bên dưới và an toàn khi chạy lại nhiều lần (bỏ qua bước đã cài, giữ nguyên `.env` và dữ liệu cũ).

---

## Bước 0 `[0/7]`: Kiểm tra môi trường

Đảm bảo máy đã cài đặt sẵn:
- **PHP >= 8.2** đã bật extension `pdo_mysql` (XAMPP mặc định tại `C:\xampp\php\php.exe` — script tự thêm vào `PATH` nếu thiếu và tự kiểm tra `pdo_mysql`)
- **Composer 2**
- **Node.js & npm** (Vite 7 yêu cầu Node.js `20.19+`, `22.12+` hoặc khuyến nghị `24 LTS`)
- **MySQL / MariaDB** (XAMPP mặc định tại `C:\xampp\mysql\bin\mysqld.exe`)

Kiểm tra nhanh trong PowerShell:

```powershell
php -v
composer --version
node -v
npm.cmd -v
```

*(Nếu PowerShell chưa nhận `php`, thêm tạm vào `PATH`: `$env:Path = "C:\xampp\php;" + $env:Path`)*

Tạo sẵn các thư mục cache/storage của Laravel để tránh lỗi quyền/thiếu thư mục khi Composer chạy script `package:discover`:

```powershell
New-Item -ItemType Directory -Force -Path "bootstrap\cache", "storage\framework\cache\data", "storage\framework\sessions", "storage\framework\views", "storage\logs" | Out-Null
```

---

## Bước 1 `[1/7]`: Cài đặt thư viện PHP (`vendor`)

*(Bỏ qua nếu đã có `vendor\autoload.php`)*

```powershell
composer install --no-interaction
```

> **Lưu ý khi gặp lỗi trên Windows:**
> - Nếu lệnh `composer install` bị treo lâu ở bước `Generating optimized autoload files`, có thể tạm đổi `"optimize-autoloader": false` trong `composer.json`, chạy `composer dump-autoload`, rồi khôi phục lại `true`.
> - Nếu Laravel báo `The bootstrap\cache directory must be present and writable`, đảm bảo đã tạo các thư mục ở Bước 0 rồi chạy lại `php artisan package:discover`.

---

## Bước 2 `[2/7]`: Cài đặt thư viện giao diện (`node_modules`)

*(Bỏ qua nếu thư mục `node_modules` đã tồn tại)*

```powershell
npm.cmd ci
```

*(Nếu npm báo lỗi `EALLOWREMOTE` với gói `xlsx`, dùng lệnh dự phòng mà `setup-and-run.bat` tự thử: `npm.cmd ci --allow-remote=root`)*

---

## Bước 3 `[3/7]`: Tạo `.env`, thư mục cache/storage và sinh `APP_KEY`

1. Tạo file `.env` từ `.env.example` (nếu chưa có; nếu đã có thì giữ nguyên):

```powershell
Copy-Item .env.example .env
```

2. Khám phá package, sinh `APP_KEY` (chỉ chạy khi `APP_KEY=` đang trống) và xóa cache cấu hình:

```powershell
php artisan package:discover --ansi
php artisan key:generate --ansi
php artisan config:clear
```

Cấu hình cơ bản mặc định trong `.env` (từ `.env.example`):

```dotenv
APP_ENV=local
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=dt_web_connect_api
DB_USERNAME=root
DB_PASSWORD=

SESSION_DRIVER=file
CACHE_STORE=file
QUEUE_CONNECTION=sync

OTP_URL=
```

> **Lưu ý:** URL dịch vụ OTP luôn lấy từ biến `OTP_URL` trong `.env` (không ghi cứng trong mã nguồn). Để trống `OTP_URL=` sẽ tắt đăng nhập OTP ở local; khi cần bật OTP, điền `OTP_URL=https://<domain>` (hoặc `https://<domain>/sign-in`) vào `.env` rồi chạy `php artisan config:clear`.

---

## Bước 4 `[4/7]`: Kiểm tra và khởi động MySQL (XAMPP)

Nếu MySQL chưa chạy, bật **MySQL** trong XAMPP Control Panel hoặc khởi động bằng lệnh (script `setup-and-run.bat` sẽ tự mở cửa sổ thu nhỏ và chờ tối đa 15 giây đến khi kết nối được):

```powershell
C:\xampp\mysql\bin\mysqld.exe --defaults-file=C:\xampp\mysql\bin\my.ini --standalone
```

---

## Bước 5 `[5/7]`: Tạo database, chạy migration và nạp dữ liệu mẫu

1. **Tạo database** theo cấu hình trong `.env` (mặc định `dt_web_connect_api`, bảng mã `utf8mb4`):

```powershell
php -r "`$pdo = new PDO('mysql:host=127.0.0.1;port=3306', 'root', ''); `$pdo->exec('CREATE DATABASE IF NOT EXISTS dt_web_connect_api CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');"
```

2. **Chạy migration và nạp dữ liệu mẫu:**
   - Nếu database **đang trống** (chưa có bảng nào) → chạy migration kèm seeder demo `CuaHangDemoSeeder`:
     ```powershell
     php artisan migrate --seed --seeder=CuaHangDemoSeeder --force
     ```
   - Nếu database **đã có bảng** → chỉ chạy migration bổ sung để giữ nguyên dữ liệu hiện có:
     ```powershell
     php artisan migrate --force
     ```

---

## Bước 6 `[6/7]`: Build giao diện React (Vite)

Nếu còn sót file `public\hot` từ lần chạy `npm run dev` trước đó, xóa bỏ để Laravel nạp đúng bundle production trong `public\build\` (script `setup-and-run.bat` tự xóa):

```powershell
if (Test-Path "public\hot") { Remove-Item -Force "public\hot" }
npm.cmd run build
```

Lệnh này tạo bộ tài nguyên production trong thư mục `public/build/`.

---

## Bước 7 `[7/7]`: Khởi động Laravel server và truy cập

Nếu cổng `8000` chưa có server nào chạy, khởi động Laravel server:

```powershell
php artisan serve --host=127.0.0.1 --port=8000
```

*(Những lần chạy sau khi đã cài đủ môi trường, có thể dùng `setup-and-run.bat` hoặc `run.bat` ở thư mục gốc.)*

Kiểm tra nhanh trong PowerShell (kỳ vọng trả về `200`):

```powershell
(Invoke-WebRequest -Uri "http://127.0.0.1:8000/" -UseBasicParsing).StatusCode
```

### Đường dẫn truy cập & tài khoản kiểm thử

| Khu vực | Địa chỉ | Thông tin kiểm thử |
| --- | --- | --- |
| **Trang cửa hàng** | http://127.0.0.1:8000/ | Duyệt sản phẩm, thêm giỏ hàng, đặt hàng COD |
| **Tra cứu đơn hàng** | http://127.0.0.1:8000/tra-cuu-don-hang | Mã đơn: `DTDEMO003` — SĐT: `0000000003` |
| **Trang quản trị** | http://127.0.0.1:8000/admin/dang-nhap | `admin` / `admin123` hoặc `demo_nhanvien` / `DemoLocal!2026` |
