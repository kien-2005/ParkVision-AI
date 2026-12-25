"""Quy dao va trang thai chay / dung / do cua tung xe."""
from dataclasses import dataclass, field

import cv2

from tracking import VehicleBox

STOP_S, PARK_S, SLOT_PARK_S = 3, 60, 10
STILL = 0.25      # duoc lech toi da 0.25 lan chieu cao khung xe
FORGET_S = 5      # mat dau qua lau thi quen
TRAIL = 50        # so diem toi da cua duoi quy dao
TRAIL_STEP = 0.1  # giay giua hai diem


def anchor(box) -> tuple[float, float]:
    """Diem giua canh day, gan voi cho banh xe cham duong."""
    x1, _, x2, y2 = box
    return (x1 + x2) / 2, y2


@dataclass
class Vehicle:
    track_id: int
    kind: str
    box: tuple
    state: str
    still_s: float
    trail: list = field(default_factory=list)
    first_seen: float = 0
    last_seen: float = 0


class Motion:
    def __init__(self, slot_polygons=()):
        self.slots = list(slot_polygons)
        self.tracks = {}

    def update(self, boxes: list[VehicleBox], t: float) -> list[Vehicle]:
        for track_id in [i for i, v in self.tracks.items() if t - v["last"] > FORGET_S]:
            del self.tracks[track_id]
        return [self._vehicle(b, t) for b in boxes]

    def _vehicle(self, b: VehicleBox, t: float) -> Vehicle:
        point = anchor(b.box)
        track = self.tracks.get(b.track_id)
        if track is None:
            track = self.tracks[b.track_id] = {"first": t, "mark": point, "since": t,
                                               "trail": [point], "trail_t": t}
        track["last"] = t
        mx, my = track["mark"]
        if ((point[0] - mx) ** 2 + (point[1] - my) ** 2) ** 0.5 > STILL * (b.box[3] - b.box[1]):
            track["mark"], track["since"] = point, t
        if t - track["trail_t"] >= TRAIL_STEP - 1e-9:
            track["trail"] = (track["trail"] + [point])[-TRAIL:]
            track["trail_t"] = t
        still = t - track["since"]
        state = "moving"
        if still >= PARK_S or (still >= SLOT_PARK_S and self._in_slot(b.box)):
            state = "parked"
        elif still >= STOP_S:
            state = "stopped"
        return Vehicle(b.track_id, b.kind, b.box, state, still, list(track["trail"]), track["first"], t)

    def _in_slot(self, box) -> bool:
        # o duoc ve quanh than xe nen xet tam khung, khong xet canh day
        point = ((box[0] + box[2]) / 2, (box[1] + box[3]) / 2)
        return any(cv2.pointPolygonTest(polygon, point, False) >= 0 for polygon in self.slots)
