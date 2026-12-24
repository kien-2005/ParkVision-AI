# AI Service Implementation Plan (chặng 1/3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Từ `videos/parking.mp4`, xuất video tô màu từng ô và file trạng thái Empty/Occupied.

**Architecture:** Ô đỗ là đa giác vẽ tay. Mỗi ô được cắt, nắn thành ảnh vuông và đưa qua CNN nhỏ. Video được phân loại theo chu kỳ, kết quả giữ nguyên giữa hai lần.

**Tech Stack:** Python 3.12, PyTorch (CUDA), OpenCV, pytest.

**Spec:** `docs/superpowers/specs/2026-12-24-parkvision-design.md`

## Global Constraints
- Nhãn: `0 = empty`, `1 = occupied`.
- Toạ độ ô: phần trăm khung hình (0..100), giống OpenPK.
- GPU RTX 3050 4GB: batch ≤ 64, ảnh vào 64x64.
- Hỏi người dùng (nguồn, dung lượng) trước khi tải dataset.
- Không đưa video, dataset, `*.pth`, `OpenPK/` lên git.
- Mọi lệnh chạy trong `ai-service/`, dùng `.venv`.

## Review Focus
1. File model rỗng (`parking_cnn.pth` hiện 0 byte) → báo "chưa train", không traceback khó hiểu.
2. `slots: []` hoặc đa giác dưới 3 điểm → báo lỗi nêu rõ ô nào.
3. Đa giác vượt ngoài khung hình → cắt về trong khung.
4. Video thiếu hoặc không mở được → lỗi nêu đường dẫn.
5. Xe chạy ngang che ô → không đổi trạng thái chỉ vì một lần đọc.

---

### Task 1: Môi trường và cấu hình ô
**Files:** Create `.gitignore` (gốc), `ai-service/src/preprocessing.py`, `ai-service/tests/test_preprocessing.py`; Modify `ai-service/requirements.txt`.

**Interfaces — Produces:**
- `Slot(id: str, polygon: list[tuple[float, float]])`
- `load_slots(path: str) -> list[Slot]` (raise `ValueError`)
- `crop_slot(frame: np.ndarray, slot: Slot, size: int = 64) -> np.ndarray` (BGR, size x size x 3)

- [ ] Kiểm tra `py -0`; nếu chưa có 3.12 thì xin phép cài. Tạo `.venv`, ghi `torch torchvision opencv-python numpy pytest` vào requirements, cài bản CUDA; `python -c "import torch;print(torch.cuda.is_available())"` phải in `True`. `git init`, viết `.gitignore`.
- [ ] Viết test:
```python
def test_empty_slots_rejected(tmp_path):
    p = tmp_path/"s.json"; p.write_text('{"slots": []}')
    with pytest.raises(ValueError, match="slot"): load_slots(p)

def test_short_polygon_names_slot(tmp_path):
    p = tmp_path/"s.json"; p.write_text('{"slots":[{"id":"A1","polygon":[[0,0],[1,1]]}]}')
    with pytest.raises(ValueError, match="A1"): load_slots(p)

def test_crop_clamps_out_of_frame():
    frame = np.full((100,200,3), 255, np.uint8)
    out = crop_slot(frame, Slot("A1", [(-10,-10),(50,-10),(50,50),(-10,50)]))
    assert out.shape == (64,64,3) and out.mean() == 255
```
- [ ] `pytest tests/test_preprocessing.py` → FAIL.
- [ ] Cài đặt: kẹp toạ độ về 0..100; lấy hình chữ nhật bao rồi resize (không che ngoài đa giác, để giống ảnh train).
- [ ] `pytest` → PASS. Commit `feat: slot config and cropping`.

### Task 2: Model và suy luận
**Files:** Create `src/model.py`, `src/inference.py`, `tests/test_inference.py`.

**Interfaces — Produces:**
- `ParkingCNN(nn.Module)`: vào `(N,3,64,64)`, ra `(N,2)`
- `to_tensor(crops: list[np.ndarray]) -> torch.Tensor` (RGB, 0..1); train và suy luận dùng chung
- `Classifier(model_path: str, device: str | None = None).predict(crops) -> list[tuple[int, float]]` (nhãn, độ tin cậy)

- [ ] Test:
```python
def test_output_shape():
    assert ParkingCNN()(torch.zeros(2,3,64,64)).shape == (2,2)

def test_empty_model_file(tmp_path):
    p = tmp_path/"m.pth"; p.touch()
    with pytest.raises(RuntimeError, match="chưa train"): Classifier(p)

def test_predict(tmp_path):
    p = tmp_path/"m.pth"; torch.save(ParkingCNN().state_dict(), p)
    out = Classifier(p, "cpu").predict([np.zeros((64,64,3), np.uint8)]*3)
    assert len(out) == 3 and all(l in (0,1) and 0 <= c <= 1 for l,c in out)
```
- [ ] Chạy → FAIL. Cài đặt: 3 khối Conv-BN-ReLU-MaxPool (32, 64, 128), global average pool, Linear. Chạy → PASS.
- [ ] Commit `feat: CNN and classifier`.

### Task 3: Train
**Files:** Create `ai-service/train.py`, `tests/test_train.py`.

**Interfaces — Consumes:** `ParkingCNN`, `to_tensor`. **Produces:** `train(data_dir, out_path, epochs=10, batch_size=64) -> float` (accuracy tập val). `data_dir/{train,val}/{empty,occupied}/*.jpg`.

- [ ] Test: tạo 8 ảnh đen (`empty`) và 8 ảnh trắng (`occupied`) cho mỗi tập; `assert train(d, out, epochs=5, batch_size=4) == 1.0 and out.stat().st_size > 0`.
- [ ] Chạy → FAIL. Cài đặt: Adam 1e-3, lật ngang và đổi độ sáng khi train, lưu `state_dict` của epoch tốt nhất. Chạy → PASS. Commit.
- [ ] Xin phép tải CNRPark-EXT (patches), xếp vào `ai-service/data/`; chia train/val theo camera, không trộn ngẫu nhiên.
- [ ] `python train.py --data data --out models/parking_cnn.pth`; yêu cầu val accuracy ≥ 0.95, ghi số thật vào `docs/accuracy.md`.

### Task 4: Vẽ ô
**Files:** Create `ai-service/draw_slots.py`; Modify `configs/parking_slots.json`.

**Interfaces — Produces:** `save_slots(path, polygons_px: list[list[tuple[int,int]]], width: int, height: int) -> None` (id `S01`, `S02`, ...).

- [ ] Test (`tests/test_draw_slots.py`): lưu `[[(0,0),(192,0),(192,108)]]` với 1920x1080 rồi `load_slots` → `polygon == [(0,0),(10,0),(10,10)]`, `id == "S01"`.
- [ ] FAIL → cài đặt, kèm cửa sổ OpenCV: click thêm điểm, `n` đóng ô, `u` xoá, `s` lưu → PASS. Commit.
- [ ] Người dùng vẽ (hoặc duyệt) các ô trên khung hình đầu của `videos/parking.mp4`.

### Task 5: Xử lý video
**Files:** Create `src/video_processor.py`, `ai-service/main.py`, `tests/test_video_processor.py`.

**Interfaces — Consumes:** `load_slots`, `crop_slot`, `Classifier`. **Produces:**
- `Smoother(window: int = 3).update(slot_id: str, label: int) -> int` (đa số trong cửa sổ)
- `process_video(video, slots, classifier, out_video, out_json, interval_s: float = 2.0) -> list[dict]`, mỗi phần tử `{"time_s": float, "slots": {"S01": 0|1}, "empty": int, "occupied": int}`

- [ ] Test:
```python
def test_one_off_reading_ignored():
    s = Smoother(3)
    assert [s.update("A", x) for x in (0,0,1,0)] == [0,0,0,0]

def test_missing_video():
    with pytest.raises(FileNotFoundError, match="nope.mp4"):
        process_video("nope.mp4", [], None, "o.mp4", "o.json")
```
và một test với video 10 khung 10 fps sinh trong `tmp_path`, classifier giả trả `(1, 1.0)`, `interval_s=0.5`: có 2 bản ghi, `occupied == 1`, file ra tồn tại.
- [ ] FAIL → cài đặt (xanh = trống, đỏ = có xe; `main.py` mặc định dùng các đường dẫn của dự án) → PASS. Commit.
- [ ] `python main.py` tạo `outputs/result.mp4` và `outputs/status.json`.

### Task 6: Đo độ chính xác trên video demo
**Files:** Create `ai-service/evaluate.py`, `configs/eval_labels.json`, `docs/accuracy.md`.

**Interfaces — Produces:** `evaluate(pred: list[dict], truth: list[dict]) -> float` (tỉ lệ đúng trên các cặp ô–thời điểm trong truth).

- [ ] Test: truth 2 ô tại `time_s=0`, pred đúng 1 → `0.5`. FAIL → cài đặt → PASS.
- [ ] Gán nhãn tay ≥ 10 thời điểm rải đều video (người dùng duyệt nhãn).
- [ ] `python evaluate.py`; ghi kết quả thật. Dưới 0.90 thì cắt ảnh ô từ video (các thời điểm khác tập đánh giá), tinh chỉnh model và đo lại. Commit.
