"""Ghep theo doi xe, trang thai, dem va o do cho tung khung hinh."""
from dataclasses import dataclass

from counting import Counter
from motion import Motion, Vehicle
from preprocessing import Slot, crop_slot, to_pixels
from scene import Scene
from video_processor import Smoother


@dataclass
class FrameResult:
    vehicles: list[Vehicle]
    events: list[dict]
    slot_states: dict[str, int]


class Pipeline:
    def __init__(self, tracker, slots: list[Slot], classifier, scene: Scene,
                 width: int, height: int, slot_interval_s: float = 2.0):
        self.tracker, self.slots, self.classifier, self.scene = tracker, slots, classifier, scene
        self.size = (width, height)
        self.interval = slot_interval_s
        self._new_run()

    def _new_run(self):
        self.motion = Motion([to_pixels(s, *self.size) for s in self.slots])
        self.counter = Counter(self.scene, *self.size)
        self.smoother = Smoother()
        self.states, self.next_read = {}, 0.0

    def reset(self):
        """Video quay lai tu dau: quen ID, quy dao va so dem."""
        self.tracker.reset()
        self._new_run()

    def process(self, frame, t: float) -> FrameResult:
        if self.slots and t >= self.next_read - 1e-9:
            predictions = self.classifier.predict([crop_slot(frame, s) for s in self.slots])
            self.states = {s.id: self.smoother.update(s.id, label)
                           for s, (label, _) in zip(self.slots, predictions)}
            self.next_read = t + self.interval
        vehicles = self.motion.update(self.tracker.update(frame), t)
        return FrameResult(vehicles, self.counter.update(vehicles, t), self.states)
