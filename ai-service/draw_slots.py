"""Ve o do tren khung hinh dau cua video.

Click trai: them diem | n: dong o | u: xoa diem/o cuoi | s: luu | q: thoat
"""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent


def save_slots(path, polygons_px: list[list[tuple[int, int]]], width: int, height: int) -> None:
    slots = [{"id": f"S{i:02d}",
              "polygon": [[round(x * 100 / width, 3), round(y * 100 / height, 3)] for x, y in polygon]}
             for i, polygon in enumerate(polygons_px, 1)]
    Path(path).write_text(json.dumps({"slots": slots}, indent=2), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--video", default=str(ROOT.parent / "videos" / "parking.mp4"))
    parser.add_argument("--out", default=str(ROOT / "configs" / "parking_slots.json"))
    args = parser.parse_args()
    ok, frame = cv2.VideoCapture(args.video).read()
    if not ok:
        raise SystemExit(f"Khong mo duoc video: {args.video}")
    height, width = frame.shape[:2]
    scale = min(1.0, 1280 / width)
    view = cv2.resize(frame, None, fx=scale, fy=scale)
    polygons, current = [], []

    def on_mouse(event, x, y, *_):
        if event == cv2.EVENT_LBUTTONDOWN:
            current.append((round(x / scale), round(y / scale)))

    cv2.namedWindow("draw slots")
    cv2.setMouseCallback("draw slots", on_mouse)
    while True:
        canvas = view.copy()
        for i, polygon in enumerate(polygons + [current], 1):
            if polygon:
                points = (np.array(polygon) * scale).astype(np.int32)
                cv2.polylines(canvas, [points], i <= len(polygons), (0, 255, 255), 2)
                cv2.putText(canvas, str(i), tuple(points[0]), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2)
        cv2.imshow("draw slots", canvas)
        key = cv2.waitKey(30) & 0xFF
        if key == ord("n") and len(current) >= 3:
            polygons.append(current[:])
            current.clear()
        elif key == ord("u"):
            if current:
                current.pop()
            elif polygons:
                polygons.pop()
        elif key == ord("s") and polygons:
            save_slots(args.out, polygons, width, height)
            print(f"Da luu {len(polygons)} o vao {args.out}")
            break
        elif key == ord("q"):
            break
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
