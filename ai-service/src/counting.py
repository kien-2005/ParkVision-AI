"""Dem xe qua vach va phat hien xe dung trong vung cam do."""
import cv2
import numpy as np

from motion import Vehicle, anchor
from scene import Scene

VIOLATION_S = 60


def _cross(a, b, p) -> float:
    return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])


class Counter:
    def __init__(self, scene: Scene, width: int, height: int):
        def px(p):
            return p[0] * width / 100, p[1] * height / 100

        self.lines = [(line.id, px(line.a), px(line.b)) for line in scene.lines]
        self.zones = [(z.id, np.array([px(p) for p in z.polygon], np.float32)) for z in scene.zones]
        self.totals = {line.id: {"in": 0, "out": 0} for line in scene.lines}
        self.last = {}     # track_id -> diem neo lan truoc
        self.done = set()  # (track_id, vach/vung, chieu) da tinh

    def update(self, vehicles: list[Vehicle], t: float) -> list[dict]:
        events = []
        for v in vehicles:
            point, before = anchor(v.box), self.last.get(v.track_id)
            self.last[v.track_id] = point
            base = {"track_id": v.track_id, "kind": v.kind, "time_s": round(t, 2)}
            for line_id, a, b in self.lines:
                if before is None:
                    break
                side, old = _cross(a, b, point) > 0, _cross(a, b, before) > 0
                # hai doan cat nhau: moi doan co hai dau nam hai phia cua doan kia
                if side == old or (_cross(before, point, a) > 0) == (_cross(before, point, b) > 0):
                    continue
                direction = "in" if side else "out"
                if (v.track_id, line_id, direction) not in self.done:
                    self.done.add((v.track_id, line_id, direction))
                    self.totals[line_id][direction] += 1
                    events.append({"type": "crossing", "line": line_id, "direction": direction, **base})
            for zone_id, polygon in self.zones:
                if (v.still_s >= VIOLATION_S and (v.track_id, zone_id) not in self.done
                        and cv2.pointPolygonTest(polygon, point, False) >= 0):
                    self.done.add((v.track_id, zone_id))
                    events.append({"type": "violation", "zone": zone_id, **base})
        return events
