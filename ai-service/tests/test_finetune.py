import cv2
import numpy as np
import torch

from model import ParkingCNN
from train import train


def test_starts_from_given_weights(tmp_path):
    for split in ("train", "val"):
        for name in ("empty", "occupied"):
            folder = tmp_path / split / name
            folder.mkdir(parents=True)
            cv2.imwrite(str(folder / "a.jpg"), np.zeros((64, 64, 3), np.uint8))
    base, out = tmp_path / "base.pth", tmp_path / "out.pth"
    model = ParkingCNN()
    with torch.no_grad():
        model.head[2].weight.fill_(0.25)
    torch.save(model.state_dict(), base)
    train(tmp_path, out, epochs=1, batch_size=2, init=base, lr=0.0)
    assert torch.all(torch.load(out, weights_only=True)["head.2.weight"] == 0.25)
