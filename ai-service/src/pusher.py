"""Gui anh, so lieu va su kien cua mot camera len backend, o luong rieng de video khong bi cham."""
import json
import threading
import urllib.error
import urllib.request

from motion import anchor

FRAME_S, STATS_S = 0.2, 1.0
MAX_PENDING = 500


def parse_push(text: str) -> dict[str, int]:
    pairs = {}
    for part in text.split(","):
        name, _, number = part.strip().partition("=")
        if not name or not number.isdigit():
            raise ValueError(f"--push can dang <camera>=<ma camera backend>[,...], nhan duoc: {text}")
        pairs[name] = int(number)
    return pairs


def fetch_scene(server: str, camera_id: int, key: str) -> dict:
    url = f"{server.rstrip('/')}/api/ingest/cameras/{camera_id}/scene"
    with urllib.request.urlopen(urllib.request.Request(url, headers={"X-Ingest-Key": key}), timeout=10) as response:
        return json.load(response)


def _percent(box, size) -> list:
    x, y = anchor(box)
    return [round(min(100.0, max(0.0, v * 100 / side)), 2) for v, side in zip((x, y), size)]


def _event(e: dict) -> dict:
    keys = {"type": "type", "line": "line", "direction": "direction", "zone": "zone", "kind": "kind"}
    return {**{out: e[key] for key, out in keys.items() if key in e}, "trackId": e["track_id"]}


class Pusher:
    def __init__(self, server: str, camera_id: int, key: str, send=None):
        self.base = f"{server.rstrip('/')}/api/ingest/cameras/{camera_id}"
        self.key, self.send = key, send or self._http
        self.lock, self.wake = threading.Lock(), threading.Event()
        self.frame, self.batch = None, None
        self.events = []  # (runId, su kien) chua gui duoc
        self.next_frame = self.next_stats = 0.0
        self.failing = False

    def offer(self, now: float, run_id: str, vehicles, events, totals, size, jpeg: bytes):
        """Goi sau moi khung hinh; chi giu nhung gi den luot gui."""
        with self.lock:
            self.events = (self.events + [(run_id, _event(e)) for e in events])[-MAX_PENDING:]
            if now >= self.next_frame - 1e-9:
                self.frame, self.next_frame = jpeg, now + FRAME_S
            if events or now >= self.next_stats - 1e-9:
                self.next_stats = now + STATS_S
                self.batch = {"runId": run_id, "totals": {k: dict(v) for k, v in totals.items()}, "vehicles": [
                    {"id": v.track_id, "kind": v.kind, "state": v.state, "stillS": round(v.still_s, 1),
                     "seenS": round(v.last_seen - v.first_seen, 1),
                     "point": _percent(v.box, size)} for v in vehicles]}
        self.wake.set()

    def flush(self):
        with self.lock:
            frame, batch, events = self.frame, self.batch, self.events
            self.frame, self.batch, self.events = None, None, []
        current = batch["runId"] if batch else None
        older = sorted({run for run, _ in events if run != current})
        batches = [{"runId": run, "events": [e for r, e in events if r == run]} for run in older]
        if batch:
            batches.append({**batch, "events": [e for r, e in events if r == current]})
        for i, item in enumerate(batches):
            if not self._post("tracking", json.dumps(item).encode(), "application/json"):
                unsent = [(b["runId"], e) for b in batches[i:] for e in b["events"]]
                with self.lock:
                    self.events = (unsent + self.events)[-MAX_PENDING:]
                return
        if frame:
            self._post("frame", frame, "image/jpeg")

    def _post(self, what: str, body: bytes, content: str) -> bool:
        """False neu nen gui lai sau."""
        try:
            self.send(f"{self.base}/{what}", json.loads(body) if content == "application/json" else body, content)
        except urllib.error.HTTPError as error:
            self._report(error)
            return error.code < 500  # loi 4xx thi gui lai cung vo ich
        except OSError as error:
            self._report(error)
            return False
        self.failing = False
        return True

    def _report(self, error):
        if not self.failing:  # chi bao mot lan moi dot loi
            print(f"Khong gui duoc len backend: {error}", flush=True)
        self.failing = True

    def _http(self, url: str, body, content: str):
        data = json.dumps(body).encode() if content == "application/json" else body
        request = urllib.request.Request(url, data=data, method="PUT" if content == "image/jpeg" else "POST",
                                         headers={"Content-Type": content, "X-Ingest-Key": self.key})
        with urllib.request.urlopen(request, timeout=3):
            pass

    def start(self):
        def work():
            while True:
                self.wake.wait()
                self.wake.clear()
                self.flush()

        threading.Thread(target=work, daemon=True).start()
