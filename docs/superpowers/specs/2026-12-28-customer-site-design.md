# Website cho khách

Trạng thái: đã duyệt ngày 2026-12-28.

## Mục đích
Người dân mở trên điện thoại, không đăng nhập, xem bãi nào còn bao nhiêu chỗ rồi đến gửi xe.

## Chức năng (đặc tả của chủ đồ án)
CUS01 trang chủ tìm bãi; CUS02 tìm theo địa điểm; CUS03 bản đồ; CUS04 chi tiết bãi (tên, địa chỉ, ảnh, tổng/trống/có xe,
giá, giờ hoạt động, lúc cập nhật, chỉ đường); CUS05 sơ đồ ô, bấm xem mã và trạng thái; CUS06 giá; CUS07 chỉ đường;
CUS08 số chỗ tự cập nhật. Màu: xanh lá trống, đỏ có xe, xám chưa xác định, vàng đặt trước (chỉ ở chú thích).

## Cách làm
- Cùng dự án web, địa chỉ `/khach` và `/khach/{id}`; `/public` chuyển sang đây. Trang quản trị giữ nguyên. Giao diện sáng.
- Bản đồ Leaflet + OpenStreetMap (không cần khoá). Chỉ đường mở Google Maps.
- Tìm theo tên và địa chỉ (không phân biệt dấu); "Vị trí của tôi" để tính khoảng cách; lọc khoảng cách, giá, số chỗ trống.
- Chỉ bãi bật "Công khai" mới hiện. Không có video; ảnh bãi là ảnh tĩnh Admin chọn.
- Backend: bảng `lot_info` (toạ độ, giá lei/giờ, giờ mở cửa), `lot_images`; API công khai chỉ đọc.
- Dữ liệu mẫu: vị trí gần đúng tại Suceava, Baia Mare, Deva, Bacau; giá và giờ là số mẫu, Admin sửa được.

## Đã cân nhắc
Google Maps (cần tài khoản thanh toán); dự án web riêng (thêm việc triển khai, không lợi gì). Cả hai không chọn.

## Chưa làm
Đặt chỗ, thanh toán, tìm theo địa danh bất kỳ (cần dịch vụ tra địa chỉ).
