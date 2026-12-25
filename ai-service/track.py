"""Phan tich video va ghi ra file: python track.py --video ../videos/parking.mp4"""
import argparse
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))

import cv2

from inference import Classifier
from overlay import draw
from pipeline import Pipeline
from preprocessing import load_slots
from scene import load_scene
from tracking import WEIGHTS, Tracker


def add_arguments(parser):
    parser.add_argument("--video", default=str(ROOT.parent / "videos" / "parking.mp4"))
    parser.add_argument("--weights", default=WEIGHTS)
    parser.add_argument("--slots", default=str(ROOT / "configs" / "parking_slots.json"))
    parser.add_argument("--scene", default=str(ROOT / "configs" / "scene.json"))
    parser.add_argument("--model", default=str(ROOT / "models" / "parking_cnn.pth"))


def open_pipeline(args):
    """Mo video va dung pipeline theo tham so dong lenh."""
    capture = cv2.VideoCapture(args.video)
    if not capture.isOpened():
        raise FileNotFoundError(f"Khong mo duoc video: {args.video}")
    size = (int(capture.get(cv2.CAP_PROP_FRAME_WIDTH)), int(capture.get(cv2.CAP_PROP_FRAME_HEIGHT)))
    slots = load_slots(args.slots) if args.slots else []  # camera chua ve o
    scene = load_scene(args.scene)
    pipeline = Pipeline(Tracker(args.weights), slots, Classifier(args.model) if slots else None, scene, *size)
    return capture, capture.get(cv2.CAP_PROP_FPS) or 25, size, pipeline


def vehicle_row(v, width, height) -> dict:
    x1, y1, x2, y2 = v.box
    box = [x1 * 100 / width, y1 * 100 / height, x2 * 100 / width, y2 * 100 / height]
    return {"id": v.track_id, "kind": v.kind, "state": v.state, "box": [round(n, 2) for n in box]}


def main():
    parser = argparse.ArgumentParser()
    add_arguments(parser)
    parser.add_argument("--out", default=str(ROOT / "outputs" / "tracked.mp4"))
    parser.add_argument("--json", default=str(ROOT / "outputs" / "tracks.json"))
    parser.add_argument("--seconds", type=float, help="chi xu ly doan dau")
    args = parser.parse_args()
    try:
        capture, fps, (width, height), pipeline = open_pipeline(args)
    except (RuntimeError, ValueError, OSError) as error:
        raise SystemExit(f"Loi: {error}")
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    writer = cv2.VideoWriter(args.out, cv2.VideoWriter_fourcc(*"mp4v"), fps, (width, height))
    frames, events, index, start = [], [], 0, time.monotonic()
    while args.seconds is None or index < args.seconds * fps:
        ok, frame = capture.read()
        if not ok:
            break
        result = pipeline.process(frame, index / fps)
        frames.append({"frame": index, "vehicles": [vehicle_row(v, width, height) for v in result.vehicles]})
        events += result.events
        draw(frame, result, pipeline.slots, pipeline.scene, pipeline.counter.totals)
        writer.write(frame)
        index += 1
    capture.release()
    writer.release()
    Path(args.json).write_text(json.dumps(
        {"fps": fps, "width": width, "height": height, "frames": frames, "events": events,
         "totals": pipeline.counter.totals}), encoding="utf-8")
    print(f"Xong {index} khung, {index / (time.monotonic() - start):.1f} khung/giay, "
          f"dem: {pipeline.counter.totals}")


if __name__ == "__main__":
    main()
