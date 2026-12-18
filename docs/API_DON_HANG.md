# API đơn hàng COD

Các route nằm trong `routes/web.php`. Dùng cùng phiên với `GET /api/store`, gửi cookie phiên và `Accept: application/json`. Với POST và PATCH, gửi JSON cùng header `X-CSRF-TOKEN` lấy từ `csrfToken`. Cập nhật token sau khi đăng nhập hoặc đăng xuất. Quản trị dùng action `admin_login` hiện có.

| Phương thức và đường dẫn | Đầu vào và kết quả |
| --- | --- |
| POST /api/don-hang | Dữ liệu bên dưới. Trả `order` gồm `ma_tra_cuu`, `chi_tiet`, `tien_hang`, `phi_giao_hang`, `tong_tien` và `trang_thai_tiep_theo`. |
| POST /api/don-hang/tra-cuu | Gửi `code` và `phone`. Cần khớp cả hai để nhận đơn. |
| GET /api/admin/don-hang | `tu_khoa` theo mã tra cứu, người nhận hoặc số điện thoại. Lọc `trang_thai`, `tu_ngay`, `den_ngay`, `page`, `per_page` từ 1 đến 100. Đọc `orders.data` và `orders.total`. |
| GET /api/admin/don-hang/{id} | Chi tiết theo `ma_don_hang`. |
| PATCH /api/admin/don-hang/{id}/trang-thai | Gửi `status` và các trường bắt buộc theo bảng bên dưới. |
| GET /api/admin/thong-ke | `tu_ngay`, `den_ngay` dạng YYYY-MM-DD, gồm hai đầu mút. Số đơn theo ngày đặt. Tiền hàng, phí giao, tổng COD theo ngày thu và 10 sản phẩm bán chạy chỉ tính đơn hoàn tất đã thu tiền. |

## Đặt hàng

```json
{
  "ten_nguoi_nhan": "Khách thử nghiệm",
  "so_dien_thoai_nhan": "0900000000",
  "dia_chi_giao": "Địa chỉ thử nghiệm, Nha Trang",
  "cart": [{"ma_quy_cach": 1, "so_luong": 1}]
}
```

Laravel kiểm tra hiển thị và tồn kho, áp dụng khuyến mãi cao nhất đang hiệu lực, lưu tên và giá tại thời điểm đặt. Phí giao theo `config/store.php`. Tạo UUID mới cho mỗi lần đặt và gửi ở header tùy chọn `Idempotency-Key`. Khi mất phản hồi, gửi lại cùng khóa và nội dung trong cùng phiên. Khóa được giữ trong cache 15 phút. Nếu hết phiên, hết thời hạn hoặc mất cache, hãy tra cứu trước khi đặt lại.

## Trạng thái và tồn kho

| Từ | Sang | Quy tắc |
| --- | --- | --- |
| cho_xac_nhan | da_xac_nhan hoặc da_huy | Chỉ trừ tồn khi xác nhận đủ tất cả quy cách. Hủy trước xác nhận giữ nguyên kho. |
| da_xac_nhan | dang_giao hoặc da_huy | Hủy sau xác nhận hoàn kho một lần. |
| dang_giao | hoan_tat hoặc giao_that_bai | Hoàn tất ghi thời điểm thu COD. Thất bại cần `reason` và chưa hoàn kho. |
| giao_that_bai | dang_giao hoặc da_hoan_hang | Giao lại không trừ lần nữa. Chỉ hoàn khi gửi `da_nhan_du_hang_con_ban_duoc: true` sau khi kiểm hàng. |

Ba trạng thái còn lại là kết thúc. Nếu hàng thiếu hoặc hỏng, giữ đơn giao thất bại để xử lý riêng. Chưa hỗ trợ hoàn một phần.

API cũ `POST /api/store/action` vẫn nhận `checkout`, `lookup` và `order_status` qua `payload`. Với `order_status`, thêm `id` vào payload cùng các trường của PATCH, kể cả xác nhận đủ hàng khi hoàn.

HTTP 401 khi phiên quản trị không hợp lệ, 404 khi không tìm thấy hoặc tra cứu sai, 409 khi khóa đang xử lý hoặc dùng lại với dữ liệu khác, 419 khi hết phiên CSRF, 422 khi dữ liệu hoặc trạng thái không hợp lệ.

## Kiểm thử

Chạy `php artisan test` trên MySQL/MariaDB riêng với `DT_WEB_RUN_MYSQL_TESTS=1`, `DB_CONNECTION=mysql` và `DB_DATABASE=dt_web_test_orders`. Hãy tạo database thử trống trước. Bộ test dùng `migrate:fresh` và sẽ xóa bảng trong database thử. Không dùng dữ liệu thật.
