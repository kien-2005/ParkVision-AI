import cv2
import numpy as np

from train import train


def test_learns_black_vs_white(tmp_path):
    for split in ("train", "val"):
        for name, value in (("empty", 0), ("occupied", 255)):
            folder = tmp_path / split / name
            folder.mkdir(parents=True)
            for i in range(8):
                cv2.imwrite(str(folder / f"{i}.jpg"), np.full((64, 64, 3), value, np.uint8))
    out = tmp_path / "m.pth"
    assert train(tmp_path, out, epochs=5, batch_size=4) == 1.0
    assert out.stat().st_size > 0
