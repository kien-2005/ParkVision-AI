# Nhận diện và theo dõi xe (AI-01 đến AI-04)

YOLO (`yolo11n`) nhận diện, ByteTrack gán ID theo dõi. Khung hình vẽ khung xe, ID, trạng thái chạy/dừng, quỹ đạo của xe đang chạy và vạch đếm.

Mã: [tracking.py](../ai-service/src/tracking.py), [overlay.py](../ai-service/src/overlay.py), [pipeline.py](../ai-service/src/pipeline.py).

## Kết quả trên từng video

120 giây đầu mỗi video, đo ngày 01/01/2027, GPU RTX 3050 4 GB.

| Video | Nhãn đối chiếu | Số khung | Khung/giây | Recall | Precision | Đổi ID | Chạy/đứng |
|---|---|---|---|---|---|---|---|
| suceava | người kiểm | 3000 | 31.5 | 0.853 | 0.319 | 5 | 0.966 |
| baia_mare | máy (OpenPK) | 3000 | 31.0 | 0.954 | 0.425 | 10 | 0.856 |
| bacau | máy (OpenPK) | 2760 | 35.2 | 0.762 | 0.560 | 29 | 0.924 |
| deva | máy (OpenPK) | 1818 | 34.3 | 0.901 | 0.541 | 35 | 0.882 |
| vaslui | máy (OpenPK) | 2763 | 36.5 | 0.906 | 0.778 | 28 | 0.808 |
| targu_mures | máy (OpenPK) | 3000 | 40.5 | 0.707 | 0.658 | 1 | 0.960 |

### Đọc bảng

- **Chỉ dòng suceava là độ chính xác thật**: nhãn do người kiểm (OpenPK). Năm video còn lại so với vệt xe do máy của OpenPK sinh ra, nên chỉ là **mức khớp** giữa hai mô hình.
- **Recall:** tỉ lệ xe trong nhãn mà hệ thống tìm được (khung trùng nhau IoU >= 0,5), so mỗi giây một khung.
- **Precision:** tỉ lệ khung hệ thống tìm được có trong nhãn. Suceava thấp vì nhãn bỏ nhiều xe thật ở xa và trong bãi; cũng có báo nhầm thật, ví dụ toà nhà đỏ bị nhận là xe tải.
- **Đổi ID:** số lần một xe bị gán ID khác. **Chạy/đứng:** tỉ lệ đúng khi phân biệt xe đang chạy và đứng yên.
- **Khung/giây:** tính đọc khung, nhận diện, theo dõi và xét trạng thái; không tính ghi video. Đo khi các chương trình AI khác đã tắt.
- Targu Mures đo trên `seq02` vì OpenPK chỉ có vệt xe cho đoạn đó.

## Chạy lại

Cần video trong `videos/extension_2026/` và nhãn trong `OpenPK/` (không có trong git).

```
cd ai-service
./.venv/Scripts/python evaluate_videos.py
```

Bảng kết quả và mỗi video một đoạn minh hoạ 20 giây nằm trong `ai-service/outputs/demo/`. Đoạn minh hoạ không đưa lên GitHub vì [quyền sử dụng video](nop-bai.md) đang chờ tác giả.
