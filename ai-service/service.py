"""Xem ket qua phan tich truc tiep tai may AI: python service.py  ->  http://127.0.0.1:8000/stream"""
import argparse
import threading
import time

from fastapi import FastAPI
from fastapi.responses import StreamingResponse

from track import add_arguments, open_pipeline  # them src vao sys.path

STALE_S = 10


class LiveState:
    """Khung hinh va so lieu moi nhat, mot luong ghi, nhieu nguoi doc."""

    def __init__(self):
        self.changed = threading.Condition()
        self.jpeg, self.status, self.at, self.number = b"", {}, None, 0

    def set(self, jpeg: bytes, status: dict):
        with self.changed:
            self.jpeg, self.status, self.at = jpeg, status, time.monotonic()
            self.number += 1
            self.changed.notify_all()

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


def create_app(state: LiveState) -> FastAPI:
    app = FastAPI(title="ParkVision AI")

    @app.get("/health")
    def health():
        return {"ok": state.ok()}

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


def run(state: LiveState, capture, fps, pipeline):
    """Lap video theo toc do that; xu ly khong kip thi bo khung."""
    import cv2

    from overlay import draw

    start, index = time.monotonic(), 0
    while True:
        behind = int((time.monotonic() - start) * fps) - index
        time.sleep(max(0.0, -behind / fps))
        for _ in range(max(0, behind)):
            capture.grab()
            index += 1
        ok, frame = capture.read()
        if not ok:  # het video hoac mat nguon: lam lai tu dau
            capture.set(cv2.CAP_PROP_POS_FRAMES, 0)
            pipeline.reset()
            start, index = time.monotonic(), 0
            time.sleep(0.5)
            continue
        result = pipeline.process(frame, index / fps)
        index += 1
        draw(frame, result, pipeline.slots, pipeline.scene, pipeline.counter.totals)
        ok, jpeg = cv2.imencode(".jpg", cv2.resize(frame, (1280, frame.shape[0] * 1280 // frame.shape[1])))
        state.set(jpeg.tobytes(), {"vehicles": summarize(result.vehicles),
                                   "totals": pipeline.counter.totals, "slots": result.slot_states})


def start_worker(state: LiveState, args):
    """Nap model va xu ly trong cung mot luong (nap luong nay, chay luong khac thi torch sap)."""
    opened, errors = threading.Event(), []

    def work():
        try:
            capture, fps, _, pipeline = open_pipeline(args)
        except Exception as error:  # bao lai cho luong goi
            errors.append(error)
            return
        finally:
            opened.set()
        run(state, capture, fps, pipeline)

    threading.Thread(target=work, daemon=True).start()
    opened.wait()
    if errors:
        raise errors[0]


def main():
    import uvicorn

    parser = argparse.ArgumentParser()
    add_arguments(parser)
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    state = LiveState()
    try:
        start_worker(state, args)
    except (RuntimeError, ValueError, OSError) as error:
        raise SystemExit(f"Loi: {error}")
    uvicorn.run(create_app(state), host="127.0.0.1", port=args.port, log_level="warning")


if __name__ == "__main__":
    main()
