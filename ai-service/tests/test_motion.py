import numpy as np

from motion import Motion
from tracking import VehicleBox


def car(x, y=100, tid=1):
    return VehicleBox(tid, "car", (x, y - 40, x + 60, y), 0.9)


def run(m, times, x=lambda t: 0):
    out = None
    for t in times:
        out = m.update([car(x(t))], t)
    return out[0]


def test_moving_car():
    assert run(Motion(), range(10), x=lambda t: t * 30).state == "moving"


def test_stopped_then_parked():
    m = Motion()
    assert run(m, range(0, 4)).state == "stopped"
    assert run(m, range(4, 61)).state == "parked"


def test_parked_sooner_inside_slot():
    slot = np.array([[0, 0], [200, 0], [200, 200], [0, 200]], np.int32)
    assert run(Motion([slot]), range(0, 11)).state == "parked"


def test_jitter_is_still():
    assert run(Motion(), range(0, 5), x=lambda t: t % 2 * 3).state == "stopped"


def test_short_occlusion_keeps_clock_long_one_forgets():
    m = Motion()
    run(m, range(0, 4))
    m.update([], 6)
    assert m.update([car(0)], 8)[0].still_s == 8
    m.update([], 20)
    assert m.update([car(0)], 21)[0].still_s == 0


def test_trail_is_bounded():
    assert len(run(Motion(), [i / 25 for i in range(500)], x=lambda t: t * 100).trail) <= 50


def test_slot_drawn_around_the_body_still_counts():
    """O ve quanh than xe, ket thuc tren canh day khung xe."""
    slot = np.array([[0, 50], [60, 50], [60, 95], [0, 95]], np.int32)
    assert run(Motion([slot]), range(0, 11)).state == "parked"
