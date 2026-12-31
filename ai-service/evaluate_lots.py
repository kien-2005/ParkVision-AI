"""Do do chinh xac cua cach dem trong live_lots.py tren cac nhan configs/eval/*.json: python evaluate_lots.py"""
import json
from pathlib import Path

import cv2

from live_lots import detect, occupied
from preprocessing import load_slots, to_pixels

ROOT = Path(__file__).resolve().parent


def score(predictions: list[dict], truth: list[dict]) -> dict[str, int]:
    """missed: o co xe bi bao trong; false: o trong bi bao co xe."""
    pairs = [(predicted[slot], label) for predicted, sample in zip(predictions, truth, strict=True)
             for slot, label in sample["slots"].items()]
    return {"total": len(pairs), "correct": sum(p == t for p, t in pairs),
            "missed": sum(p == 0 and t == 1 for p, t in pairs), "false": sum(p == 1 and t == 0 for p, t in pairs)}


def main():
    from ultralytics import YOLO

    model = YOLO(str(ROOT / "models" / "yolo11n.pt"))
    for file in sorted((ROOT / "configs" / "eval").glob("*.json")):
        name = file.stem
        truth = json.loads(file.read_text(encoding="utf-8"))
        slots = load_slots(ROOT / "configs" / "lots" / file.name)
        capture = cv2.VideoCapture(str(ROOT.parent / "videos" / "extension_2026" / name / f"{name}_seq01.mp4"))
        predictions = []
        for sample in truth:
            capture.set(cv2.CAP_PROP_POS_MSEC, sample["time_s"] * 1000)
            ok, frame = capture.read()
            if not ok:
                raise SystemExit(f"Loi: khong doc duoc {name} o giay {sample['time_s']}")
            boxes = detect(model, frame, slots)
            size = (frame.shape[1], frame.shape[0])
            predictions.append({slot.id: occupied(to_pixels(slot, *size), boxes) for slot in slots})
        result = score(predictions, truth)
        print(f"{name}: {result['correct']}/{result['total']} = {result['correct'] / result['total']:.4f}, "
              f"bo sot {result['missed']}, bao nham {result['false']}")


if __name__ == "__main__":
    main()
