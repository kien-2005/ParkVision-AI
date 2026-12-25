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
