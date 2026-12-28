"""Xem ket qua phan tich truc tiep tai may AI: python service.py  ->  http://127.0.0.1:8000/stream

Gui du lieu len backend: python service.py --server http://localhost:8080 --push suceava=1,deva=3 (can INGEST_KEY)."""
import argparse
import json
import os
import threading
import time
import uuid
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse

from track import ROOT, add_arguments, open_pipeline  # them src vao sys.path

STALE_S = 10


class LiveState:
    """Khung hinh va so lieu moi nhat, mot luong ghi, nhieu nguoi doc."""

    def __init__(self, camera=None):
        self.changed = threading.Condition()
        self.wanted = self.camera = camera  # nguoi xem chon / dang xu ly
        self.jpeg, self.status, self.at, self.number = b"", {}, None, 0

    def set(self, jpeg: bytes, status: dict):
        with self.changed:
            self.jpeg, self.status, self.at = jpeg, status, time.monotonic()
            self.number += 1
            self.changed.notify_all()

    def select(self, camera: str):
        with self.changed:
            if camera != self.wanted:
                self.wanted, self.at, self.status = camera, None, {}
                self.changed.notify_all()

    def wait_for_change(self, camera):
        with self.changed:
            self.changed.wait_for(lambda: self.wanted != camera)

    def loading(self) -> bool:
        return self.at is None and self.wanted is not None

    def ok(self) -> bool:
        return self.at is not None and time.monotonic() - self.at < STALE_S

    def frames(self):
        seen = 0
        while True:
            with self.changed:
                if not self.changed.wait_for(lambda: self.number != seen, timeout=STALE_S):
                    return  # nguon da dung
                seen, jpeg = self.number, self.jpeg
            yield b"--frame\r\nContent-Type: image/jpeg\r\n\r\n" + jpeg + b"\r\n"


def create_app(state: LiveState, cameras=None) -> FastAPI:
    app = FastAPI(title="ParkVision AI")

    @app.get("/health")
    def health():
        return {"ok": state.ok(), "loading": state.loading(), "camera": state.wanted}

    @app.get("/cameras")
    def list_cameras():
        return {"cameras": [{"id": c["id"], "name": c["name"], **({"backend": c["backend"]} if "backend" in c else {})}
                            for c in (cameras or {}).values()],
                "selected": state.wanted}

    @app.post("/cameras/{camera}/select", status_code=204)
    def select(camera: str):
        if camera not in (cameras or {}):
            raise HTTPException(404, "Khong co camera nay")
        state.select(camera)

    @app.get("/status")
    def status():
        return state.status

    @app.get("/stream")
    def stream():
        return StreamingResponse(state.frames(), media_type="multipart/x-mixed-replace; boundary=frame")

    return app


def summarize(vehicles) -> dict:
    counts = {}
    for v in vehicles:
        by_state = counts.setdefault(v.kind, {})
        by_state[v.state] = by_state.get(v.state, 0) + 1
    return counts


def vehicle_list(vehicles) -> list:
    return [{"id": v.track_id, "kind": v.kind, "state": v.state, "still_s": round(v.still_s, 1),
             "seen_s": round(v.last_seen - v.first_seen, 1)} for v in vehicles]


def sync_scene(pipeline, local, link):
    """Lay vach va vung ve tren web; backend tat thi dung cai dang co."""
    from pusher import fetch_scene
    from scene import choose_scene

    try:
        pipeline.scene = choose_scene(fetch_scene(*link), local)
    except (OSError, ValueError, KeyError) as error:
        print(f"Khong lay duoc vach dem tu backend: {error}", flush=True)


def run(state: LiveState, capture, fps, pipeline, pusher=None, link=None):
    """Lap video theo toc do that; xu ly khong kip thi bo khung."""
    import cv2

    from overlay import draw

    local_scene = pipeline.scene

    def new_run():
        if link:
            sync_scene(pipeline, local_scene, link)
        pipeline.reset()
        return uuid.uuid4().hex

    run_id = new_run()
    start, index = time.monotonic(), 0
    while state.wanted == state.camera:  # doi camera thi tra ve cho start_worker
        behind = int((time.monotonic() - start) * fps) - index
        time.sleep(max(0.0, -behind / fps))
        for _ in range(max(0, behind)):
            capture.grab()
            index += 1
        ok, frame = capture.read()
        if not ok:  # het video hoac mat nguon: lam lai tu dau
            capture.set(cv2.CAP_PROP_POS_FRAMES, 0)
            run_id = new_run()
            start, index = time.monotonic(), 0
            time.sleep(0.5)
            continue
        result = pipeline.process(frame, index / fps)
        index += 1
        size = (frame.shape[1], frame.shape[0])
        draw(frame, result, pipeline.slots, pipeline.scene, pipeline.counter.totals)
        ok, jpeg = cv2.imencode(".jpg", cv2.resize(frame, (1280, frame.shape[0] * 1280 // frame.shape[1])))
        state.set(jpeg.tobytes(), {"vehicles": summarize(result.vehicles), "list": vehicle_list(result.vehicles),
                                   "totals": pipeline.counter.totals, "slots": result.slot_states})
        if pusher:
            pusher.offer(time.monotonic(), run_id, result.vehicles, result.events, pipeline.counter.totals,
                         size, jpeg.tobytes())


def load_cameras(path) -> dict:
    return {c["id"]: c for c in json.loads(Path(path).read_text(encoding="utf-8"))}


def camera_args(args, camera: dict):
    """Tham so cho mot camera; duong dan video tinh tu goc du an."""
    slots = camera.get("slots")
    return argparse.Namespace(**{**vars(args), "video": str(ROOT.parent / camera["video"]),
                                 "slots": str(ROOT / slots) if slots else None,
                                 "scene": str(ROOT / camera["scene"])})


def start_worker(state: LiveState, args, cameras=None, push=None):
    """push = {ten camera: (Pusher, (server, ma camera, khoa))}: camera dang xem ma co trong do thi gui len backend."""
    # nap model va xu ly trong cung mot luong (nap luong nay, chay luong khac thi torch sap)
    opened, errors = threading.Event(), []

    def work():
        while True:
            camera = state.wanted
            try:
                made = open_pipeline(camera_args(args, cameras[camera]) if cameras else args)
            except Exception as error:  # bao lai cho luong goi
                if not opened.is_set():
                    errors.append(error)
                    opened.set()
                    return
                print(f"Loi mo camera {camera}: {error}", flush=True)
                state.wait_for_change(camera)
                continue
            capture, fps, _, pipeline = made
            state.camera = camera
            opened.set()
            chosen = (push or {}).get(camera, ())
            run(state, capture, fps, pipeline, *chosen)
            state.wait_for_change(camera)
            if hasattr(capture, "release"):
                capture.release()

    threading.Thread(target=work, daemon=True).start()
    opened.wait()
    if errors:
        raise errors[0]


def main():
    import uvicorn

    parser = argparse.ArgumentParser()
    add_arguments(parser)
    parser.add_argument("--cameras", default=str(ROOT / "configs" / "cameras.json"))
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--server", help="backend, vi du http://localhost:8080")
    parser.add_argument("--push", help="<camera trong cameras.json>=<ma camera backend>")
    args = parser.parse_args()
    try:
        cameras = load_cameras(args.cameras)
        push = {}
        if args.push:
            from pusher import Pusher, parse_push

            key = os.environ.get("INGEST_KEY")
            for name, number in parse_push(args.push).items():
                if name not in cameras or not args.server or not key:
                    raise ValueError("--push can ten camera co trong cameras.json, --server va bien moi truong INGEST_KEY")
                pusher = Pusher(args.server, number, key)
                pusher.start()
                cameras[name]["backend"] = number
                push[name] = (pusher, (args.server, number, key))
        state = LiveState(next(iter(push or cameras)))
        start_worker(state, args, cameras, push)
    except (RuntimeError, ValueError, OSError) as error:
        raise SystemExit(f"Loi: {error}")
    uvicorn.run(create_app(state, cameras), host="127.0.0.1", port=args.port, log_level="warning",
                timeout_graceful_shutdown=2)


if __name__ == "__main__":
    main()
