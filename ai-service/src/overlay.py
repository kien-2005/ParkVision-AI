"""Ve ket qua phan tich len khung hinh."""
import cv2
import numpy as np

from preprocessing import to_pixels
from video_processor import COLORS

STATE_COLORS = {"moving": (255, 200, 0), "stopped": (0, 200, 255), "parked": (200, 200, 200)}  # BGR
FONT = cv2.FONT_HERSHEY_SIMPLEX


def _text(frame, text, at, color, scale=0.45):
    (w, h), base = cv2.getTextSize(text, FONT, scale, 1)
    x, y = at
    cv2.rectangle(frame, (x - 2, y - h - 3), (x + w + 2, y + base), (0, 0, 0), -1)
    cv2.putText(frame, text, at, FONT, scale, color, 1, cv2.LINE_AA)


def draw(frame, result, slots, scene, totals) -> None:
    height, width = frame.shape[:2]

    def px(points):
        return np.array([(x * width / 100, y * height / 100) for x, y in points], np.int32)

    for slot in slots:
        if slot.id in result.slot_states:
            cv2.polylines(frame, [to_pixels(slot, width, height)], True,
                          COLORS[result.slot_states[slot.id]], 2)
    for zone in scene.zones:
        cv2.polylines(frame, [px(zone.polygon)], True, (0, 0, 255), 2)
    for line in scene.lines:
        a, b = px([line.a, line.b]).tolist()
        cv2.line(frame, a, b, (0, 255, 255), 2)
    for v in result.vehicles:
        x1, y1, x2, y2 = map(int, v.box)
        color = STATE_COLORS[v.state]
        cv2.rectangle(frame, (x1, y1), (x2, y2), color, 1)
        if len(v.trail) > 1 and v.state == "moving":
            cv2.polylines(frame, [np.array(v.trail, np.int32)], False, color, 2)
        _text(frame, f"#{v.track_id} {v.kind} {v.state}", (x1, y1 - 3), color)
    for line in scene.lines:  # ve sau cung de khong bi nhan xe de len
        x, y = px([line.a]).tolist()[0]
        count = totals[line.id]
        _text(frame, f"{line.id} vao {count['in']} ra {count['out']}", (x, y - 8), (0, 255, 255), 0.7)
    empty = sum(1 for s in result.slot_states.values() if s == 0)
    free = f"  O trong: {empty}/{len(result.slot_states)}" if result.slot_states else ""
    _text(frame, f"Xe: {len(result.vehicles)}{free}", (10, 90), (255, 255, 255), 0.8)
