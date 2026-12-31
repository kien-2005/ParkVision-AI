import json
from pathlib import Path

from evaluate_lots import score

CONFIGS = Path(__file__).resolve().parents[1] / "configs"


def test_score_counts_each_kind_of_mistake():
    truth = [{"time_s": 1, "slots": {"S01": 1, "S02": 0, "S03": 1}}]
    assert score([{"S01": 1, "S02": 1, "S03": 0}], truth) == {"total": 3, "correct": 1, "missed": 1, "false": 1}


def test_every_label_file_covers_every_slot_at_ten_times():
    files = sorted((CONFIGS / "eval").glob("*.json"))
    assert len(files) >= 3
    for file in files:
        lot = json.loads((CONFIGS / "lots" / file.name).read_text(encoding="utf-8"))
        truth = json.loads(file.read_text(encoding="utf-8"))
        assert len({sample["time_s"] for sample in truth}) == 10
        for sample in truth:
            assert set(sample["slots"]) == {slot["id"] for slot in lot["slots"]}
            assert set(sample["slots"].values()) <= {0, 1}
