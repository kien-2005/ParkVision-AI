"""Cat anh o tu cac video Suceava khac (chi ngay 24/08, khac ngay quay video demo) theo nhan trong configs/finetune_labels.json."""
import json
import sys
from pathlib import Path

import cv2

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))

from prepare_data import clear_splits
from preprocessing import crop_slot, load_slots


def main():
    slots = load_slots(ROOT / "configs" / "parking_slots.json")
    config = json.loads((ROOT / "configs" / "finetune_labels.json").read_text(encoding="utf-8"))
    videos = ROOT.parent / "videos" / "extension_2026" / "suceava"
    clear_splits(ROOT / "data" / "finetune")
    count = 0
    for name, labels in config["videos"].items():
        split = "val" if name in config["val"] else "train"
        capture = cv2.VideoCapture(str(videos / f"suceava_{name}.mp4"))
        fps = capture.get(cv2.CAP_PROP_FPS)
        for second in (0, 2, 4):
            capture.set(cv2.CAP_PROP_POS_FRAMES, int(second * fps))
            ok, frame = capture.read()
            if not ok:
                raise SystemExit(f"Khong doc duoc {name} tai giay {second}")
            for number, slot in enumerate(slots, 1):
                if number in labels["skip"]:
                    continue
                folder = ROOT / "data" / "finetune" / split / ("occupied" if number in labels["occupied"] else "empty")
                folder.mkdir(parents=True, exist_ok=True)
                cv2.imwrite(str(folder / f"{name}_{second}_{slot.id}.jpg"), crop_slot(frame, slot))
                count += 1
    print(f"{count} anh")


if __name__ == "__main__":
    main()
