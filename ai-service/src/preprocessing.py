"""Doc cau hinh o do va cat anh tung o. Toa do la phan tram khung hinh (0..100)."""
import json
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np


@dataclass
class Slot:
    id: str
    polygon: list[tuple[float, float]]


def load_slots(path: str) -> list[Slot]:
    return parse_slots(json.loads(Path(path).read_text(encoding="utf-8")), path)


def parse_slots(data: dict, source: str) -> list[Slot]:
    slots = [Slot(s["id"], [(x, y) for x, y in s["polygon"]]) for s in data["slots"]]
    if not slots:
        raise ValueError(f"{source}: chua co slot nao, hay ve o truoc")
    for slot in slots:
        if len(slot.polygon) < 3:
            raise ValueError(f"o {slot.id}: da giac can it nhat 3 diem")
    return slots


def to_pixels(slot: Slot, width: int, height: int) -> np.ndarray:
    points = np.clip(np.array(slot.polygon, dtype=float), 0, 100)
    return np.round(points * (width / 100, height / 100)).astype(np.int32)


def crop_slot(frame: np.ndarray, slot: Slot, size: int = 64) -> np.ndarray:
    height, width = frame.shape[:2]
    x, y, w, h = cv2.boundingRect(to_pixels(slot, width, height))
    x, y = min(x, width - 1), min(y, height - 1)
    return cv2.resize(frame[y:y + h, x:x + w], (size, size))
