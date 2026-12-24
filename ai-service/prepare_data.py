"""Sap CNRPark-EXT thanh data/{train,val}/{empty,occupied}, chia theo camera (hard link)."""
import os
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def clear_splits(out) -> None:
    """Xoa train/ va val/ cu de anh cua lan chay truoc khong lan vao."""
    for split in ("train", "val"):
        shutil.rmtree(Path(out) / split, ignore_errors=True)


def prepare(labels, patches, out, val_cameras: set[str]) -> dict[str, int]:
    clear_splits(out)
    counts = {"train": 0, "val": 0}
    for line in Path(labels).read_text(encoding="utf-8").splitlines():
        relative, label = line.split()
        source = Path(patches) / relative
        split = "val" if source.parent.name in val_cameras else "train"
        target = Path(out) / split / ("empty", "occupied")[int(label)] / source.name
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists():
            os.link(source, target)
        counts[split] += 1
    return counts


if __name__ == "__main__":
    raw = ROOT / "data" / "raw"
    print(prepare(raw / "splits/splits/CNRPark-EXT/all.txt", raw / "patches/PATCHES",
                  ROOT / "data", val_cameras={"camera5", "camera9"}))
