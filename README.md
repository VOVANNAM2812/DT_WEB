# DT WEB — Website bán hàng DT Group (Siêu thị DT — DT FOOD)

Nhóm 1A phát triển website thương mại điện tử Yến sào & Rong nho Khánh Hòa sử dụng **Laravel 12** và **MySQL/MariaDB** cho backend/API, kết hợp **React 19**, **TypeScript**, **Vite 7** và **Tailwind CSS 4** cho giao diện khách hàng và cổng quản trị. Laravel phục vụ cả giao diện SPA và API trên cùng một địa chỉ (`same-origin`).

## Yêu cầu môi trường

- **Git** và **Composer 2**.
- **PHP từ 8.2** trở lên, bật các extension chuẩn của Laravel và `pdo_mysql`.
- **Node.js**: khuyến nghị bản **24 LTS** (Vite 7 yêu cầu Node.js `20.19+` hoặc `22.12+`).
- **npm** đi kèm Node.js.
- **MySQL / MariaDB** (có thể dùng bản đi kèm XAMPP).

Trên Windows có thể dùng PHP và MySQL/MariaDB của XAMPP. Kiểm tra nhanh công cụ trong **PowerShell**:

```powershell
git --version
php -v
composer --version
node -v
npm.cmd --version
```

Nếu PowerShell chưa nhận lệnh `php` và XAMPP cài ở `C:\xampp`, thêm tạm vào `PATH` của phiên hiện tại:

```powershell
$env:Path = "C:\xampp\php;" + $env:Path
```

## 1. Clone dự án

Ví dụ lưu dự án tại `C:\xampp\htdocs\DT_WEB` (chọn 1 trong 2 cách tùy mục đích):

### Cách 1: Clone đầy đủ (giữ toàn bộ lịch sử commit)

Dành cho thành viên tham gia phát triển, tạo nhánh và đồng bộ Git:

```powershell
cd "C:\xampp\htdocs"
git clone https://github.com/VOVANNAM2812/DT_WEB.git
cd DT_WEB
```

### Cách 2: Clone chỉ lấy mã nguồn mới nhất (không kèm lịch sử commit)

Dành cho máy chỉ cần tải nhanh bản mới nhất để cài đặt hoặc chạy thử:

```powershell
cd "C:\xampp\htdocs"
git clone --depth 1 https://github.com/VOVANNAM2812/DT_WEB.git
cd DT_WEB
Remove-Item -Recurse -Force .git
```

*(Nếu vẫn muốn giữ kết nối Git để `git pull` về sau và chỉ bỏ lịch sử commit cũ, bỏ dòng `Remove-Item -Recurse -Force .git` ở cuối.)*

Toàn bộ backend API, giao diện React (khách hàng + quản trị) và bộ dữ liệu mẫu đã được tích hợp trên nhánh `main`. Khi lấy code mới về sau, lưu thay đổi cá nhân trước rồi chạy `git pull --ff-only`.

## 2. Cài thư viện PHP

Tại thư mục gốc dự án (nơi có file `artisan` và `composer.json`), chạy:

```powershell
composer install
```

Composer sẽ cài đặt thư viện theo `composer.lock` và tạo thư mục `vendor`.

## 3. Tạo cấu hình môi trường (`.env`)

**Chỉ chạy hai lệnh sau khi cài lần đầu và chưa có file `.env`:**

```powershell
Copy-Item .env.example .env
php artisan key:generate
```

Nếu đã có `.env`, giữ nguyên file và `APP_KEY` hiện tại (chỉ chạy `php artisan key:generate` khi `APP_KEY` còn trống). Không đưa `.env`, mật khẩu hoặc khóa dịch vụ lên Git.

Kiểm tra các thông số cơ bản trong `.env`:

```dotenv
APP_NAME="DT Group"
APP_ENV=local
APP_DEBUG=true
APP_TIMEZONE=Asia/Ho_Chi_Minh
APP_URL=http://127.0.0.1:8000
```

## 4. Tạo database và nạp dữ liệu mẫu

1. Bật **MySQL** trong XAMPP (chỉ cần bật thêm **Apache** nếu bạn mở [phpMyAdmin](http://localhost/phpmyadmin)).
2. Tạo một database phát triển **trống** với bảng mã `utf8mb4` (ví dụ `dt_web_connect_api`). Giữ riêng database cũ nếu cần đối chiếu.
3. Cấu hình kết nối trong `.env` khớp với máy cá nhân:

```dotenv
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
OTP_SEND_SUCCESS_FIELD=success
OTP_VERIFY_SUCCESS_FIELD=success
```

> **Lưu ý về `OTP_URL`:**
> - Khi đặt `OTP_URL=` (để trống như `.env.example`), đăng nhập OTP của khách hàng sẽ tắt ở local (`settings.otpEnabled = false`).
> - Nếu file `.env` cũ **thiếu hẳn dòng `OTP_URL`**, Laravel sẽ lấy giá trị mặc định `https://besieuthidt.io.vn/sign-in` trong `config/services.php` và bật xác thực OTP thật qua Zalo. Sau khi sửa `.env`, chạy `php artisan config:clear`.

4. Chạy migration và nạp bộ dữ liệu demo đầy đủ:

```powershell
php artisan config:clear
php artisan migrate --seed --seeder=CuaHangDemoSeeder
```

Trên database mới, kết quả tạo **14 bảng nghiệp vụ** cùng bảng `migrations`:
- **2 danh mục**, **14 sản phẩm** (1 sản phẩm ẩn nên trang khách hiển thị 34/35 SKU), **35 quy cách (SKU)** và **149 ảnh**.
- **3 banner**, **3 đợt khuyến mãi** (áp dụng đến từng quy cách qua bảng `quy_cach_khuyen_mai`), **10 khách hàng mẫu**, **10 đánh giá** và **21 đơn hàng COD** trải đều 7 trạng thái (`cho_xac_nhan`, `da_xac_nhan`, `dang_giao`, `hoan_tat`, `giao_that_bai`, `da_hoan_hang`, `da_huy`).
- Giá bán và tồn kho thuộc bảng `quy_cach`; ảnh sản phẩm thuộc bảng `anh_quy_cach`. Ngưỡng miễn phí giao hàng (`500.000đ`) và phí mặc định (`30.000đ`) cấu hình tại `config/store.php`.

Schema dùng MySQL/MariaDB, không dùng SQLite cho migration nghiệp vụ. Nếu đã import SQL hoặc có dữ liệu sẵn, không chạy chồng migration tạo bảng — xem chi tiết tại [database/README.md](database/README.md).

### Các bộ Seeder hỗ trợ

| Lệnh chạy | Mục đích |
| --- | --- |
| `php artisan migrate --seed --seeder=CuaHangDemoSeeder` | Nạp đầy đủ danh mục, 35 SKU, khuyến mãi, banner, đánh giá, 21 đơn mẫu và tài khoản quản trị thử. |
| `php artisan db:seed --class=DanhMucDayDuSeeder` | Chỉ nạp/bổ sung danh mục, 35 SKU và 149 ảnh (không tạo đơn/khách/quản trị giả lập). |
| `php artisan migrate --seed` | Nạp bộ dữ liệu nhỏ (`SanPhamMauSeeder`: 2 danh mục, 9 sản phẩm, 12 SKU, 15 ảnh). |

Các seeder chỉ chạy ở môi trường `local`/`testing`, an toàn khi chạy lại (giữ nguyên giá, tồn kho và mật khẩu của bản ghi đã tồn tại). Xem thêm nguồn dữ liệu tại [database/SEED_DAY_DU.md](database/SEED_DAY_DU.md).

## 5. Cài thư viện giao diện

```powershell
npm.cmd ci
```

Nếu npm 12 báo lỗi `EALLOWREMOTE` khi cài gói `xlsx` từ `cdn.sheetjs.com`, dùng lệnh dự phòng:

```powershell
npm.cmd ci --allow-remote=root
```

Giữ nguyên `package-lock.json` để đồng bộ phiên bản giữa các máy.

## 6. Chạy dự án

### Cách 1: Chạy nhanh trên Windows (1 cửa sổ duy nhất)

Nháy đúp file **`run.bat`** ở thư mục gốc dự án (hoặc gõ `.\run.bat` trong terminal). Script sẽ tự động:
1. Chuyển vào đúng thư mục dự án và thêm `C:\xampp\php` vào `PATH` nếu thiếu.
2. Build bản giao diện mới nhất (`npm.cmd run build`).
3. Kiểm tra cổng `8000`, tự mở trình duyệt tại `http://127.0.0.1:8000` và chạy `php artisan serve` (giữ cửa sổ terminal không tự đóng).

### Cách 2: Chạy thủ công bằng lệnh

Mở PowerShell tại thư mục có file `artisan`:

```powershell
npm.cmd run build
php artisan serve --host=127.0.0.1 --port=8000
```

### Đường dẫn và dữ liệu kiểm thử

| Khu vực | Địa chỉ | Cách thử nghiệm |
| --- | --- | --- |
| **Cửa hàng khách** | http://127.0.0.1:8000/ | Duyệt/lọc sản phẩm, chọn quy cách, thêm vào giỏ và đặt hàng COD (không bắt buộc đăng nhập). |
| **Tra cứu đơn hàng** | http://127.0.0.1:8000/tra-cuu-don-hang | Nhập mã đơn `DTDEMO003` và số điện thoại nhận `0000000003`. |
| **Đăng nhập khách (OTP)** | http://127.0.0.1:8000/dang-nhap | Nhập SĐT 10 số → nhấn **Nhận mã** → nhập mã OTP 6 số (cần cấu hình `OTP_URL=https://...`). |
| **Cổng quản trị** | http://127.0.0.1:8000/admin/dang-nhap | Tài khoản demo local: `admin` / `admin123` (hoặc `demo_nhanvien` / `DemoLocal!2026`). Có sẵn 3 đơn chờ xác nhận và 18 đơn ở các trạng thái khác. |

Trong **Quản trị → Quản lý kho → Nhập kho**, có thể dùng file mẫu **`mau-nhap-hang.xlsx`** ở thư mục gốc (gồm hai cột `ma_quy_cach` và `so_luong_nhap`), sau đó điền nhà cung cấp và đơn giá nhập từng SKU để xác nhận cộng tồn kho vào MySQL (danh sách phiếu nhập lưu theo phiên quản trị).

### Khi phát triển giao diện React (Hot Reload)

Chỉ cần mở 2 cửa sổ terminal khi muốn sửa code React và cập nhật tức thì không cần build lại:
- **Cửa sổ 1:** `php artisan serve --host=127.0.0.1 --port=8000`
- **Cửa sổ 2:** `npm.cmd run dev`

Luôn truy cập qua cổng **`8000`** (`http://127.0.0.1:8000`) để React gửi cookie phiên và CSRF đúng về `/api/...` (cổng `5173` chỉ phục vụ tài nguyên Vite; không mở qua `localhost/DT_WEB/public`). Khi dừng làm việc với Vite, nhấn `Ctrl+C`, đảm bảo file `public/hot` đã được xóa, chạy `npm.cmd run build` và tải lại trang bằng `Ctrl+Shift+R`.

## 7. Kiểm thử & Tài liệu API

- **Kiểm tra kiểu TypeScript:**
  ```powershell
  npx.cmd tsc --noEmit
  ```
- **Chạy kiểm thử PHPUnit mặc định (không tác động database phát triển):**
  ```powershell
  php artisan test
  ```
- **Chạy kiểm thử tích hợp MySQL:** các test kế thừa `StoreTestCase` sẽ dùng `migrate:fresh` nên bắt buộc tạo riêng một database có tên bắt đầu bằng `dt_web_test_` và bật `DT_WEB_RUN_MYSQL_TESTS=1` (xem hướng dẫn tại [database/README.md](database/README.md) và [docs/API_DON_HANG.md](docs/API_DON_HANG.md)).
- **Tài liệu nghiệp vụ đơn hàng COD & tồn kho:** xem [docs/API_DON_HANG.md](docs/API_DON_HANG.md) (quy tắc trừ kho khi xác nhận, hoàn kho khi hủy đơn đã xác nhận hoặc nhận hoàn hàng, `Idempotency-Key` chống đặt trùng đơn và API thống kê doanh thu).

## Cập nhật sau khi kéo code mới

Lưu hoặc commit công việc hiện tại trước khi kéo code:

```powershell
git pull --ff-only
composer install
npm.cmd ci
php artisan config:clear
php artisan migrate
npm.cmd run build
```

Kiểm tra tên database trong `.env` và sao lưu dữ liệu trước khi chạy `migrate`. Tuyệt đối không chạy `migrate:fresh` trên database đang sử dụng.

## Lỗi thường gặp

| Lỗi | Cách xử lý |
| --- | --- |
| `Could not open input file: artisan` | Terminal đang đứng sai thư mục. Chạy `cd /d D:\www\DT_WEB` (đến nơi chứa file `artisan`) hoặc mở bằng `run.bat`. |
| Không tìm thấy `vendor/autoload.php` | Chạy `composer install` trong thư mục dự án. |
| `No application encryption key has been specified` | Kiểm tra đã có `.env`; với bản cài mới, chạy `php artisan key:generate`. |
| Migration báo cần MySQL/MariaDB | Đặt `DB_CONNECTION=mysql` trong `.env`, tạo database MySQL riêng và chạy `php artisan config:clear`. |
| Thiếu bảng `sessions` / `cache` / `jobs` | Đặt `SESSION_DRIVER=file`, `CACHE_STORE=file`, `QUEUE_CONNECTION=sync` như `.env.example`, rồi chạy `php artisan config:clear`. |
| MySQL báo `Connection refused` | Kiểm tra dịch vụ MySQL trong XAMPP đã bật và `DB_HOST`, `DB_PORT` đúng. |
| MySQL báo `Access denied` hoặc `Unknown database` | Kiểm tra tài khoản/mật khẩu và tạo đúng tên `DB_DATABASE` trong MySQL. |
| Muốn tắt OTP ở local nhưng trang `/dang-nhap` vẫn hiện form OTP | Thêm tường minh dòng `OTP_URL=` (để trống) vào `.env` rồi chạy `php artisan config:clear`. |
| Không tìm thấy Vite manifest, thiếu CSS hoặc vẫn thấy giao diện cũ | Kiểm tra `public/hot` không còn tồn tại, chạy `npm.cmd run build` (hoặc `run.bat`) rồi nhấn `Ctrl+Shift+R` trên trình duyệt. |
| npm 12 báo `EALLOWREMOTE` khi cài `xlsx` | Chạy `npm.cmd ci --allow-remote=root`. |
| PowerShell chặn `npm.ps1` | Dùng `npm.cmd` và `npx.cmd` thay cho `npm` / `npx`. |
| Vite báo phiên bản Node.js không phù hợp | Cài Node.js LTS (`20.19+`, `22.12+` hoặc `24 LTS`), mở terminal mới và kiểm tra `node -v`. |

## Cấu trúc thư mục và tệp chính

| Đường dẫn | Vai trò |
| --- | --- |
| `run.bat` | Script Windows tự động build giao diện React, mở trình duyệt và khởi chạy server Laravel trên 1 cửa sổ. |
| `mau-nhap-hang.xlsx` | File Excel mẫu dùng để kiểm thử nhập kho theo `ma_quy_cach` và `so_luong_nhap`. |
| `routes/web.php`, `routes/catalog.php` | Định tuyến API (`/api/...`), xác thực quản trị/khách hàng và route cuối trả giao diện SPA React. |
| `app/Http/Controllers`, `app/Http/Requests`, `app/Http/Middleware` | Controller xử lý API, kiểm tra dữ liệu đầu vào và middleware bảo vệ phiên quản trị/khách hàng. |
| `app/Services`, `app/Enums`, `app/Models` | Nghiệp vụ danh mục, khuyến mãi theo SKU, đặt hàng COD, trừ/hoàn tồn kho, thống kê, phiên đăng nhập và OTP (`CompanyOtp`). |
| `config/store.php`, `config/services.php` | Thông tin liên hệ cửa hàng, phí/ngưỡng giao hàng miễn phí và cấu hình kết nối dịch vụ OTP. |
| `resources/views/app.blade.php` | View gốc nạp bundle Vite và thẻ meta `csrf-token` cho React. |
| `resources/ts/pages`, `resources/ts/components`, `resources/css` | Trang khách, quản trị, thành phần và CSS |
| `resources/ts/context/StoreContext.tsx`, `resources/ts/services/api.ts` | Quản lý trạng thái cửa hàng, giỏ hàng theo SKU, đồng bộ phiên/CSRF và gọi API. |
| `database/migrations`, `database/seeders`, `database/data` | Định nghĩa 14 bảng nghiệp vụ, chuyển đổi khuyến mãi theo SKU và dữ liệu mẫu cửa hàng. |
| `docs/API_DON_HANG.md`, `database/README.md`, `database/SEED_DAY_DU.md` | Tài liệu chi tiết API đơn hàng COD, cấu trúc CSDL và nguồn dữ liệu mẫu. |
| `tests/Feature` | Bộ kiểm thử PHPUnit cho schema, seeder, API cửa hàng, đơn hàng COD, danh mục quản trị và OTP. |

## Tài liệu tham khảo

- [Laravel 12 — Installation](https://laravel.com/docs/12.x/installation)
- [Laravel 12 — Database](https://laravel.com/docs/12.x/database)
- [Laravel 12 — Vite](https://laravel.com/docs/12.x/vite)
- [Composer — Installation on Windows](https://getcomposer.org/doc/00-intro.md#installation-windows)
