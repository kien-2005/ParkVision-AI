from types import SimpleNamespace as NS

import torch

from tracking import boxes_from_result


def test_converts_tracked_vehicles():
    boxes = NS(id=torch.tensor([7.]), cls=torch.tensor([5.]), conf=torch.tensor([0.9]),
               xyxy=torch.tensor([[1., 2., 3., 4.]]))
    [v] = boxes_from_result(NS(boxes=boxes))
    assert (v.track_id, v.kind, v.box) == (7, "bus", (1, 2, 3, 4))


def test_no_ids_means_no_vehicles():
    assert boxes_from_result(NS(boxes=NS(id=None))) == []


def test_one_vehicle_one_box_and_ids_survive_five_seconds():
    from types import SimpleNamespace as NS


    from tracking import Tracker

    seen = {}

    def track(frame, **kwargs):
        seen.update(kwargs)
        return [NS(boxes=NS(id=None))]

    tracker = Tracker.__new__(Tracker)
    tracker.model, tracker.imgsz, tracker.device = NS(track=track), 1280, None
    tracker.update(None)
    assert seen["agnostic_nms"] is True  # mot xe khong duoc vua la car vua la truck
    with open(seen["tracker"], encoding="utf-8") as f:
        buffer = next(line for line in f if line.startswith("track_buffer:"))
    assert int(buffer.split()[1]) >= 125  # 5 giay o 25 fps
