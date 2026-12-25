# Độ chính xác (đo ngày 2026-12-25)

| Phép đo | Kết quả |
|---|---|
| Val CNRPark-EXT (camera 5, 9; cũng dùng để chọn epoch nên hơi lạc quan) | 0.9835 |
| Video demo seq01, model gốc | 0.8722 |
| Video demo seq01, sau tinh chỉnh (model đang dùng) | **0.8833** |

Chưa đạt ngưỡng 0.90 trong kế hoạch.

Cách đo trên video: 10 thời điểm (10 s, 40 s, ..., 280 s) x 18 ô, nhãn trong `ai-service/configs/eval_labels.json`.

Ô sai sau tinh chỉnh: S08 và S15 sai cả 10/10 thời điểm (ô trống bị báo có xe), S12 sai 1 lần.

Tinh chỉnh: chỉ dùng video quay ngày 24/08/2023 (seq03, 04, 09, 13; val seq14). Video demo quay ngày 20/07/2023.

Một lần đo trước cho 0.9444 đã bị **loại bỏ**: dữ liệu tinh chỉnh có video cùng buổi với video demo, cùng xe đỗ cùng chỗ.

## Chạy lại
```
python make_finetune_data.py
python train.py --data data/finetune --init models/parking_cnn_base.pth --lr 1e-4 --epochs 15
python main.py
python evaluate.py
```
`parking_cnn_base.pth` là bản sao của model train trên CNRPark-EXT (`python train.py --epochs 5`). Lệnh train mặc định ghi đè `models/parking_cnn.pth`.

## Giới hạn
- Trong seq01 không ô nào đổi trạng thái, nên thực chất chỉ kiểm tra 18 trường hợp. S01-S06 luôn có xe.
- Val khi tinh chỉnh (seq14: 0.9375) cùng buổi sáng với ảnh train, không phải kiểm tra độc lập.
- Chưa đo ban đêm trên dữ liệu chưa thấy, chưa đo lúc xe vào/ra.
- Nhãn do Claude gán bằng mắt, chưa được người dùng duyệt.

## Lỗi đã biết
`train.py` bị segmentation fault (mã 139) khi thoát trên Python 3.15, sau khi đã lưu model.

## Theo dõi phương tiện (đo ngày 2026-12-25)

Video `suceava_seq01.mp4` (5 phút), so với 756 vệt xe đã kiểm tra của OpenPK, lấy mỗi giây một khung, ghép khi IoU >= 0.5. Ảnh vào 1280 px, ByteTrack.

| Phép đo | yolo11s | **yolo11n (đang dùng)** |
|---|---|---|
| Recall (tìm được bao nhiêu xe có nhãn) | 0.866 | **0.865** |
| Số lần đổi ID | 171 | **35** |
| Phân biệt chạy / đứng yên (trên xe ghép được) | 0.940 | **0.960** |
| Precision (chỉ để tham khảo) | 0.291 | 0.325 |
| Đếm qua vạch 30 giây đầu, xuống/lên (đếm tay: 17/7) | 18/8 | **17/6** |

Cả 5 phút, `yolo11n` đếm 112 xuống, 67 lên (chưa đối chiếu tay).

**Sau khi sửa theo rà soát** (một xe một khung, giữ ID khi bị che 5 giây), `yolo11n` cả 5 phút: recall 0.864, đổi ID **12** lần, chạy/đứng 0.960, precision 0.324, 30 giây đầu đếm 17/6, cả video đếm 109/66. Tốc độ 11.4 khung/giây khi máy còn chạy dịch vụ video. Bảng trên là số trước khi sửa.

Cách đếm tay: ghép dải điểm ảnh tại vạch của 750 khung thành một ảnh, rồi đếm số xe trong ảnh. Chỉ đối chiếu tổng, chưa đối chiếu từng xe.

Chạy lại (trong `ai-service/`):
```
python track.py
python evaluate_tracks.py
```

### Giới hạn
- **Precision không phản ánh đúng:** nhãn OpenPK chỉ có khoảng 11.5 xe mỗi khung trong khi máy thấy khoảng 30; nhiều xe thật (trong bãi, ở xa) không được gán nhãn.
- Có báo nhầm thật: toà nhà đỏ bị nhận là xe tải trong mọi khung hình (số xe luôn dư ít nhất 1); biển quảng cáo có hình ô tô đôi lúc bị nhận là xe.
- Các camera khác (Bacau, Deva, Vaslui, Targu Mures, Baia Mare) chưa đo độ chính xác.
- Xe chạy nhanh vào hình từ mép dưới đôi lúc có khung to hơn xe (khung dự đoán của ByteTrack).
- `recall_large` (xe cao từ 3% khung hình) bằng recall chung: 0.864.
- Chỉ đo một video ban ngày. Chưa đo ban đêm, mưa, camera khác.
- Trạng thái "dừng" và "đỗ" chưa được đo riêng: nhãn chỉ có chạy và đứng yên.
- Tốc độ khoảng 13 đến 14 khung/giây trên RTX 3050, đo khi máy còn chạy việc khác.
