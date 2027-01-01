"""Cap nhat o do cua nhieu bai cung luc: python live_lots.py --server http://127.0.0.1:8080

Tu lay danh sach camera va "Nguon video" da nhap tren web: tep trong thu muc videos/ hoac dia chi rtsp/http.

Dung YOLO (o co khung xe thi tinh la co xe) vi CNN chi duoc train tren bai Penny."""
import argparse
import ipaddress
import json
import os
import socket
import sys
import threading
import time
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))

from preprocessing import to_pixels
from publisher import fetch_slots, publish
from video_processor import Smoother

VEHICLES = [2, 3, 5, 7]  # car, motorcycle, bus, truck (COCO)
STREAMS = ("rtsp", "rtsps", "http", "https")
ANGLES = (0, 30, 60)  # xe do xien nhin tu tren cao thi YOLO bo sot, nen xoay anh roi nhan dien them


def frame_index(elapsed_s: float, fps: float, count: int) -> int:
    """Khung hinh ung voi thoi gian da troi qua, het video thi quay lai dau."""
    return int(elapsed_s * fps) % count


def occupied(polygon, boxes) -> int:
    """1 neu co khung xe phu tam o. Khung to qua 2 lan o la nhan nham."""
    points = np.asarray(polygon, dtype=float)
    centre, (width, height) = points.mean(0), points.max(0) - points.min(0)
    return int(any(x0 <= centre[0] <= x1 and y0 <= centre[1] <= y1 and (x1 - x0) * (y1 - y0) <= 2 * width * height
                   for x0, y0, x1, y1 in boxes))


def read_lot(slots, boxes, size, smoother) -> dict[str, int]:
    return {slot.id: smoother.update(slot.id, occupied(to_pixels(slot, *size), boxes)) for slot in slots}


def detect(model, frame, slots) -> list:
    """Chi do vung quanh cac o de xe o xa van du lon."""
    height, width = frame.shape[:2]
    points = np.concatenate([to_pixels(slot, width, height) for slot in slots])
    x0, y0 = np.maximum(points.min(0) - 60, 0)
    x1, y1 = np.minimum(points.max(0) + 60, (width, height))
    crop = frame[y0:y1, x0:x1]
    return [[left + x0, top + y0, right + x0, bottom + y0]
            for angle in ANGLES for left, top, right, bottom in detect_turned(model, crop, angle)]


def detect_turned(model, image, angle: float) -> list:
    """Nhan dien tren anh da xoay, roi dua tam khung ve anh goc va giu nguyen kich thuoc khung."""
    height, width = image.shape[:2]
    matrix = cv2.getRotationMatrix2D((width / 2, height / 2), angle, 1)
    cos, sin = abs(matrix[0, 0]), abs(matrix[0, 1])
    size = (int(width * cos + height * sin), int(width * sin + height * cos))
    matrix[:, 2] += ((size[0] - width) / 2, (size[1] - height) / 2)
    turned = cv2.warpAffine(image, matrix, size) if angle else image
    result = model(turned, imgsz=1280, conf=0.2, classes=VEHICLES, verbose=False)[0]
    back = cv2.invertAffineTransform(matrix)
    boxes = []
    for left, top, right, bottom in result.boxes.xyxy.cpu().numpy():
        x, y = back @ ((left + right) / 2, (top + bottom) / 2, 1)
        half_w, half_h = (right - left) / 2, (bottom - top) / 2
        boxes.append([x - half_w, y - half_h, x + half_w, y + half_h])
    return boxes


def resolve_source(source: str, root: Path) -> str | None:
    """Chu bai tu nhap nguon nen chi nhan: tep trong videos/, hoac luong khong tro ve chinh may nay."""
    source = source.strip()
    if "://" in source:
        url = urlsplit(source)
        if url.scheme not in STREAMS or not url.hostname:
            return None
        try:
            addresses = {info[4][0] for info in socket.getaddrinfo(url.hostname, None)}
        except OSError:
            return source  # chua phan giai duoc ten: de OpenCV thu lai sau
        for address in addresses:
            ip = ipaddress.ip_address(address.split("%")[0])
            if ip.is_loopback or ip.is_link_local or ip.is_unspecified:
                return None
        return source
    path = (root / source).resolve()
    return str(path) if source and path.is_relative_to((root / "videos").resolve()) and path.is_file() else None


class VideoFile:
    """Tep video chay vong theo dong ho, nhu mot camera dang quay."""

    def __init__(self, path: str):
        self.capture = cv2.VideoCapture(path)
        self.fps = self.capture.get(cv2.CAP_PROP_FPS) or 25
        self.count = int(self.capture.get(cv2.CAP_PROP_FRAME_COUNT))
        self.start = time.monotonic()

    def read(self):
        if self.count <= 0:
            return None
        self.capture.set(cv2.CAP_PROP_POS_FRAMES, frame_index(time.monotonic() - self.start, self.fps, self.count))
        ok, frame = self.capture.read()
        return frame if ok else None

    def close(self):
        self.capture.release()


class Stream:
    """Camera that: mot luong rieng doc lien tuc va giu khung moi nhat; mat ket noi thi noi lai."""

    def __init__(self, url: str):
        self.url, self.frame, self.stopped = url, None, threading.Event()
        threading.Thread(target=self._run, daemon=True).start()

    def _run(self):
        while not self.stopped.is_set():
            capture = cv2.VideoCapture(self.url)
            while not self.stopped.is_set():
                ok, frame = capture.read()
                if not ok:
                    break
                self.frame = frame
            capture.release()
            self.frame = None  # khong giu hinh cu khi da mat tin hieu
            self.stopped.wait(5)

    def read(self):
        return self.frame

    def close(self):
        self.stopped.set()


def open_source(source: str):
    resolved = resolve_source(source, ROOT.parent)
    if resolved is None:
        return None
    return Stream(resolved) if "://" in resolved else VideoFile(resolved)


def sync(running: dict, sources: dict[int, str], opener=open_source) -> None:
    """running: ma camera -> (nguon, doi tuong doc hoac None, bo lam muot)."""
    for camera in list(running):
        source, reader, _ = running[camera]
        if sources.get(camera) != source:
            if reader:
                reader.close()
            del running[camera]
    for camera, source in sources.items():
        if camera not in running:
            reader = opener(source)
            if reader is None:
                print(f"Camera {camera}: khong dung duoc nguon (can tep trong videos/ hoac rtsp/http): {source}")
            running[camera] = (source, reader, Smoother())


def fetch_sources(base_url: str, key: str) -> dict[int, str]:
    request = urllib.request.Request(f"{base_url.rstrip('/')}/api/ingest/cameras", headers={"X-Ingest-Key": key})
    with urllib.request.urlopen(request, timeout=10) as response:
        return {item["id"]: item["sourceUrl"] for item in json.load(response)}


def publish_frame(base_url: str, camera: int, key: str, frame, slots, readings: dict[str, int]) -> None:
    """Anh kem vien o (xanh: trong, do: co xe) de trang Camera truc tiep co hinh."""
    picture = frame.copy()
    height, width = picture.shape[:2]
    for slot in slots:
        colour = (0, 0, 220) if readings.get(slot.id) else (0, 180, 0)
        cv2.polylines(picture, [to_pixels(slot, width, height)], True, colour, 2)
    if width > 960:
        picture = cv2.resize(picture, (960, height * 960 // width))
    jpg = cv2.imencode(".jpg", picture, [cv2.IMWRITE_JPEG_QUALITY, 75])[1].tobytes()
    request = urllib.request.Request(f"{base_url.rstrip('/')}/api/ingest/cameras/{camera}/frame", data=jpg,
                                     headers={"Content-Type": "image/jpeg", "X-Ingest-Key": key}, method="PUT")
    try:
        urllib.request.urlopen(request, timeout=5).close()
    except OSError as error:
        print(f"Camera {camera}: khong gui duoc hinh: {error}")


def send_once(done: set, mark: tuple, send) -> None:
    """Goi send cho toi khi thanh cong mot lan voi moi (camera, nguon)."""
    if mark in done:
        return
    try:
        send()
    except OSError as error:
        print(f"Camera {mark[0]}: khong gui duoc anh nen: {error}")
    else:
        done.add(mark)


def publish_snapshot(base_url: str, camera: int, key: str, frame) -> None:
    """Anh sach (khong ve o) de trang ve o co nen; backend giu anh da co."""
    height, width = frame.shape[:2]
    if width > 1280:
        frame = cv2.resize(frame, (1280, height * 1280 // width))
    jpg = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 85])[1].tobytes()
    request = urllib.request.Request(f"{base_url.rstrip('/')}/api/ingest/cameras/{camera}/snapshot", data=jpg,
                                     headers={"Content-Type": "image/jpeg", "X-Ingest-Key": key}, method="PUT")
    urllib.request.urlopen(request, timeout=5).close()


def ids(text: str) -> set[int]:
    return {int(part) for part in text.split(",") if part.strip()}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--server", default="http://127.0.0.1:8080")
    parser.add_argument("--skip", default="", type=ids, help="ma camera do chuong trinh khac dem, vd 1")
    parser.add_argument("--no-frames", default="", type=ids, help="ma camera da co service.py gui hinh, vd 1,2,3,4")
    parser.add_argument("--interval", type=float, default=2.0)
    args = parser.parse_args()
    key = os.environ.get("INGEST_KEY")
    if not key:
        raise SystemExit("Loi: can bien moi truong INGEST_KEY")

    from ultralytics import YOLO

    model = YOLO(str(ROOT / "models" / "yolo11n.pt"))
    running = {}
    pictured = set()
    while True:
        began = time.monotonic()
        try:
            sources = fetch_sources(args.server, key)  # camera them tren web co hieu luc ngay
            sync(running, {camera: source for camera, source in sources.items() if camera not in args.skip})
        except (OSError, ValueError) as error:
            print(f"Khong lay duoc danh sach camera: {error}")
        for camera, (source, reader, smoother) in list(running.items()):
            frame = reader.read() if reader else None
            if frame is None:
                continue
            send_once(pictured, (camera, source), lambda: publish_snapshot(args.server, camera, key, frame))
            try:
                slots = fetch_slots(args.server, camera, key)  # o sua tren web co hieu luc ngay
            except ValueError:
                slots = []  # chua ve o: chi gui hinh
            except OSError as error:
                print(f"Camera {camera}: {error}")
                continue
            readings = {}
            if slots:
                boxes = detect(model, frame, slots)
                readings = read_lot(slots, boxes, (frame.shape[1], frame.shape[0]), smoother)
                publish(args.server, camera, key, readings)
            if camera not in args.no_frames:
                publish_frame(args.server, camera, key, frame, slots, readings)
        time.sleep(max(0.0, args.interval - (time.monotonic() - began)))


if __name__ == "__main__":
    main()
