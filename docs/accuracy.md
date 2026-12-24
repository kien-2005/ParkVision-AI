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
