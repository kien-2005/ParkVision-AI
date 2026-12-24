"""Chay nhan dien tren video: python main.py"""
import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))

from inference import Classifier
from preprocessing import load_slots
from video_processor import process_video


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--video", default=str(ROOT.parent / "videos" / "parking.mp4"))
    parser.add_argument("--slots", default=str(ROOT / "configs" / "parking_slots.json"))
    parser.add_argument("--model", default=str(ROOT / "models" / "parking_cnn.pth"))
    parser.add_argument("--interval", type=float, default=2.0)
    args = parser.parse_args()
    try:
        records = process_video(args.video, load_slots(args.slots), Classifier(args.model),
                                ROOT / "outputs" / "result.mp4", ROOT / "outputs" / "status.json",
                                args.interval)
    except (RuntimeError, ValueError, FileNotFoundError) as error:
        raise SystemExit(f"Loi: {error}")
    print(f"Xong: {len(records)} lan doc, ket qua trong {ROOT / 'outputs'}")


if __name__ == "__main__":
    main()
