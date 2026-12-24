# ParkVision AI — Thiết kế

Trạng thái: đã duyệt ngày 2026-12-24.

## Mục đích
Theo dõi tự động từng ô đỗ từ camera, thay cho kiểm tra thủ công. Giả định: đây là đồ án cần demo chạy được.

Người dùng: Admin (tài khoản, quyền, bãi, camera, cấu hình), Staff (trạng thái ô, camera, lịch sử, cảnh báo), Quản lý bãi (thống kê, tỷ lệ lấp đầy, báo cáo).

## Phạm vi
Có: đăng nhập/đăng xuất, phân quyền 3 vai trò; quản lý bãi, khu vực, camera, tài khoản; vẽ vùng ô đỗ trên khung hình; CNN phân loại Empty/Occupied từ video MP4; sơ đồ ô theo màu; dashboard; cập nhật gần thời gian thực; lịch sử; cảnh báo khi camera hoặc AI lỗi; báo cáo và xuất file; PostgreSQL; GitHub; tài liệu; triển khai thử.

Chưa làm: thanh toán, biển số, đặt chỗ. RTSP là định hướng, làm sau cùng.

## Cách làm
Đã chọn: ba chặng nối tiếp, mỗi chặng chạy và kiểm tra được rồi mới sang chặng sau. Lý do: rủi ro lớn nhất là độ chính xác của AI, cần biết sớm.

Đã loại: dựng web với dữ liệu giả trước (thấy giao diện sớm nhưng phát hiện rủi ro AI muộn). Dùng YOLO phát hiện xe thay CNN (không đúng yêu cầu đề bài).

1. **AI service** (Python, PyTorch, OpenCV): vẽ ô trên một khung hình; train CNN nhỏ; đọc video, vài giây phân loại một lần; xuất video tô xanh/đỏ và trạng thái JSON.
2. **Backend** (Spring Boot, PostgreSQL qua Docker): xác thực và vai trò; CRUD bãi, khu vực, camera, ô; nhận trạng thái từ AI, lưu lịch sử; cảnh báo khi AI mất tín hiệu.
3. **Web** (React): sơ đồ ô, dashboard, lịch sử, xuất CSV, màn hình vẽ ô.

## Ràng buộc và dữ liệu
- GPU RTX 3050 4GB. Python trên máy là 3.15; nếu PyTorch chưa hỗ trợ thì dùng 3.12. Chưa có Maven (dùng Maven Wrapper) và chưa có psql (dùng Docker).
- OpenPK chỉ có vùng lớn, không có từng ô: phải tự vẽ ô.
- OpenPK không có nhãn trống/có xe: train bằng CNRPark-EXT hoặc PKLot. Phải xin phép trước khi tải (nêu nguồn và dung lượng).
- Video demo `videos/parking.mp4` (Suceava) là đường phố, ô không rõ vạch, góc nhìn khác dữ liệu train: phải đo độ chính xác trên chính video này bằng một tập khung hình gán nhãn tay, và tinh chỉnh model nếu thấp.

## Người làm tự quyết
Kiến trúc CNN, chu kỳ phân loại, định dạng API, thư viện giao diện.
