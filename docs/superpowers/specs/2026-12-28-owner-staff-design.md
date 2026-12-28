# Chủ bãi và nhân viên

Trạng thái: đã duyệt ngày 2026-12-28.

## Mục đích
Nền tảng cho ba nhóm: khách tìm bãi (đã có), chủ bãi quản lý bãi và doanh thu, nhân viên ghi xe vào/ra và vận hành.

## Vai trò
| Vai trò | Phạm vi | Làm được |
|---|---|---|
| ADMIN | mọi bãi | tất cả; tạo/xoá bãi; tạo chủ bãi |
| MANAGER (chủ bãi) | bãi được giao | camera, khu vực, ô, vạch, giá, ảnh; tài khoản nhân viên của mình; xe vào/ra; doanh thu, báo cáo |
| STAFF (nhân viên) | bãi được giao | xem giám sát; ghi xe vào/ra |

Máy chủ chặn theo bãi ở mọi API cần đăng nhập, kể cả WebSocket. Giao diện chỉ ẩn bớt menu.

## Xe vào/ra và doanh thu
- Nhân viên nhập biển số khi xe vào; khi xe ra hệ thống tính tiền: mỗi giờ bắt đầu tính một giờ, tối thiểu 1 giờ,
  theo giá lúc xe vào. Bãi chưa đặt giá thì 0.
- Một biển số chỉ có một lượt đang gửi trong một bãi. Chỉ chủ bãi/Admin huỷ được lượt ghi nhầm.
- Doanh thu = tổng tiền các lượt đã cho ra, theo ngày. Chỉ ghi nhận tiền thu tại bãi.

## Đã cân nhắc
Để AI tự ước tính doanh thu: AI đổi mã xe khi mất dấu và không đọc biển số, số tiền không đối chiếu được. Không chọn.

## Chưa làm
Thanh toán trực tuyến, đọc biển số tự động, vé tháng. Dịch vụ AI chạy trên máy (cổng 8000) không phân quyền theo bãi.
