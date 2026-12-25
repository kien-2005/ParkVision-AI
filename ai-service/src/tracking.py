"""Phat hien xe bang YOLO va theo doi bang ByteTrack."""
from dataclasses import dataclass
from pathlib import Path

TRACKER = str(Path(__file__).resolve().parent / "bytetrack.yaml")
KINDS = {2: "car", 3: "motorcycle", 5: "bus", 7: "truck"}  # ma lop COCO
WEIGHTS = str(Path(__file__).resolve().parent.parent / "models" / "yolo11n.pt")


@dataclass
class VehicleBox:
    track_id: int
    kind: str
    box: tuple[float, float, float, float]  # x1, y1, x2, y2 theo pixel
    conf: float


def boxes_from_result(result) -> list[VehicleBox]:
    boxes = result.boxes
    if boxes.id is None:  # khung khong co xe nao duoc gan ID
        return []
    return [VehicleBox(int(i), KINDS[int(c)], tuple(xyxy), conf)
            for i, c, xyxy, conf in zip(boxes.id.tolist(), boxes.cls.tolist(),
                                        boxes.xyxy.tolist(), boxes.conf.tolist())]


class Tracker:
    def __init__(self, weights: str = WEIGHTS, imgsz: int = 1280, device=None):
        self.weights, self.imgsz, self.device = str(weights), imgsz, device
        self.reset()

    def reset(self):
        """Quen moi ID, dung khi video quay lai tu dau."""
        from ultralytics import YOLO, settings

        settings.update({"sync": False})  # khong gui so lieu su dung ra ngoai
        self.model = YOLO(self.weights)

    def update(self, frame) -> list[VehicleBox]:
        result = self.model.track(frame, persist=True, tracker=TRACKER, agnostic_nms=True, classes=list(KINDS),
                                  imgsz=self.imgsz, device=self.device, verbose=False)[0]
        return boxes_from_result(result)
