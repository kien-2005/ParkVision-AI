"""Train ParkingCNN tren data_dir/{train,val}/{empty,occupied}/*.jpg."""
import argparse
import random
import sys
from pathlib import Path

import cv2
import torch
from torch import nn
from torch.utils.data import DataLoader, Dataset

sys.path.insert(0, str(Path(__file__).resolve().parent / "src"))

from inference import to_tensor
from model import ParkingCNN

CLASSES = ("empty", "occupied")


class Patches(Dataset):
    def __init__(self, folder: Path, augment: bool = False):
        self.items = [(p, label) for label, name in enumerate(CLASSES)
                      for p in sorted((folder / name).rglob("*.jpg"))]
        if not self.items:
            raise ValueError(f"Khong co anh trong {folder}/{{empty,occupied}}")
        self.augment = augment

    def __len__(self):
        return len(self.items)

    def __getitem__(self, index):
        path, label = self.items[index]
        image = cv2.imread(str(path))
        if image is None:
            raise ValueError(f"Khong doc duoc anh {path}")
        x = to_tensor([cv2.resize(image, (64, 64))])[0]
        if self.augment:
            if random.random() < 0.5:
                x = x.flip(2)
            x = (x * random.uniform(0.7, 1.3)).clamp(0, 1)
        return x, label


def train(data_dir, out_path, epochs: int = 10, batch_size: int = 64,
          init=None, lr: float = 1e-3) -> float:
    torch.manual_seed(0)
    random.seed(0)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    train_loader = DataLoader(Patches(Path(data_dir) / "train", augment=True), batch_size, shuffle=True)
    val_loader = DataLoader(Patches(Path(data_dir) / "val"), batch_size)
    model = ParkingCNN().to(device)
    if init:
        model.load_state_dict(torch.load(init, map_location=device, weights_only=True))
    optimizer = torch.optim.Adam(model.parameters(), lr=lr)
    loss_fn = nn.CrossEntropyLoss()
    best = -1.0
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    for epoch in range(1, epochs + 1):
        model.train()
        for x, y in train_loader:
            optimizer.zero_grad()
            loss_fn(model(x.to(device)), y.to(device)).backward()
            optimizer.step()
        model.eval()
        with torch.no_grad():
            correct = sum((model(x.to(device)).argmax(1).cpu() == y).sum().item() for x, y in val_loader)
        accuracy = correct / len(val_loader.dataset)
        print(f"epoch {epoch}/{epochs}: val accuracy {accuracy:.4f}")
        if accuracy > best:
            best = accuracy
            torch.save(model.state_dict(), out_path)
    return best


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", default="data")
    parser.add_argument("--out", default="models/parking_cnn.pth")
    parser.add_argument("--epochs", type=int, default=10)
    parser.add_argument("--init", help="trong so co san de tinh chinh")
    parser.add_argument("--lr", type=float, default=1e-3)
    args = parser.parse_args()
    print(f"best val accuracy: {train(args.data, args.out, args.epochs, init=args.init, lr=args.lr):.4f}")
