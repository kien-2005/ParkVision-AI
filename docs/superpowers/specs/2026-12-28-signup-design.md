# Đăng ký theo vai trò

Mục tiêu: khách tự tạo tài khoản ngay trên trang khách, chọn Tài xế hoặc Chủ bãi.

## Cách đã xem
- **A (đã chọn):** tài xế dùng ngay và lưu được bãi yêu thích; chủ bãi chờ admin duyệt và gán bãi.
- B: như A nhưng tài xế chưa có tính năng riêng. Bỏ vì đăng ký xong không thêm được gì.
- Cho chủ bãi dùng ngay: bỏ vì ai cũng đăng được bãi giả.

## Quyết định
- Email là tên đăng nhập (lưu chữ thường). Mật khẩu 8–72 byte. Không xác minh email, không quên mật khẩu.
- `POST /api/auth/register` chỉ nhận vai trò DRIVER hoặc MANAGER; nginx giới hạn tần suất như đăng nhập.
- Chủ bãi có `approved = false` cho tới khi admin bấm Duyệt; chưa duyệt thì không đăng nhập được. Từ chối = xoá.
- DRIVER chỉ được gọi API công khai và `/api/favorites`; mọi API quản trị đòi ADMIN, MANAGER hoặc STAFF.
- Chỉ lưu được bãi đang công khai.
