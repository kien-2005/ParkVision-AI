"""Do theo doi xe tren tung video: khung/giay va so voi vet xe cua OpenPK, kem doan video minh hoa.

    python evaluate_videos.py                      # 120 giay dau moi video
    python evaluate_videos.py --only deva --seconds 30
"""
import argparse
import gzip
import json
import time
from pathlib import Path
from types import SimpleNamespace
from typing import NamedTuple

import cv2

from evaluate_tracks import gt_boxes, score
from track import open_pipeline, vehicle_row  # dua src/ vao sys.path
from overlay import draw

ROOT = Path(__file__).resolve().parent
VIDEOS_DIR = ROOT.parent / "videos"
TRACKS_DIR = ROOT.parent / "OpenPK" / "annotations" / "tracks"
LABEL_FPS = 25  # nhan OpenPK danh so khung theo 25 khung/giay, ke ca voi video quay cham hon


class Video(NamedTuple):
    name: str
    file: str
    tracks: str
    checked_by_human: bool


def _extension(scene: str, seq: str = "seq01") -> str:
    return f"extension_2026/{scene}/{scene}_{seq}.mp4"


VIDEOS = [
    Video("suceava", _extension("suceava"), "suceava_tracks.json", True),
    Video("baia_mare", _extension("baia_mare"), "baia_mare_live_tracks.json", False),
    Video("bacau", _extension("bacau"), "bacau_live_tracks.json.gz", False),
    Video("deva", _extension("deva"), "deva_live_tracks.json", False),
    Video("vaslui", _extension("vaslui"), "vaslui_live_tracks.json.gz", False),
    # OpenPK chi co vet xe cho seq02 cua Targu Mures
    Video("targu_mures", _extension("targu_mures", "seq02"), "targu_mures_live_tracks.json", False),
]


def load_tracks(path) -> list:
    path = Path(path)
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8") as file:
        return json.load(file)


def table(rows) -> str:
    lines = ["| Video | Nhãn đối chiếu | Số khung | Khung/giây | Recall | Precision | Đổi ID | Chạy/đứng |",
             "|---|---|---|---|---|---|---|---|"]
    for name, checked, frames, fps, r in rows:
        source = "người kiểm" if checked else "máy (OpenPK)"
        lines.append(f"| {name} | {source} | {frames} | {fps:.1f} | {r['recall']:.3f} | {r['precision']:.3f} "
                     f"| {r['id_switches']} | {r['motion_accuracy']:.3f} |")
    return "\n".join(lines)


def on_label_timeline(rows: list, fps: float) -> list:
    """Moi giay lay mot khung va doi so khung cua video sang so khung cua nhan."""
    picked = []
    for second in range(len(rows)):
        index = round(second * fps)
        if index >= len(rows):
            break
        picked.append({**rows[index], "frame": second * LABEL_FPS})
    return picked


def run(video: Video, seconds: float, clip_seconds: float, out: Path):
    """Thoi gian chi tinh doc khung va phan tich, khong tinh ve va ghi video minh hoa."""
    scene = ROOT / "configs" / ("scene.json" if video.name == "suceava" else f"scenes/{video.name}.json")
    capture, fps, size, pipeline = open_pipeline(SimpleNamespace(
        video=str(VIDEOS_DIR / video.file), weights=str(ROOT / "models" / "yolo11n.pt"), slots=None,
        scene=str(scene), model=None))
    writer = cv2.VideoWriter(str(out / f"{video.name}.mp4"), cv2.VideoWriter_fourcc(*"mp4v"), fps, size)
    frames, spent = [], 0.0
    for index in range(int(seconds * fps)):
        began = time.perf_counter()
        ok, frame = capture.read()
        if not ok:
            break
        result = pipeline.process(frame, index / fps)
        if index:  # khung dau con nap model
            spent += time.perf_counter() - began
        frames.append({"frame": index, "vehicles": [vehicle_row(v, *size) for v in result.vehicles]})
        if index < clip_seconds * fps:
            draw(frame, result, pipeline.slots, pipeline.scene, pipeline.counter.totals)
            writer.write(frame)
    capture.release()
    writer.release()
    truth = gt_boxes(load_tracks(TRACKS_DIR / video.tracks))
    return len(frames), (len(frames) - 1) / spent, score(truth, on_label_timeline(frames, fps), every=1)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--seconds", type=float, default=120)
    parser.add_argument("--clip-seconds", type=float, default=20)
    parser.add_argument("--only", help="ten mot video")
    args = parser.parse_args()
    out = ROOT / "outputs" / "demo"
    out.mkdir(parents=True, exist_ok=True)
    rows = []
    for video in VIDEOS:
        if args.only in (None, video.name):
            frames, fps, result = run(video, args.seconds, args.clip_seconds, out)
            rows.append((video.name, video.checked_by_human, frames, fps, result))
            print(table(rows[-1:]).splitlines()[-1], flush=True)
    (out / "results.md").write_text(table(rows) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
