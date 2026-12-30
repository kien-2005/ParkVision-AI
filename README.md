# ParkVision AI

Quản lý bãi đỗ xe: AI nhận diện ô trống / có xe từ video, backend lưu và thống kê, web hiển thị.

![Sơ đồ ô](docs/images/slot-map.jpg)

## Chạy nhanh (chỉ cần Docker)

```
git clone https://github.com/kien-2005/ParkVision-AI.git
cd ParkVision-AI
```

Sao chép `.env.example` thành `.env` và điền 4 giá trị đầu (tự đặt, `JWT_SECRET` ít nhất 32 ký tự; `DOMAIN` để trống):

```
DB_PASSWORD=...
JWT_SECRET=...
ADMIN_PASSWORD=...
INGEST_KEY=...
```

```
docker compose up -d --build
```

- Quản trị: http://localhost:8088, đăng nhập `admin` với `ADMIN_PASSWORD`.
- Khách: http://localhost:8088/khach.

Database mới chưa có bãi nào: vào Cài đặt để thêm bãi, camera, ô đỗ và đánh dấu "Công khai cho khách".
Phần AI (nhận diện từ video) chạy riêng ngoài Docker, cần video và model không có trong git: xem mục "AI service".

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `backend/` | Spring Boot, PostgreSQL: API, phân quyền, WebSocket |
| `frontend/` | React, TypeScript: web quản trị và web khách |
| `ai-service/` | Python: CNN ô đỗ, YOLO và ByteTrack theo dõi xe |
| `docs/` | Thiết kế, triển khai, độ chính xác |

# Chạy khi phát triển

## Chuẩn bị
- Node 24, Java 21 trở lên, Docker Desktop, Python 3.15, GPU NVIDIA (không bắt buộc).
- Sao chép `.env.example` thành `.env` và điền 4 giá trị. `JWT_SECRET` cần ít nhất 32 ký tự.
- Video và model không nằm trong git: đặt video ở `videos/parking.mp4`, model ở `ai-service/models/parking_cnn.pth` (cách train: `docs/accuracy.md`).

## Backend (cổng 8080)
```powershell
docker compose up -d db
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

Gửi trạng thái lên backend: tạo bãi, khu vực, camera trên web rồi vẽ ô cho camera. Khi có `--server`, AI service lấy ô từ backend lúc khởi động (thêm `--slots <tệp>` để dùng tệp), nên **sau khi sửa ô phải khởi động lại AI service**. Đặt biến môi trường `INGEST_KEY` giống trong `.env`, rồi:
```powershell
.\.venv\Scripts\python main.py --server http://127.0.0.1:8080 --camera 1
```

### Thêm bãi mẫu và cập nhật nhiều bãi cùng lúc

Đặt `ADMIN_PASSWORD` và `INGEST_KEY` (lấy từ `.env`) vào biến môi trường, rồi trong `ai-service`:

```
./.venv/Scripts/python seed_lots.py     # tạo bãi Mỹ Đình, Hoàn Kiếm, Long Biên (chạy một lần)
./.venv/Scripts/python live_lots.py --skip 1 --no-frames 1,2,3,4   # đếm chỗ cho mọi camera có nguồn video
```

`live_lots.py` tự lấy camera từ web: thêm camera ở **Cài đặt** với **Nguồn video** là tệp trong thư mục `videos/` (ví dụ `videos/bai.mp4`) hoặc địa chỉ `rtsp://` / `http://`, rồi vẽ ô. Không cần sửa tệp cấu hình hay khởi động lại. `--skip` là camera do chương trình khác đếm, `--no-frames` là camera đã có `service.py` gửi hình.

Ba bãi này dùng YOLO (ô có khung xe thì tính là có xe) vì CNN chỉ được train trên video `parking.mp4`. Tên bãi và vị trí ở Hà Nội là dữ liệu mẫu; video quay ở Romania.

### Bãi đỗ xe từ OpenStreetMap

```
./ai-service/.venv/Scripts/python ai-service/import_osm.py   # lấy lại dữ liệu Hà Nội
```

Ghi vào `frontend/public/osm-parking.json`; trang khách hiện các bãi này thành chấm nhỏ, không có số chỗ trống. Dữ liệu © người đóng góp OpenStreetMap, giấy phép [ODbL](https://opendatacommons.org/licenses/odbl/).

## Theo dõi phương tiện

Phát hiện và theo dõi xe (YOLO + ByteTrack), trạng thái chạy/dừng/đỗ, đếm xe qua vạch. Chạy trong `ai-service/`. Trọng số YOLO tự tải vào `models/` ở lần chạy đầu. Vạch đếm và vùng cấm đỗ ở `configs/scene.json` (toạ độ % khung hình).

Cài thêm (`torch` và `torchvision` phải cùng bản CUDA):

```powershell
./.venv/Scripts/python -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cu126
```

```powershell
./.venv/Scripts/python -m pip install -r requirements.txt
```

Xuất video có khung xe và ID (`outputs/tracked.mp4`, `outputs/tracks.json`):

```powershell
./.venv/Scripts/python track.py --video ../videos/parking.mp4
```

Xem trực tiếp tại http://127.0.0.1:8000/stream (số liệu ở `/status`):

```powershell
./.venv/Scripts/python service.py
```

Danh sách camera ở `configs/cameras.json` (video, ô đỗ nếu có, vạch đếm). Trang **Video** trên web cho chọn camera; AI chỉ phân tích camera đang chọn, mọi người xem chung một lựa chọn. Các video ngoài `parking.mp4` nằm trong `videos/extension_2026/` và không có trong git.

Độ chính xác: `docs/accuracy.md`. Ultralytics dùng giấy phép AGPL-3.0.

### Gửi dữ liệu theo dõi lên backend

Đặt `INGEST_KEY` rồi trong `ai-service` (mỗi cặp là tên trong `configs/cameras.json` = mã camera trên web):

```
./.venv/Scripts/python service.py --server http://127.0.0.1:8080 --push suceava=1,baia_mare=2,deva=3,bacau=4
```

Backend nhận hình của camera đang được phân tích; chọn camera trên web thì AI cùng máy tự chuyển theo.

## Web (cổng 5173)

React + TypeScript, Tailwind CSS, thành phần kiểu shadcn/ui, Lucide, Recharts, Framer Motion.

Video và số liệu trực tiếp đi qua backend (WebSocket). Cài đặt → "Vẽ ô và vạch" để vẽ ô đỗ, vạch đếm, vùng cấm đỗ.
Website cho khách (không cần đăng nhập, dùng được trên điện thoại): `/khach`. Khách tìm bãi trên bản đồ, xem số chỗ trống,
giá, giờ mở cửa, sơ đồ ô và chỉ đường. Chỉ bãi được đánh dấu "Công khai cho khách" mới hiện. Toạ độ, giá, giờ và ảnh
nhập ở Cài đặt, mục "Vị trí, giá, giờ mở cửa và ảnh cho khách" của từng bãi.
```powershell
cd frontend; npm install
```
```powershell
npm run dev
```
Mở http://localhost:5173 (backend phải đang chạy). Test: `npm test`.

Vẽ ô: Cài đặt → "Vẽ ô và vạch". Chọn ảnh hoặc video trên máy làm ảnh nền (video không tải lên máy chủ), bấm từng góc ô, "Đóng ô", "Lưu". Vẽ lại một ô thì giữ lịch sử; xoá hoặc đổi mã ô thì mất lịch sử ô đó.

## API
| Đường dẫn | Việc |
|---|---|
| `POST /api/auth/login` | lấy token (`Authorization: Bearer ...`, hạn 8 giờ) |
| `POST /api/auth/register` | tự đăng ký: tài xế dùng ngay, chủ bãi chờ admin duyệt ở trang Tài khoản |
| `/api/favorites`, `/api/favorites/{lotId}` | bãi tài xế đã lưu (DRIVER) |
| `/api/users` | tài khoản (ADMIN; chủ bãi quản lý nhân viên của mình) |
| `/api/lots`, `/api/lots/{id}/areas`, `/api/areas/{id}`, `/api/cameras`, `/api/cameras/{id}/slots` | cấu hình (ADMIN và chủ bãi ghi, chỉ trong bãi được giao) |
| `/api/cameras/{id}/snapshot` | ảnh nền JPEG của camera (ADMIN, chủ bãi ghi) |
| `GET /api/ingest/cameras/{id}/slots` | AI service lấy ô (header `X-Ingest-Key`) |
| `GET /api/status?lotId=` | trạng thái và thống kê |
| `GET /api/history?slotId=&from=&to=&page=` | lịch sử |
| `GET /api/alerts?open=true` | cảnh báo |
| `GET /api/reports/occupancy?lotId=&from=&to=&format=csv` | báo cáo theo giờ (ADMIN, MANAGER) |
| `/api/cameras/{id}/scene` | vạch đếm và vùng cấm đỗ (ADMIN, chủ bãi ghi) |
| `POST /api/ingest/cameras/{id}/tracking`, `PUT .../frame`, `GET .../scene` | AI gửi xe, sự kiện, ảnh; lấy vạch (header `X-Ingest-Key`) |
| `GET /api/vehicles?cameraId=&kind=&from=&to=`, `/api/vehicles/{id}` | xe đã theo dõi, kèm quỹ đạo |
| `GET /api/traffic?from=&to=&lotId=` | lượt qua vạch theo giờ và loại xe |
| `GET /api/public/lots` | số chỗ của bãi bật công khai (`publicVisible`), không cần đăng nhập |
| `/api/lots/{id}/parking`, `.../parking/{sid}/exit`, `GET .../revenue` | xe vào/ra, doanh thu |
| `WS /api/ws` | tin đầu `{"token":"...","cameraId":1}`; nhận số liệu và ảnh trực tiếp |

## Vai trò

| Vai trò | Làm được |
|---|---|
| ADMIN | Tất cả; tạo bãi và tài khoản chủ bãi, giao bãi ở Cài đặt, mục "Tài khoản & phân quyền" |
| MANAGER (chủ bãi) | Bãi được giao: camera, ô, giá, ảnh, tài khoản nhân viên, xe vào/ra, doanh thu, báo cáo |
| STAFF (nhân viên) | Bãi được giao: xem giám sát, ghi xe vào/ra |

Tiền gửi xe tính theo từng giờ bắt đầu, tối thiểu 1 giờ, theo giá lúc xe vào. Doanh thu chỉ gồm lượt đã cho xe ra.

## Triển khai

`docker compose up -d --build` rồi mở http://localhost:8088. Đưa lên Internet: xem [docs/deploy.md](docs/deploy.md).
