"""Chay nhan dien tren video: python main.py"""
import argparse
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))

from inference import Classifier
from preprocessing import load_slots
from publisher import fetch_slots, publish
from video_processor import process_video


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--video", default=str(ROOT.parent / "videos" / "parking.mp4"))
    parser.add_argument("--slots", help="tep cau hinh o; mac dinh: lay tu --server, neu khong co thi configs/parking_slots.json")
    parser.add_argument("--model", default=str(ROOT / "models" / "parking_cnn.pth"))
    parser.add_argument("--interval", type=float, default=2.0)
    parser.add_argument("--server", help="vi du http://localhost:8080; chay theo toc do that")
    parser.add_argument("--camera", type=int, default=1)
    args = parser.parse_args()
    on_record = key = None
    if args.server:
        key = os.environ.get("INGEST_KEY")
        if not key:
            raise SystemExit("Loi: can bien moi truong INGEST_KEY")
        start = time.monotonic()

        def on_record(record):
            # video doc nhanh hon thoi gian that nen phai cho cho kip
            time.sleep(max(0.0, record["time_s"] - (time.monotonic() - start)))
            publish(args.server, args.camera, key, record["slots"])
    try:
        if args.server and not args.slots:
            slots = fetch_slots(args.server, args.camera, key)  # o da ve tren web
        else:
            slots = load_slots(args.slots or str(ROOT / "configs" / "parking_slots.json"))
        records = process_video(args.video, slots, Classifier(args.model),
                                ROOT / "outputs" / "result.mp4", ROOT / "outputs" / "status.json",
                                args.interval, on_record=on_record)
    except (RuntimeError, ValueError, OSError) as error:
        raise SystemExit(f"Loi: {error}")
    print(f"Xong: {len(records)} lan doc, ket qua trong {ROOT / 'outputs'}")


if __name__ == "__main__":
    main()
