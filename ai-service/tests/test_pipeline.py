import numpy as np

from pipeline import Pipeline
from preprocessing import Slot
from scene import Line, Scene
from tracking import VehicleBox


class FakeTracker:
    def __init__(self):
        self.y = 30

    def update(self, frame):
        self.y += 40
        return [VehicleBox(1, "car", (40, self.y - 10, 60, self.y), 0.9)]

    def reset(self):
        self.y = 30


class FakeClassifier:
    def predict(self, crops):
        return [(1, 0.9)] * len(crops)


def test_counts_slots_and_resets_between_loops():
    p = Pipeline(FakeTracker(), [Slot("S1", [(0, 0), (10, 0), (10, 10)])], FakeClassifier(),
                 Scene([Line("L1", (0, 90), (100, 90))], []), 100, 100)
    frame = np.zeros((100, 100, 3), np.uint8)
    first = p.process(frame, 0)
    second = p.process(frame, 0.04)
    assert first.slot_states == {"S1": 1}
    assert second.events[0]["type"] == "crossing"
    p.reset()
    assert p.process(frame, 0).events == [] and p.counter.totals["L1"] == {"in": 0, "out": 0}


def test_runs_without_slots_or_lines():
    p = Pipeline(FakeTracker(), [], None, Scene([], []), 100, 100)
    assert p.process(np.zeros((100, 100, 3), np.uint8), 0).slot_states == {}
