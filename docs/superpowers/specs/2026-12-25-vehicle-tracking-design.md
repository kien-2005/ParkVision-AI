# ParkVision AI — Theo dõi phương tiện (bản mở rộng)

Trạng thái: đã duyệt ngày 2026-12-25. Hướng làm (nâng cấp bản hiện có) đã chọn ngày 2026-12-25.
Bổ sung cho `2026-12-24-parkvision-design.md`. Chỗ nào khác nhau thì theo tài liệu này.

## Mục đích
Hệ thống tự phân tích video bãi đỗ xe: phát hiện và theo dõi từng xe, biết xe đang chạy, dừng hay đỗ, đếm xe vào ra, biết ô nào trống, và cho xem trên web. Đây là đồ án một người làm, cần demo được và truy cập được trên Internet.

## Người dùng
| Vai trò | Được làm |
|---|---|
| Admin | tài khoản, phân quyền, bãi, khu vực, camera, vẽ ô, vạch đếm, vùng cấm đỗ |
| Staff | xem video và trạng thái, lịch sử, cảnh báo |
| Quản lý bãi (Manager) | số xe, lưu lượng, thời gian đỗ, báo cáo, xuất file |
| Khách (không đăng nhập) | chỉ số chỗ trống và tình trạng của những bãi được Admin bật công khai; không có video |

## Cách làm
- **A. Nâng cấp bản hiện có (chọn):** giữ CNN, backend, web, dữ liệu; thêm phần theo dõi xe. Mất công đổi giao diện sang Tailwind.
- **B. Làm lại từ đầu:** cấu trúc gọn theo đề mới, nhưng bỏ phần đã chạy và đã kiểm thử.
- **C. Chỉ phần bắt buộc:** nhanh hơn, nhưng thiếu trang khách và triển khai.

## Kiến trúc
```
MP4 / RTSP → AI (Python) → Backend (Spring Boot + PostgreSQL) → Web (React)
             YOLO, ByteTrack,   lưu dữ liệu, phân quyền,         WebSocket
             CNN, FastAPI       chuyển tiếp ảnh và số liệu
```
AI luôn **đẩy** dữ liệu lên backend. Nhờ vậy AI chạy trên laptop có GPU vẫn dùng được khi web nằm trên Internet.

## AI service
- Phát hiện: YOLO cỡ nhỏ có sẵn trọng số COCO (Ultralytics), giữ 4 loại: ô tô, xe máy, xe buýt, xe tải. Chưa train lại.
- Theo dõi: ByteTrack, mỗi xe một ID trong một lượt chạy. Xe bị che lâu có thể nhận ID mới.
- Quỹ đạo: chuỗi điểm giữa cạnh đáy khung xe; vẽ đuôi ngắn trên video.
- Trạng thái (ngưỡng chỉnh được): **đang chạy**; **dừng** khi gần như không dịch chuyển từ 3 giây; **đỗ** khi dừng từ 60 giây, hoặc từ 10 giây trong một ô đỗ.
- Đếm: vạch ảo vẽ trên khung hình, có chiều "vào"; mỗi ID chỉ đếm một lần cho mỗi vạch và chiều.
- Vùng cấm đỗ: xe dừng trong vùng quá 60 giây thì sinh cảnh báo.
- Ô đỗ: giữ CNN hiện tại và cách làm mượt. Không dùng YOLO để quyết định ô trống.
- Hiển thị: khung xe, nhãn, ID, đuôi quỹ đạo, ô và vạch đếm vẽ sẵn vào ảnh.
- Gửi lên backend: ảnh khoảng 5 hình/giây, số liệu mỗi giây, sự kiện qua vạch ngay khi xảy ra.
- FastAPI: `/health`, `/status`, `/stream` (xem tại máy AI để kiểm tra).
- Nguồn: file MP4 (lặp lại) hoặc địa chỉ RTSP lấy từ cấu hình camera. RTSP chỉ coi là xong khi đã thử với một nguồn thật.
- Một tiến trình cho một camera.

## Backend
- Bảng mới: vạch đếm, vùng cấm đỗ, xe đã theo dõi (camera, lượt chạy, ID, loại, lúc thấy đầu và cuối, trạng thái, thời gian dừng, quỹ đạo rút gọn), sự kiện qua vạch (chiều, loại xe, thời điểm). Cảnh báo có thêm loại. Bãi có cờ công khai.
- ID xe bắt đầu lại mỗi lượt chạy AI, nên khoá là (camera, lượt chạy, ID).
- WebSocket cho ảnh video, trạng thái ô và số đếm. Xác thực bằng token gửi trong tin nhắn đầu tiên, không đặt token trên đường dẫn.
- Ảnh video chỉ giữ tấm mới nhất trong bộ nhớ, không lưu.
- API công khai chỉ đọc, chỉ trả số liệu tổng của bãi công khai.

## Web
- Giám sát: video phân tích trực tiếp, số xe đang thấy theo loại và trạng thái, sơ đồ ô.
- Dashboard (Recharts): lưu lượng vào ra theo giờ, loại xe, tỷ lệ sử dụng ô.
- Lịch sử: tra cứu xe theo thời gian, loại, camera; xem quỹ đạo của một xe trên khung hình.
- Báo cáo: thêm lượt vào ra và thời gian đỗ trung bình; xuất CSV.
- Vẽ: ô đỗ, vạch đếm, vùng cấm đỗ trên cùng màn hình.
- Trang công khai cho khách.
- Toàn bộ giao diện chuyển sang Tailwind CSS.

## Đo độ chính xác
So với 756 vệt xe người đã kiểm tra trên `suceava_seq01.mp4`: tỷ lệ phát hiện đúng và sót, số lần đổi ID, phân biệt xe chạy và xe đỗ. Số đếm qua vạch được đối chiếu bằng cách đếm tay một đoạn. Ghi kết quả thật vào `docs/accuracy.md`, không hứa trước mức đạt.

## Bốn chặng
| Chặng | Xong khi |
|---|---|
| 1. AI theo dõi | chạy video ra được video có ID, quỹ đạo, trạng thái, số đếm; có bảng độ chính xác |
| 2. Backend | dữ liệu xe và sự kiện vào database; web nhận được qua WebSocket |
| 3. Web | xem video trực tiếp, dashboard, lịch sử, trang khách dùng được trên trình duyệt |
| 4. Triển khai | `docker compose up` chạy database, backend, web; truy cập được qua Internet bằng HTTPS |

Mỗi chặng có kế hoạch riêng và kiểm thử trước khi sang chặng sau.

## Chưa làm
Ước tính tốc độ thật, nhận diện hành vi bất thường, thanh toán, đặt chỗ, biển số. Nhiều camera cùng lúc và cảnh báo nâng cao là phần mở rộng.

## Ràng buộc và rủi ro
- GPU RTX 3050 4GB, Python 3.15. `ultralytics`, `lap`, `fastapi`, `uvicorn` có bản cài (đã thử giả lập). `torch` và `torchvision` phải cùng bản CUDA.
- Xe ở xa trong khung hình rất nhỏ, dễ bị sót.
- Đoạn video mẫu không thấy xe nào vào hay ra bãi Penny (kiểm tra sơ bộ bằng một hình chữ nhật quanh bãi), nên demo đếm đặt vạch trên đường.
- Video mẫu chạy lặp làm số thống kê cộng dồn theo mỗi vòng.
- Ultralytics dùng giấy phép AGPL-3.0: cung cấp dịch vụ công khai thì thường phải công khai mã nguồn.
- Chặng 4 cần máy chủ; chọn nhà cung cấp và tạo tài khoản là việc của chủ đồ án.

## Người làm tự quyết
Bản YOLO cụ thể, kích thước ảnh đầu vào, ngưỡng theo dõi, định dạng API và tin nhắn, bố cục giao diện.
