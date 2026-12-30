# Nạp danh mục và dữ liệu thử DT WEB

Chỉ sử dụng với `APP_ENV=local` hoặc `testing` và MySQL/MariaDB. Hai seeder này dùng nguyên 14 bảng nghiệp vụ. Đặt `DB_DATABASE` đúng trong `.env`, sau đó chạy `php artisan config:clear`. Nếu CSDL đã có dữ liệu, sao lưu trước khi bổ sung. Với CSDL trống, chạy `php artisan migrate` trước.

## Chọn một trong hai cách

| Mục đích | Lệnh |
| --- | --- |
| Chỉ nhập danh mục, thông tin nhãn, SKU và ảnh | `php artisan db:seed --class=DanhMucDayDuSeeder` |
| Nhập danh mục và toàn bộ tình huống thử | `php artisan db:seed --class=CuaHangDemoSeeder` |

Lệnh thứ hai tự gọi lệnh thứ nhất. Chạy lại không đặt lại đơn, giá, tồn, mật khẩu hoặc nhân đôi ảnh. Seeder có thể bổ sung lại ảnh nguồn đã xóa. Bộ nhỏ `php artisan migrate --seed` vẫn có 9 sản phẩm như trước. Không dùng `migrate:fresh` trên CSDL có dữ liệu cần giữ.

## Nguồn và cách chọn

- Bản đối chiếu ngày 16/12/2026 từ [Google Sheet sản phẩm](https://docs.google.com/spreadsheets/d/1GcX-i-rPZhJd936nCnUFedHbvRoF0vH6MbNQdk4zfzQ/edit?gid=0). Dùng tên, thương hiệu, quy cách, SKU, giá bán lẻ cột G (PDF tháng 10/2026), ảnh khớp SKU và nhãn có thể áp dụng. Không lấy giá thùng, không tự đặt giá. File `data/san_pham_day_du.json` là bản tĩnh, chạy không cần Drive.
- 35/58 dòng đủ tên, quy cách, giá và ảnh riêng. 22 dòng không có ảnh riêng (STT 15, 31–32, 39–57). STT 58 Khasea có 6 ảnh nhưng chưa có giá và quy cách. Không thay bằng ảnh hoặc giá của sản phẩm khác.
- 149 ảnh sản phẩm được chuyển sang định dạng `.webp` giữ nguyên tên ảnh gốc từ thư mục `Thông tin sản phẩm_` và đặt theo đường dẫn `public/images/products/<mã>/<tên-ảnh-gốc>.webp` (không xóa các ảnh hiện có trong dự án).
- Giữ hai danh mục Yến sào và Rong nho. Chè Yến thuộc Yến sào và có thêm danh mục Rong nho. Bản trống có 14 sản phẩm. Khi nâng cấp bộ nhỏ, giữ hai mã sản phẩm Okinawa đã tách theo túi zip và hộp, thêm hộp 100 g vào nhóm hộp, rút gọn tên hộp cũ nếu còn nguyên tên mẫu. Kết quả có 15 sản phẩm, vẫn 35 SKU.
- Dùng quy cách theo PDF cho CYH4, HCYTT. Giữ SKU riêng dù mã vạch có điểm cần xác nhận. Không điền thành phần Canxi KhaNest khi nhãn hũ và lốc lệch đơn vị. Thông tin nhãn hộp Okinawa 240 g chỉ áp dụng cho hộp đó. Các trường chưa xác nhận có thể để trống. Tồn kho giả lập, SKU và giá gốc đều có nguồn.

## Dữ liệu thử bổ sung

- Ba banner, ba khuyến mãi theo sản phẩm (hết hạn, đang chạy, sắp tới tính từ ngày nạp lần đầu). Yến tứ vị giảm thử 10%, không đổi giá gốc. Mốc ngày không trượt sau mỗi lần chạy.
- Có SKU hết hàng `TM4V`, tồn thấp `HCYTT` và sản phẩm ẩn `DT-YT800` ở lần tạo bộ đơn đầu tiên. Trang khách không hiển thị sản phẩm ẩn.
- 10 khách giả lập, 10 bình luận gắn nhãn [Demo], đủ 1–5 sao. Không tạo OTP, không gửi tin nhắn. Đơn mẫu gồm 14 đơn gắn tài khoản và 7 đơn vãng lai.
- 21 đơn từ `DTDEMO001` đến `DTDEMO021`, mỗi đơn hai dòng, 3 đơn cho mỗi trạng thái. Dùng `DTDEMO003` và `0000000003` để thử tra cứu. Có cả phí 30.000 đồng và miễn phí từ 500.000 đồng. Đơn lịch sử phản ánh tồn hiện tại, seeder không phát lại thao tác trừ/hoàn kho. Giao thất bại chưa hoàn tồn. Đã hoàn hàng có thời điểm nhận hoàn. Các đơn hoàn tất góp vào doanh thu demo.
- Tài khoản quản trị local `admin` / `admin123` và `demo_nhanvien` / `DemoLocal!2026`. Cả hai là quản trị viên. Nếu đã có tài khoản trùng tên, giữ nguyên mật khẩu cũ. Không dùng tài khoản thử trên host.

## Kiểm tra

Chạy theo mục kiểm thử MySQL trong [README database](README.md), dùng riêng một CSDL tên bắt đầu bằng `dt_web_test_` vì test tạo lại bảng. Bật `DT_WEB_RUN_MYSQL_TESTS=1` rồi chạy `php artisan test --filter=CompleteSeederTest`. Kiểm tra danh mục trống và đường nâng cấp từ bộ nhỏ, tính lặp lại, phân bố trạng thái và giữ dữ liệu đã sửa.

```sql
SELECT trang_thai, COUNT(*) AS so_don
FROM don_hang WHERE ma_tra_cuu LIKE 'DTDEMO%' GROUP BY trang_thai;
SELECT COUNT(*) AS so_sku, SUM(so_luong_ton = 0) AS het_hang FROM quy_cach;
```
