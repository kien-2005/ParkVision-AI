from draw_slots import save_slots
from preprocessing import load_slots


def test_saves_percent_coordinates(tmp_path):
    p = tmp_path / "s.json"
    save_slots(p, [[(0, 0), (192, 0), (192, 108)]], 1920, 1080)
    slot = load_slots(p)[0]
    assert slot.id == "S01" and slot.polygon == [(0, 0), (10, 0), (10, 10)]
