# Theo dõi phương tiện — Chặng 1 (AI) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chạy video ra được video có ID, quỹ đạo, trạng thái xe, ô đỗ và số đếm, kèm bảng độ chính xác đo thật.

**Architecture:** Thêm vào `ai-service/` một đường xử lý mới: YOLO + ByteTrack → phân tích chuyển động → đếm qua vạch → vẽ lên ảnh. CNN ô đỗ dùng lại nguyên. `main.py` (đang chạy với backend) giữ nguyên trong chặng này; chặng 2 mới gộp.

**Tech Stack:** Python 3.15, torch 2.14.1+cu126, torchvision (cu126), ultralytics, lap, OpenCV, FastAPI, uvicorn, pytest.

**Spec:** `docs/superpowers/specs/2026-12-25-vehicle-tracking-design.md`

## Global Constraints

- Nhánh `vehicle-tracking`. Không commit lên `main`, không push.
- Mọi lệnh chạy trong `ai-service/` bằng `./.venv/Scripts/python`. Test: `./.venv/Scripts/python -m pytest -q` (đang có 20 test, phải giữ xanh).
- Toạ độ trong cấu hình và JSON là phần trăm khung hình (0..100).
- Loại xe (COCO): 2 `car`, 3 `motorcycle`, 5 `bus`, 7 `truck`.
- Dừng từ 3 giây; đỗ từ 60 giây, hoặc 10 giây trong ô đỗ; vi phạm khi dừng trong vùng cấm từ 60 giây.
- Không commit trọng số (`*.pt`, `*.pth`), video, `outputs/`. Tắt gửi số liệu của Ultralytics (`sync=False`).
- Thời gian trong video = chỉ số khung / fps.

## Review Focus

1. Khung hình không có xe hoặc tracker chưa gán ID (`boxes.id is None`): chạy tiếp, 0 xe.
2. Xe đứng rung quanh vạch đếm: chỉ đếm một lần mỗi chiều.
3. Video lặp lại: ID, quỹ đạo, đồng hồ đứng yên được xoá, không đếm bước nhảy giả.
4. Xe bị che vài giây rồi hiện lại cùng ID: giữ thời gian đứng yên; mất quá 5 giây thì quên.
5. Cấu hình không có vạch/vùng thì vẫn chạy; vạch hai đầu trùng nhau hoặc vùng dưới 3 điểm thì báo lỗi rõ.

---

### Task 1: Thư viện và bộ phát hiện + theo dõi

**Files:** Create `src/tracking.py`, `tests/test_tracking.py`. Modify `requirements.txt`, `../.gitignore` (thêm `*.pt`).

**Produces:**
- `VehicleBox(track_id: int, kind: str, box: tuple[float,float,float,float], conf: float)` — `box` là xyxy theo pixel.
- `boxes_from_result(result) -> list[VehicleBox]`
- `Tracker(weights: str = "models/yolo11s.pt", imgsz: int = 1280, device=None)` với `.update(frame) -> list[VehicleBox]` và `.reset()`.

- [ ] **Step 1: Cài thư viện** (torchvision phải cùng bản CUDA)

```bash
./.venv/Scripts/python -m pip install "torch==2.14.1" torchvision --index-url https://download.pytorch.org/whl/cu126
./.venv/Scripts/python -m pip install ultralytics lap fastapi uvicorn
./.venv/Scripts/python -c "import torch,torchvision;print(torch.__version__,torchvision.__version__,torch.cuda.is_available())"
```
Expected: cả hai bản `+cu126`, `True`. Thêm `torchvision ultralytics lap fastapi uvicorn` vào `requirements.txt`.

- [ ] **Step 2: Test thất bại**

```python
from types import SimpleNamespace as NS
import torch
from tracking import boxes_from_result

def test_converts_tracked_vehicles():
    boxes = NS(id=torch.tensor([7.]), cls=torch.tensor([5.]), conf=torch.tensor([0.9]),
               xyxy=torch.tensor([[1., 2., 3., 4.]]))
    [v] = boxes_from_result(NS(boxes=boxes))
    assert (v.track_id, v.kind, v.box) == (7, "bus", (1, 2, 3, 4))

def test_no_ids_means_no_vehicles():
    assert boxes_from_result(NS(boxes=NS(id=None))) == []
```

- [ ] **Step 3: Chạy, thấy FAIL** (`No module named 'tracking'`).
- [ ] **Step 4: Viết `src/tracking.py`.** `update` gọi `model.track(frame, persist=True, tracker="bytetrack.yaml", classes=[2,3,5,7], imgsz=imgsz, verbose=False, device=device)[0]`; `reset` tạo lại trạng thái tracker (nạp lại model là đủ). Trọng số tự tải vào `models/` lần đầu.
- [ ] **Step 5: Chạy thử thật một khung** của `../videos/parking.mp4`. Expected: có xe, mỗi xe có ID; file `models/yolo11s.pt` xuất hiện và `git status` không liệt kê nó.
- [ ] **Step 6: pytest toàn bộ PASS, commit.**

### Task 2: Trạng thái chuyển động và quỹ đạo

**Files:** Create `src/motion.py`, `tests/test_motion.py`.

**Consumes:** `VehicleBox`.

**Produces:**
- `anchor(box) -> tuple[float,float]` (giữa cạnh đáy, pixel)
- `Vehicle(track_id, kind, box, state: str, still_s: float, trail: list[tuple[float,float]], first_seen: float, last_seen: float)`; `state` là `moving|stopped|parked`.
- `Motion(slot_polygons: list[np.ndarray] = [])` với `.update(boxes, t: float) -> list[Vehicle]`.

Đứng yên = điểm neo lệch không quá 0.25 × chiều cao khung xe so với điểm neo lúc bắt đầu đứng; lệch quá thì đặt lại mốc.

- [ ] **Step 1: Test thất bại**

```python
import numpy as np
from motion import Motion
from tracking import VehicleBox

def car(x, y=100, tid=1):
    return VehicleBox(tid, "car", (x, y - 40, x + 60, y), 0.9)

def run(m, times, x=lambda t: 0):
    out = None
    for t in times:
        out = m.update([car(x(t))], t)
    return out[0]

def test_moving_car():
    assert run(Motion(), range(10), x=lambda t: t * 30).state == "moving"

def test_stopped_then_parked():
    m = Motion()
    assert run(m, range(0, 4)).state == "stopped"
    assert run(m, range(4, 61)).state == "parked"

def test_parked_sooner_inside_slot():
    slot = np.array([[0, 0], [200, 0], [200, 200], [0, 200]], np.int32)
    assert run(Motion([slot]), range(0, 11)).state == "parked"

def test_jitter_is_still():
    assert run(Motion(), range(0, 5), x=lambda t: t % 2 * 3).state == "stopped"

def test_short_occlusion_keeps_clock_long_one_forgets():
    m = Motion()
    run(m, range(0, 4))
    m.update([], 6)
    assert m.update([car(0)], 8)[0].still_s == 8
    m.update([], 20)
    assert m.update([car(0)], 21)[0].still_s == 0

def test_trail_is_bounded():
    assert len(run(Motion(), [i / 25 for i in range(500)], x=lambda t: t * 100).trail) <= 50
```

- [ ] **Step 2: Chạy, thấy FAIL.**
- [ ] **Step 3: Viết `src/motion.py`.** Đuôi quỹ đạo giữ 50 điểm, thêm tối đa 10 điểm mỗi giây. `update` chỉ trả xe thấy trong khung này; dùng `cv2.pointPolygonTest` cho ô đỗ.
- [ ] **Step 4: PASS, commit.**

### Task 3: Vạch đếm và vùng cấm đỗ

**Files:** Create `src/scene.py`, `src/counting.py`, `configs/scene.json`, `tests/test_counting.py`.

**Consumes:** `Vehicle`, `anchor`.

**Produces:**
- `Scene(lines: list[Line], zones: list[Zone])`, `Line(id: str, a, b)`, `Zone(id: str, polygon)` (phần trăm); `load_scene(path) -> Scene`.
- `Counter(scene, width, height)` với `.update(vehicles, t) -> list[dict]` và `.totals: dict[str, {"in": int, "out": int}]`.
  - sự kiện qua vạch: `{"type":"crossing","line","direction":"in"|"out","track_id","kind","time_s"}`
  - vi phạm: `{"type":"violation","zone","track_id","kind","time_s"}`, một lần mỗi xe mỗi vùng.

`in` = đi sang phía có tích chéo `(b-a)×(p-a) > 0` (toạ độ màn hình); đảo `a`, `b` để đổi chiều. Cắt vạch = đoạn (điểm neo trước → sau) cắt đoạn `a-b`.

- [ ] **Step 1: Test thất bại**

```python
import json
import pytest
from counting import Counter
from motion import Vehicle
from scene import Line, Scene, Zone, load_scene

def veh(x, y, state="moving", still=0, tid=1):
    return Vehicle(tid, "car", (x - 5, y - 10, x + 5, y), state, still, [], 0, 0)

LINE = Scene([Line("L1", (0, 50), (100, 50))], [])

def test_counts_each_direction_once_despite_jitter():
    c = Counter(LINE, 100, 100)
    events = sum((c.update([veh(50, y)], i) for i, y in enumerate([40, 60, 40, 60, 40])), [])
    assert [e["direction"] for e in events] == ["in", "out"]
    assert c.totals["L1"] == {"in": 1, "out": 1}

def test_passing_beside_the_line_is_not_counted():
    c = Counter(Scene([Line("L1", (0, 50), (30, 50))], []), 100, 100)
    c.update([veh(80, 40)], 0)
    assert c.update([veh(80, 60)], 1) == []

def test_violation_once_after_60s():
    c = Counter(Scene([], [Zone("Z1", [(0, 0), (100, 0), (100, 100), (0, 100)])]), 100, 100)
    assert c.update([veh(50, 50, "stopped", 59)], 59) == []
    assert c.update([veh(50, 50, "parked", 60)], 60)[0]["type"] == "violation"
    assert c.update([veh(50, 50, "parked", 61)], 61) == []

def test_bad_config_is_rejected(tmp_path):
    p = tmp_path / "s.json"
    p.write_text(json.dumps({"lines": [{"id": "L1", "a": [1, 1], "b": [1, 1]}]}))
    with pytest.raises(ValueError):
        load_scene(p)
    p.write_text("{}")
    assert load_scene(p) == Scene([], [])
```

- [ ] **Step 2: Chạy, thấy FAIL.**
- [ ] **Step 3: Viết hai module.** `scene.json` dạng `{"lines":[{"id","a","b"}],"zones":[{"id","polygon"}]}`; đặt một vạch ngang đường trên khung `parking.mp4` (xem ảnh để chọn toạ độ).
- [ ] **Step 4: PASS, commit.**

### Task 4: Ghép đường xử lý, vẽ, chạy ra video

**Files:** Create `src/pipeline.py`, `src/overlay.py`, `track.py`, `tests/test_pipeline.py`.

**Consumes:** `Tracker`, `Motion`, `Counter`, `Classifier`, `Smoother`, `crop_slot`.

**Produces:**
- `Pipeline(tracker, slots, classifier, scene, width, height, slot_interval_s=2.0)` với `.process(frame, t) -> FrameResult(vehicles, events, slot_states: dict[str,int])` và `.reset()`.
- `draw(frame, result, slots, scene, totals) -> None` (vẽ tại chỗ: khung, `#ID loại trạng-thái`, đuôi, ô, vạch, vùng, số đếm).
- `track.py --video --weights --slots --scene --out outputs/tracked.mp4 [--seconds N]` → ghi video và `outputs/tracks.json` = `{"fps","width","height","frames":[{"frame","vehicles":[{"id","kind","state","box"}]}],"events":[...],"totals":{...}}` (box theo %).

- [ ] **Step 1: Test thất bại**

```python
import numpy as np
from pipeline import Pipeline
from preprocessing import Slot
from scene import Line, Scene
from tracking import VehicleBox

class FakeTracker:
    def __init__(self): self.y = 30; self.resets = 0
    def update(self, frame):
        self.y += 40
        return [VehicleBox(1, "car", (40, self.y - 10, 60, self.y), 0.9)]
    def reset(self): self.y = 30; self.resets += 1

class FakeClassifier:
    def predict(self, crops): return [(1, 0.9)] * len(crops)

def test_counts_slots_and_resets_between_loops():
    p = Pipeline(FakeTracker(), [Slot("S1", [(0, 0), (10, 0), (10, 10)])], FakeClassifier(),
                 Scene([Line("L1", (0, 90), (100, 90))], []), 100, 100)
    frame = np.zeros((100, 100, 3), np.uint8)
    first = p.process(frame, 0); second = p.process(frame, 0.04)
    assert first.slot_states == {"S1": 1}
    assert second.events[0]["type"] == "crossing"
    p.reset()
    assert p.process(frame, 0).events == [] and p.counter.totals["L1"] == {"in": 0, "out": 0}

def test_runs_without_slots_or_lines():
    p = Pipeline(FakeTracker(), [], None, Scene([], []), 100, 100)
    assert p.process(np.zeros((100, 100, 3), np.uint8), 0).slot_states == {}
```

- [ ] **Step 2: Chạy, thấy FAIL.**
- [ ] **Step 3: Viết ba file.** Ô đỗ đọc mỗi `slot_interval_s`, làm mượt bằng `Smoother`.
- [ ] **Step 4: PASS.**
- [ ] **Step 5: Chạy thật** `./.venv/Scripts/python track.py --video ../videos/parking.mp4 --seconds 60`. Expected: xong không lỗi, in số đếm và tốc độ (khung/giây). Trích 3 khung từ `outputs/tracked.mp4` ra ảnh và xem: khung bám đúng xe, ID ổn định, xe trong bãi ghi dừng/đỗ, ô tô màu.
- [ ] **Step 6: Commit.**

### Task 5: Đo độ chính xác

**Files:** Create `evaluate_tracks.py`, `tests/test_evaluate_tracks.py`. Modify `../docs/accuracy.md`.

**Consumes:** `tracks.json` (Task 4), `../OpenPK/annotations/tracks/suceava_tracks.json` (khung 25 tick/giây, nội suy giữa các keyframe khi keyframe trước `enabled`).

**Produces:** `gt_boxes(tracks) -> dict[frame, list[(gt_id, label, xyxy_percent)]]`, `score(gt, pred_frames, every=25) -> {"precision","recall","recall_large","id_switches","motion_accuracy"}`. `recall_large` tính xe cao từ 3% khung hình. Ghép theo IoU ≥ 0.5, mỗi khung một-một. `motion_accuracy`: `Parked Car` ↔ `stopped|parked`, `Car` ↔ `moving`.

- [ ] **Step 1: Test thất bại**

```python
from evaluate_tracks import gt_boxes, score

GT = [{"label": "Parked Car", "keyframes": [
    {"frame": 0, "x": 10, "y": 10, "w": 10, "h": 10, "enabled": True},
    {"frame": 50, "x": 20, "y": 10, "w": 10, "h": 10, "enabled": False}]}]

def test_interpolates_keyframes():
    assert gt_boxes(GT)[25] == [(0, "Parked Car", (15, 10, 25, 20))]

def test_scores_matches_and_id_switch():
    pred = [{"frame": f, "vehicles": [{"id": i, "state": "parked", "box": [x, 10, x + 10, 20]}]}
            for f, i, x in ((0, 1, 10), (25, 2, 15), (50, 2, 80))]
    s = score(gt_boxes(GT), pred)
    assert s["precision"] == s["recall"] == 2 / 3
    assert s["id_switches"] == 1 and s["motion_accuracy"] == 1.0
```

- [ ] **Step 2: Chạy, thấy FAIL. Step 3: Viết. Step 4: PASS.**
- [ ] **Step 5: Chạy thật cả 5 phút** với `yolo11s` và `yolo11n`, ghi vào `docs/accuracy.md`: bảng số liệu, tốc độ, cách đo, giới hạn (nhãn chuẩn nội suy mỗi ~24 khung, có thể không gán hết xe nên precision là cận dưới). Đếm tay số xe qua vạch trong 30 giây đầu từ video ra và ghi cạnh số máy đếm. Chọn model mặc định theo số đo.
- [ ] **Step 6: Commit.**

### Task 6: FastAPI xem tại máy AI

**Files:** Create `service.py`, `tests/test_service.py`. Modify `../README.md`.

**Consumes:** `Pipeline`, `draw`.

**Produces:** `create_app(state: LiveState) -> FastAPI`; `LiveState.set(jpeg: bytes, status: dict)`; `GET /health` → `{"ok": bool}` (ok khi có khung trong 10 giây gần nhất), `GET /status` → `{"vehicles":{kind:{state:n}},"totals","slots"}`, `GET /stream` → MJPEG. `python service.py --video ... [--port 8000]` nghe ở `127.0.0.1`, lặp video (gọi `reset` mỗi vòng), bỏ khung để theo kịp thời gian thật.

- [ ] **Step 1: Test thất bại**

```python
from fastapi.testclient import TestClient
from service import LiveState, create_app

def test_health_and_status():
    state = LiveState()
    client = TestClient(create_app(state))
    assert client.get("/health").json() == {"ok": False}
    state.set(b"jpg", {"vehicles": {}, "totals": {}, "slots": {}})
    assert client.get("/health").json() == {"ok": True}
    assert client.get("/status").json()["slots"] == {}
```

- [ ] **Step 2: Chạy, thấy FAIL. Step 3: Viết. Step 4: PASS.**
- [ ] **Step 5: Chạy thật,** mở `http://127.0.0.1:8000/stream` trong trình duyệt. Expected: video có khung xe chạy liên tục. Dừng tiến trình sau khi xem.
- [ ] **Step 6: Thêm mục chạy theo dõi xe vào README, commit.**
