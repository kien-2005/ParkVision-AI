"""So ket qua theo doi voi nhan OpenPK: python evaluate_tracks.py outputs/tracks.json"""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
GT_FILE = ROOT.parent / "OpenPK" / "annotations" / "tracks" / "suceava_tracks.json"
LARGE = 3  # % chieu cao khung hinh


def gt_boxes(tracks) -> dict:
    """Noi suy keyframe thanh khung tung frame: frame -> [(id, nhan, xyxy %)]."""
    frames = {}

    def add(frame, gt_id, label, x, y, w, h):
        frames.setdefault(frame, []).append((gt_id, label, (x, y, x + w, y + h)))

    for gt_id, track in enumerate(tracks):
        keys = track["keyframes"]
        for now, nxt in zip(keys, keys[1:] + [None]):
            a = [now[k] for k in "xywh"]
            if nxt is None or not now["enabled"]:
                add(now["frame"], gt_id, track["label"], *a)
                continue
            span = nxt["frame"] - now["frame"]
            for step in range(span):
                add(now["frame"] + step, gt_id, track["label"],
                    *(v + (nxt[k] - v) * step / span for v, k in zip(a, "xywh")))
    return frames


def iou(a, b) -> float:
    w = min(a[2], b[2]) - max(a[0], b[0])
    h = min(a[3], b[3]) - max(a[1], b[1])
    if w <= 0 or h <= 0:
        return 0.0
    inter = w * h
    return inter / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter)


def score(gt: dict, pred_frames: list, every: int = 25) -> dict:
    hits = n_pred = n_gt = large_hits = n_large = switches = right = 0
    last_id = {}
    for row in pred_frames:
        if row["frame"] % every:
            continue
        truth, preds = gt.get(row["frame"], []), row["vehicles"]
        n_pred += len(preds)
        n_gt += len(truth)
        n_large += sum(1 for _, _, b in truth if b[3] - b[1] >= LARGE)
        pairs = sorted(((iou(b, p["box"]), g, i) for g, (_, _, b) in enumerate(truth)
                        for i, p in enumerate(preds)), reverse=True)
        used_gt, used_pred = set(), set()
        for overlap, g, i in pairs:
            if overlap < 0.5 or g in used_gt or i in used_pred:
                continue
            used_gt.add(g)
            used_pred.add(i)
            gt_id, label, box = truth[g]
            hits += 1
            large_hits += box[3] - box[1] >= LARGE
            switches += gt_id in last_id and last_id[gt_id] != preds[i]["id"]
            last_id[gt_id] = preds[i]["id"]
            right += (label == "Parked Car") == (preds[i]["state"] != "moving")

    def ratio(a, b):
        return a / b if b else 0.0

    return {"precision": ratio(hits, n_pred), "recall": ratio(hits, n_gt),
            "recall_large": ratio(large_hits, n_large), "id_switches": switches,
            "motion_accuracy": ratio(right, hits)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("tracks", nargs="?", default=str(ROOT / "outputs" / "tracks.json"))
    parser.add_argument("--gt", default=str(GT_FILE))
    args = parser.parse_args()
    gt = gt_boxes(json.loads(Path(args.gt).read_text(encoding="utf-8")))
    pred = json.loads(Path(args.tracks).read_text(encoding="utf-8"))["frames"]
    for name, value in score(gt, pred).items():
        print(f"{name}: {value:.3f}" if isinstance(value, float) else f"{name}: {value}")


if __name__ == "__main__":
    main()
