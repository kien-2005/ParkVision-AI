# Minh chứng: sơ đồ hệ thống, ERD, video và nhãn chỗ đỗ

## 1. Sơ đồ React, Spring Boot, FastAPI

```mermaid
flowchart TD
    React["React (trình duyệt)"] -->|HTTP, WebSocket| Nginx["Nginx :8088 trên máy, :80 công khai"]
    Nginx -->|"/api, /api/ws"| Spring["Spring Boot :8080"]
    Nginx -->|"/ai (chỉ trên máy)"| Fast["FastAPI :8000 (service.py: YOLO, ByteTrack)"]
    Spring -->|JDBC| DB[(PostgreSQL)]
    Fast -->|"xe, ô đỗ, hình (X-Ingest-Key)"| Spring
    Workers["live_lots.py, main.py (không phải FastAPI)"] -->|"số chỗ, hình (X-Ingest-Key)"| Spring
```

## 2. ERD

Chỉ ghi khoá và cột chính. Định nghĩa đầy đủ: `backend/src/main/resources/db/migration/`.

### Tài khoản và bãi xe

```mermaid
erDiagram
    users ||--o{ user_lots : "được giao"
    lots ||--o{ user_lots : "có người quản"
    users ||--o{ favorites : "lưu"
    lots ||--o{ favorites : "được lưu"
    users ||--o| owner_applications : "chờ duyệt"
    lots ||--o| lot_info : "thông tin"
    lots ||--o| lot_images : "ảnh"
    lots ||--o{ parking_sessions : "xe vào ra"
    users { bigint id PK
        varchar username UK
        varchar password_hash
        varchar role
        boolean approved }
    user_lots { bigint user_id FK
        bigint lot_id FK }
    favorites { bigint user_id FK
        bigint lot_id FK }
    owner_applications { bigint user_id FK
        varchar name
        varchar address
        int car_slots
        int moto_slots }
    lots { bigint id PK
        varchar name
        varchar address
        boolean public_visible }
    lot_info { bigint lot_id FK
        float latitude
        float longitude
        float price_per_hour
        int car_slots
        int moto_slots }
    lot_images { bigint lot_id FK
        bytea image }
    parking_sessions { bigint id PK
        bigint lot_id FK
        varchar plate
        timestamptz entered_at
        timestamptz exited_at
        float fee }
```

### Camera và giám sát

```mermaid
erDiagram
    lots ||--o{ areas : "có"
    lots ||--o{ cameras : "có"
    areas ||--o{ slots : "gồm"
    cameras ||--o{ slots : "nhìn thấy"
    slots ||--o{ slot_events : "lịch sử"
    cameras ||--o| camera_snapshots : "ảnh nền"
    cameras ||--o{ alerts : "cảnh báo"
    cameras ||--o{ tracked_vehicles : "theo dõi"
    cameras ||--o{ crossing_events : "qua vạch"
    cameras ||--o{ count_lines : "vạch đếm"
    cameras ||--o{ no_parking_zones : "vùng cấm"
    areas { bigint id PK
        bigint lot_id FK }
    cameras { bigint id PK
        bigint lot_id FK
        varchar source_url
        timestamptz last_seen_at }
    slots { bigint id PK
        bigint area_id FK
        bigint camera_id FK
        varchar code
        jsonb polygon
        varchar status }
    slot_events { bigint id PK
        bigint slot_id FK
        varchar status
        timestamptz at }
    alerts { bigint id PK
        bigint camera_id FK
        varchar type
        timestamptz opened_at
        timestamptz closed_at }
    tracked_vehicles { bigint id PK
        bigint camera_id FK
        int track_id
        varchar kind
        varchar state }
    crossing_events { bigint id PK
        bigint camera_id FK
        varchar line_code
        varchar direction
        timestamptz at }
    camera_snapshots { bigint camera_id FK
        bytea image }
    count_lines { bigint camera_id FK
        varchar code }
    no_parking_zones { bigint camera_id FK
        varchar code }
```

## 3. Video và quyền sử dụng

**Tình trạng: đang xin phép tác giả và chờ trả lời.**

Các video đang dùng lấy từ bộ [OpenPK](https://github.com/ciprianiacobescu/OpenPK). Trang đó ghi: "License to be finalized; until then all rights reserved. Contact the author for research use."

Yêu cầu xin phép đã gửi ngày 31/12/2026: [OpenPK issue #1](https://github.com/ciprianiacobescu/OpenPK/issues/1). Đến lúc viết, tác giả chưa trả lời.

## 4. Nhãn chỗ đỗ

4 video, 10 mốc thời gian mỗi video, tổng **640 nhãn**. `1` là có xe, `0` là trống:

```json
[{"time_s": 39, "slots": {"S01": 1, "S02": 0}}]
```

| Video (OpenPK) | Số ô | Mốc thời gian (giây) | Số nhãn | Nhãn trống | File nhãn | File vẽ ô |
|---|---|---|---|---|---|---|
| `suceava_seq01` (`videos/parking.mp4`) | 18 | 10, 40, ..., 280 | 180 | 50 | [eval_labels.json](../ai-service/configs/eval_labels.json) | [parking_slots.json](../ai-service/configs/parking_slots.json) |
| `baia_mare_seq01` | 11 | 39, 117, ..., 741 | 110 | 30 | [baia_mare.json](../ai-service/configs/eval/baia_mare.json) | [baia_mare.json](../ai-service/configs/lots/baia_mare.json) |
| `deva_seq01` | 20 | 89, 269, ..., 1709 | 200 | 0 | [deva.json](../ai-service/configs/eval/deva.json) | [deva.json](../ai-service/configs/lots/deva.json) |
| `bacau_seq01` | 15 | 90, 270, ..., 1710 | 150 | 3 | [bacau.json](../ai-service/configs/eval/bacau.json) | [bacau.json](../ai-service/configs/lots/bacau.json) |

Nhãn do trợ lý AI (Claude) gán bằng cách xem từng khung hình, không lấy từ kết quả của model đang được đo.

## 5. Kết quả đo

| Video | Cách đếm đang dùng | Đúng | Độ chính xác | Bỏ sót xe | Báo nhầm có xe |
|---|---|---|---|---|---|
| suceava | CNN đã tinh chỉnh | 159/180 | 0.8833 | | |
| baia_mare | YOLO | 100/110 | 0.9091 | 1 | 9 |
| deva | YOLO | 193/200 | 0.9650 | 7 | 0 |
| bacau | YOLO | 105/150 | 0.7000 | 45 | 0 |

- Video suceava đo ngày 2026-12-25, chi tiết trong [accuracy.md](accuracy.md). Ba video còn lại: `python evaluate_lots.py` (trong `ai-service/`), đo từng khung, không làm mượt.
- Deva và bacau gần như không có ô trống, nên chưa kiểm tra được việc model có báo nhầm trên ô trống hay không.
- Bacau thấp vì xe ở xa, nhỏ và che nhau.
