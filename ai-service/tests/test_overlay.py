import numpy as np

from motion import Vehicle
from overlay import draw
from pipeline import FrameResult
from scene import Line, Scene

SCENE = Scene([Line("L1", (10, 50), (90, 50))], [])
TOTALS = {"L1": {"in": 29, "out": 15}}


def render(vehicles):
    frame = np.full((400, 600, 3), 128, np.uint8)
    draw(frame, FrameResult(vehicles, [], {}), [], SCENE, TOTALS)
    return frame


def test_text_sits_on_a_solid_background():
    frame = render([])
    label = frame[176:192, 62:200]  # nhan cua vach, ngay tren dau vach
    black = np.all(label == 0, axis=2)
    assert black.mean() > 0.5


def test_count_label_stays_on_top_of_vehicles():
    car = Vehicle(1, "car", (60, 190, 250, 260), "stopped", 5)
    assert np.array_equal(render([car])[176:192, 62:200], render([])[176:192, 62:200])


def test_no_slot_counter_on_cameras_without_slots(monkeypatch):
    import overlay

    texts = []
    monkeypatch.setattr(overlay, "_text", lambda frame, text, *a, **k: texts.append(text))
    render([])
    assert "Xe: 0" in texts and not any("O trong" in t for t in texts)
