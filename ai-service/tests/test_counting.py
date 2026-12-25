import json

import pytest

from counting import Counter
from motion import Vehicle
from scene import Line, Scene, Zone, load_scene


def veh(x, y, state="moving", still=0, tid=1):
    return Vehicle(tid, "car", (x - 5, y - 10, x + 5, y), state, still, [], 0, 0)


LINE = Scene([Line("L1", (0, 50), (100, 50))], [])


def test_counts_each_direction_once_despite_jitter():
    c = Counter(LINE, 100, 100)
    events = sum((c.update([veh(50, y)], i) for i, y in enumerate([40, 60, 40, 60, 40])), [])
    assert [e["direction"] for e in events] == ["in", "out"]
    assert c.totals["L1"] == {"in": 1, "out": 1}


def test_passing_beside_the_line_is_not_counted():
    c = Counter(Scene([Line("L1", (0, 50), (30, 50))], []), 100, 100)
    c.update([veh(80, 40)], 0)
    assert c.update([veh(80, 60)], 1) == []


def test_violation_once_after_60s():
    c = Counter(Scene([], [Zone("Z1", [(0, 0), (100, 0), (100, 100), (0, 100)])]), 100, 100)
    assert c.update([veh(50, 50, "stopped", 59)], 59) == []
    assert c.update([veh(50, 50, "parked", 60)], 60)[0]["type"] == "violation"
    assert c.update([veh(50, 50, "parked", 61)], 61) == []


def test_bad_config_is_rejected(tmp_path):
    p = tmp_path / "s.json"
    p.write_text(json.dumps({"lines": [{"id": "L1", "a": [1, 1], "b": [1, 1]}]}))
    with pytest.raises(ValueError):
        load_scene(p)
    p.write_text(json.dumps({"zones": [{"id": "Z1", "polygon": [[1, 1], [2, 2]]}]}))
    with pytest.raises(ValueError):
        load_scene(p)
    p.write_text("{}")
    assert load_scene(p) == Scene([], [])
