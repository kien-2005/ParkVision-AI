"""So outputs/status.json voi nhan gan tay configs/eval_labels.json."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def evaluate(pred: list[dict], truth: list[dict]) -> float:
    """Ti le dung tren cac cap o-thoi diem co trong truth."""
    correct = total = 0
    for sample in truth:
        # trang thai tai thoi diem t la lan doc gan nhat truoc t
        record = [r for r in pred if r["time_s"] <= sample["time_s"]][-1]
        for slot_id, label in sample["slots"].items():
            correct += record["slots"].get(slot_id) == label
            total += 1
    if not total:
        raise ValueError("Chua co nhan nao de danh gia")
    return correct / total


if __name__ == "__main__":
    load = lambda p: json.loads((ROOT / p).read_text(encoding="utf-8"))
    print(f"accuracy: {evaluate(load('outputs/status.json'), load('configs/eval_labels.json')):.4f}")
