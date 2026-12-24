# ParkVision AI

Quản lý bãi đỗ xe: AI nhận diện ô trống / có xe từ video, backend lưu và thống kê. Phần web chưa làm.

## Chuẩn bị
- Java 21 trở lên, Docker Desktop, Python 3.15, GPU NVIDIA (không bắt buộc).
- Sao chép `.env.example` thành `.env` và điền 4 giá trị. `JWT_SECRET` cần ít nhất 32 ký tự.
- Video và model không nằm trong git: đặt video ở `videos/parking.mp4`, model ở `ai-service/models/parking_cnn.pth` (cách train: `docs/accuracy.md`).

## Backend (cổng 8080)
```powershell
docker compose up -d
```
```powershell
cd backend; .\mvnw spring-boot:run
```
Đăng nhập: `admin` / `ADMIN_PASSWORD` trong `.env`. Mật khẩu này chỉ dùng khi tạo admin lần đầu.

Test: `.\mvnw test` (cần database đang chạy).

## AI service
```powershell
cd ai-service; py -m venv .venv; .\.venv\Scripts\pip install markupsafe
```
```powershell
.\.venv\Scripts\pip install torch --index-url https://download.pytorch.org/whl/cu126
```
```powershell
.\.venv\Scripts\pip install -r requirements.txt
```
Chạy trên video: `.\.venv\Scripts\python main.py` (kết quả trong `outputs/`).

Gửi trạng thái lên backend: tạo bãi, khu vực, camera, rồi nạp ô bằng `PUT /api/cameras/{id}/slots` (cùng định dạng `configs/parking_slots.json`, thêm `areaId`). Đặt biến môi trường `INGEST_KEY` giống trong `.env`, rồi:
```powershell
.\.venv\Scripts\python main.py --server http://localhost:8080 --camera 1
```

## API
| Đường dẫn | Việc |
|---|---|
| `POST /api/auth/login` | lấy token (`Authorization: Bearer ...`, hạn 8 giờ) |
| `/api/users` | tài khoản (ADMIN) |
| `/api/lots`, `/api/lots/{id}/areas`, `/api/areas/{id}`, `/api/cameras`, `/api/cameras/{id}/slots` | cấu hình (ADMIN ghi, ai cũng đọc) |
| `GET /api/status?lotId=` | trạng thái và thống kê |
| `GET /api/history?slotId=&from=&to=&page=` | lịch sử |
| `GET /api/alerts?open=true` | cảnh báo |
| `GET /api/reports/occupancy?lotId=&from=&to=&format=csv` | báo cáo theo giờ (ADMIN, MANAGER) |
