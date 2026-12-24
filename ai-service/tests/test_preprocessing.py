import numpy as np
import pytest

from preprocessing import Slot, crop_slot, load_slots


def test_empty_slots_rejected(tmp_path):
    p = tmp_path / "s.json"
    p.write_text('{"slots": []}')
    with pytest.raises(ValueError, match="slot"):
        load_slots(p)


def test_short_polygon_names_slot(tmp_path):
    p = tmp_path / "s.json"
    p.write_text('{"slots":[{"id":"A1","polygon":[[0,0],[1,1]]}]}')
    with pytest.raises(ValueError, match="A1"):
        load_slots(p)


def test_crop_clamps_out_of_frame():
    frame = np.full((100, 200, 3), 255, np.uint8)
    out = crop_slot(frame, Slot("A1", [(-10, -10), (50, -10), (50, 50), (-10, 50)]))
    assert out.shape == (64, 64, 3) and out.mean() == 255
