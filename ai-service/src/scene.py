"""Vach dem va vung cam do. Toa do la phan tram khung hinh (0..100)."""
import json
from dataclasses import dataclass
from pathlib import Path


@dataclass
class Line:
    id: str
    a: tuple[float, float]
    b: tuple[float, float]


@dataclass
class Zone:
    id: str
    polygon: list[tuple[float, float]]


@dataclass
class Scene:
    lines: list[Line]
    zones: list[Zone]


def load_scene(path) -> Scene:
    return parse_scene(json.loads(Path(path).read_text(encoding="utf-8")))


def choose_scene(remote: dict, local: Scene) -> Scene:
    """Vach/vung ve tren web duoc uu tien; chua ve gi thi giu tep cau hinh."""
    return parse_scene(remote) if remote.get("lines") or remote.get("zones") else local


def parse_scene(data: dict) -> Scene:
    lines = [Line(d["id"], tuple(d["a"]), tuple(d["b"])) for d in data.get("lines", [])]
    zones = [Zone(d["id"], [tuple(p) for p in d["polygon"]]) for d in data.get("zones", [])]
    for line in lines:
        if line.a == line.b:
            raise ValueError(f"vach {line.id}: hai dau trung nhau")
    for zone in zones:
        if len(zone.polygon) < 3:
            raise ValueError(f"vung {zone.id}: da giac can it nhat 3 diem")
    return Scene(lines, zones)
