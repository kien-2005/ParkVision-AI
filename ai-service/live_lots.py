"""Cap nhat o do cua nhieu bai cung luc: python live_lots.py --server http://127.0.0.1:8080

Dung YOLO (o co khung xe thi tinh la co xe) vi CNN chi duoc train tren bai Penny."""
import argparse
import json
import os
import sys
import time
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))

from preprocessing import to_pixels
from publisher import fetch_slots, publish
from video_processor import Smoother

VEHICLES = [2, 3, 5, 7]  # car, motorcycle, bus, truck (COCO)


def frame_index(elapsed_s: float, fps: float, count: int) -> int:
    """Khung hinh ung voi thoi gian da troi qua, het video thi quay lai dau."""
    return int(elapsed_s * fps) % count


def occupied(polygon, boxes) -> int:
    """1 neu co khung xe phu tam o. Khung to qua 2 lan o la nhan nham."""
    points = np.asarray(polygon, dtype=float)
    centre, (width, height) = points.mean(0), points.max(0) - points.min(0)
    return int(any(x0 <= centre[0] <= x1 and y0 <= centre[1] <= y1 and (x1 - x0) * (y1 - y0) <= 2 * width * height
                   for x0, y0, x1, y1 in boxes))


def read_lot(slots, boxes, size, smoother) -> dict[str, int]:
    return {slot.id: smoother.update(slot.id, occupied(to_pixels(slot, *size), boxes)) for slot in slots}


def detect(model, frame, slots) -> list:
    """Chi do vung quanh cac o de xe o xa van du lon."""
    height, width = frame.shape[:2]
    points = np.concatenate([to_pixels(slot, width, height) for slot in slots])
    x0, y0 = np.maximum(points.min(0) - 60, 0)
    x1, y1 = np.minimum(points.max(0) + 60, (width, height))
    result = model(frame[y0:y1, x0:x1], imgsz=1280, conf=0.2, classes=VEHICLES, verbose=False)[0]
    return (result.boxes.xyxy.cpu().numpy() + [x0, y0, x0, y0]).tolist()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--server", default="http://127.0.0.1:8080")
    parser.add_argument("--config", default=str(ROOT / "configs" / "live_lots.json"), help="tao bang seed_lots.py")
    parser.add_argument("--interval", type=float, default=2.0)
    args = parser.parse_args()
    key = os.environ.get("INGEST_KEY")
    if not key:
        raise SystemExit("Loi: can bien moi truong INGEST_KEY")

    from ultralytics import YOLO

    model = YOLO(str(ROOT / "models" / "yolo11n.pt"))
    lots = []
    for item in json.loads(Path(args.config).read_text(encoding="utf-8")):
        capture = cv2.VideoCapture(str(ROOT.parent / item["video"]))
        if not capture.isOpened():
            raise SystemExit(f"Loi: khong mo duoc {item['video']}")
        lots.append((item["camera"], capture, capture.get(cv2.CAP_PROP_FPS) or 25,
                     int(capture.get(cv2.CAP_PROP_FRAME_COUNT)), Smoother()))
    start = time.monotonic()
    while True:
        began = time.monotonic()
        for camera, capture, fps, count, smoother in lots:
            capture.set(cv2.CAP_PROP_POS_FRAMES, frame_index(began - start, fps, count))
            ok, frame = capture.read()
            if not ok:
                continue
            try:
                slots = fetch_slots(args.server, camera, key)  # o sua tren web co hieu luc ngay
            except (OSError, ValueError) as error:
                print(f"Camera {camera}: {error}")
                continue
            boxes = detect(model, frame, slots)
            publish(args.server, camera, key, read_lot(slots, boxes, (frame.shape[1], frame.shape[0]), smoother))
        time.sleep(max(0.0, args.interval - (time.monotonic() - began)))


if __name__ == "__main__":
    main()
