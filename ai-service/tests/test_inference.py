import numpy as np
import pytest
import torch

from inference import Classifier
from model import ParkingCNN


def test_output_shape():
    assert ParkingCNN()(torch.zeros(2, 3, 64, 64)).shape == (2, 2)


def test_empty_model_file(tmp_path):
    p = tmp_path / "m.pth"
    p.touch()
    with pytest.raises(RuntimeError, match="chưa train"):
        Classifier(p)


def test_predict(tmp_path):
    p = tmp_path / "m.pth"
    torch.save(ParkingCNN().state_dict(), p)
    out = Classifier(p, "cpu").predict([np.zeros((64, 64, 3), np.uint8)] * 3)
    assert len(out) == 3 and all(label in (0, 1) and 0 <= c <= 1 for label, c in out)
