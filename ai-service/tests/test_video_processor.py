import json

import cv2
import numpy as np
import pytest

from preprocessing import Slot
from video_processor import Smoother, process_video


class AlwaysOccupied:
    def predict(self, crops):
        return [(1, 1.0)] * len(crops)


def test_one_off_reading_ignored():
    s = Smoother(3)
    assert [s.update("A", x) for x in (0, 0, 1, 0)] == [0, 0, 0, 0]


def test_missing_video():
    with pytest.raises(FileNotFoundError, match="nope.mp4"):
        process_video("nope.mp4", [], None, "o.mp4", "o.json")


def test_process_short_video(tmp_path):
    video = tmp_path / "in.mp4"
    writer = cv2.VideoWriter(str(video), cv2.VideoWriter_fourcc(*"mp4v"), 10, (160, 120))
    for _ in range(10):
        writer.write(np.zeros((120, 160, 3), np.uint8))
    writer.release()
    out, status = tmp_path / "out.mp4", tmp_path / "s.json"
    slots = [Slot("S01", [(10, 10), (50, 10), (50, 50)])]
    records = process_video(video, slots, AlwaysOccupied(), out, status, interval_s=0.5)
    assert len(records) == 2 and records[0]["occupied"] == 1 and records[0]["empty"] == 0
    assert out.stat().st_size > 0 and json.loads(status.read_text()) == records
