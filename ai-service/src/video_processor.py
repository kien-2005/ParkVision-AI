"""Phan loai cac o theo chu ky, to mau len video va ghi trang thai ra JSON."""
import json
from collections import defaultdict, deque
from pathlib import Path

import cv2

from preprocessing import Slot, crop_slot, to_pixels

COLORS = {0: (0, 200, 0), 1: (0, 0, 220)}  # BGR: xanh = trong, do = co xe


class Smoother:
    """Lay da so trong `window` lan doc gan nhat, hoa thi giu trang thai cu."""

    def __init__(self, window: int = 3):
        self.history = defaultdict(lambda: deque(maxlen=window))
        self.state = {}

    def update(self, slot_id: str, label: int) -> int:
        history = self.history[slot_id]
        history.append(label)
        ones = sum(history)
        if ones * 2 != len(history):
            self.state[slot_id] = int(ones * 2 > len(history))
        return self.state.setdefault(slot_id, label)


def process_video(video, slots: list[Slot], classifier, out_video, out_json,
                  interval_s: float = 2.0, on_record=None) -> list[dict]:
    capture = cv2.VideoCapture(str(video))
    if not capture.isOpened():
        raise FileNotFoundError(f"Khong mo duoc video: {video}")
    fps = capture.get(cv2.CAP_PROP_FPS) or 25
    size = (int(capture.get(cv2.CAP_PROP_FRAME_WIDTH)), int(capture.get(cv2.CAP_PROP_FRAME_HEIGHT)))
    Path(out_video).parent.mkdir(parents=True, exist_ok=True)
    writer = cv2.VideoWriter(str(out_video), cv2.VideoWriter_fourcc(*"mp4v"), fps, size)
    polygons = [to_pixels(slot, *size) for slot in slots]
    step = max(1, round(fps * interval_s))
    smoother, states, records, index = Smoother(), {}, [], 0
    while True:
        ok, frame = capture.read()
        if not ok:
            break
        if index % step == 0:
            predictions = classifier.predict([crop_slot(frame, slot) for slot in slots])
            states = {slot.id: smoother.update(slot.id, label) for slot, (label, _) in zip(slots, predictions)}
            occupied = sum(states.values())
            records.append({"time_s": round(index / fps, 2), "slots": states,
                            "empty": len(states) - occupied, "occupied": occupied})
            if on_record:
                on_record(records[-1])
        for slot, polygon in zip(slots, polygons):
            cv2.polylines(frame, [polygon], True, COLORS[states[slot.id]], 2)
        cv2.putText(frame, f"Empty: {records[-1]['empty']}  Occupied: {records[-1]['occupied']}",
                    (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)
        writer.write(frame)
        index += 1
    capture.release()
    writer.release()
    Path(out_json).write_text(json.dumps(records, indent=2), encoding="utf-8")
    return records
