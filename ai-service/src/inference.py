"""Nap model va du doan trang thai cac anh o do."""
from pathlib import Path

import numpy as np
import torch

from model import ParkingCNN


def to_tensor(crops: list[np.ndarray]) -> torch.Tensor:
    """Anh BGR 64x64 -> tensor (N,3,64,64) RGB, 0..1. Train va suy luan dung chung."""
    batch = np.stack(crops)[..., ::-1].transpose(0, 3, 1, 2)
    return torch.from_numpy(batch.copy()).float() / 255


class Classifier:
    def __init__(self, model_path: str, device: str | None = None):
        path = Path(model_path)
        if not path.is_file() or path.stat().st_size == 0:
            raise RuntimeError(f"Model chưa train: {path} không có hoặc rỗng, hãy chạy train.py")
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        self.model = ParkingCNN()
        self.model.load_state_dict(torch.load(path, map_location=self.device, weights_only=True))
        self.model.to(self.device).eval()

    @torch.no_grad()
    def predict(self, crops: list[np.ndarray], batch_size: int = 64) -> list[tuple[int, float]]:
        results = []
        for start in range(0, len(crops), batch_size):
            batch = to_tensor(crops[start:start + batch_size]).to(self.device)
            confidence, label = self.model(batch).softmax(1).max(1)
            results += list(zip(label.tolist(), confidence.tolist()))
        return results
