# Chặng 2: backend theo dõi phương tiện

Spec: `../specs/2026-12-25-vehicle-tracking-design.md`. Làm trực tiếp trong phiên, test trước.

## Dữ liệu (V4)
`count_lines`, `no_parking_zones`, `tracked_vehicles` (khoá camera + lượt chạy + ID), `crossing_events` (không trùng),
`alerts.type` (`CAMERA_LOST` | `NO_PARKING`), `lots.public_visible`. Toạ độ là phần trăm khung hình.

## API
| API | Ai |
|---|---|
| `GET/PUT /api/cameras/{id}/scene` `{lines:[{id,a,b}],zones:[{id,polygon}]}` | xem: đăng nhập, sửa: Admin |
| `GET /api/ingest/cameras/{id}/scene` | AI (khoá) |
| `POST /api/ingest/cameras/{id}/tracking` `{runId,vehicles:[{id,kind,state,stillS,point}],events:[...]}` | AI |
| `PUT /api/ingest/cameras/{id}/frame` (JPEG ≤ 2 MB, chỉ giữ trong bộ nhớ) | AI |
| `GET /api/vehicles?cameraId&kind&from&to`, `GET /api/vehicles/{id}` | đăng nhập |
| `GET /api/traffic?from&to[&lotId]` → `{hours:[{hour,in,out}],kinds:[{kind,count}]}` | đăng nhập |
| `GET /api/public/lots` (chỉ bãi bật công khai, chỉ số tổng) | ai cũng được |
| `WS /api/ws`: tin đầu `{token,cameraId}`; nhận `ready`, `tracking`, `slots` (chữ) và ảnh (nhị phân) | đăng nhập |

## AI
`service.py --server URL --push <camera trong cameras.json>=<mã camera backend>`: ảnh ~5 hình/giây, số liệu mỗi giây,
sự kiện qua vạch gửi ngay; vạch và vùng lấy từ backend nếu đã vẽ.

## Xong khi
Test backend và AI đạt; chạy thật thấy dữ liệu trong database và nhận được qua WebSocket. Không sửa giao diện web (chặng 3).
