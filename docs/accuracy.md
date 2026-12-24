# Độ chính xác (đo ngày 2026-12-25)

| Phép đo | Kết quả |
|---|---|
| Val CNRPark-EXT (camera 5 và 9, không dùng để train) | 0.9835 (epoch tốt nhất trong 5) |
| Video demo seq01, model gốc | 0.8722 |
| Video demo seq01, sau tinh chỉnh | 0.9444 |

Cách đo trên video: 10 thời điểm (10 s, 40 s, ..., 280 s) x 18 ô, nhãn trong `ai-service/configs/eval_labels.json`.

Tinh chỉnh: ảnh cắt từ 12 video Suceava khác (`make_finetune_data.py`), val là seq12 và seq13, lr 1e-4, 15 epoch. Model gốc giữ ở `models/parking_cnn_base.pth`.

## Giới hạn cần biết
- Trong seq01 không ô nào đổi trạng thái, nên 10 thời điểm thực chất chỉ kiểm tra 18 trường hợp.
- Ảnh tinh chỉnh cùng camera, có một số xe đỗ lặp lại giữa các video, nên 0.9444 lạc quan hơn so với camera hoặc ngày mới.
- Nhãn do Claude gán bằng mắt, chưa được người dùng duyệt.
- Chưa đo khả năng phát hiện lúc xe vào/ra.

## Lỗi đã biết
`train.py` bị segmentation fault (mã 139) khi thoát trên Python 3.15, sau khi đã lưu model.
