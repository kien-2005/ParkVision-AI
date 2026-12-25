import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import cv2
import numpy as np
import pytest

from preprocessing import Slot
from publisher import fetch_slots, publish
from video_processor import process_video


class AlwaysOccupied:
    def predict(self, crops):
        return [(1, 1.0)] * len(crops)


def test_publish_sends_key_and_slots():
    seen = {}

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            seen.update(path=self.path, key=self.headers["X-Ingest-Key"],
                        body=json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
            self.send_response(204)
            self.end_headers()

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.handle_request, daemon=True).start()
    assert publish(f"http://127.0.0.1:{server.server_port}", 3, "k", {"S01": 1}) is True
    server.server_close()
    assert seen == {"path": "/api/ingest/cameras/3", "key": "k", "body": {"slots": {"S01": 1}}}


def test_publish_to_dead_server_returns_false():
    assert publish("http://127.0.0.1:1", 1, "k", {"S01": 0}) is False


def test_on_record_called_for_each_reading(tmp_path):
    video = tmp_path / "in.mp4"
    writer = cv2.VideoWriter(str(video), cv2.VideoWriter_fourcc(*"mp4v"), 10, (160, 120))
    for _ in range(10):
        writer.write(np.zeros((120, 160, 3), np.uint8))
    writer.release()
    seen = []
    process_video(video, [Slot("S01", [(10, 10), (50, 10), (50, 50)])], AlwaysOccupied(),
                  tmp_path / "o.mp4", tmp_path / "s.json", interval_s=0.5, on_record=seen.append)
    assert [r["slots"] for r in seen] == [{"S01": 1}, {"S01": 1}]


def test_fetch_slots_from_backend():
    seen = {}

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            seen.update(path=self.path, key=self.headers["X-Ingest-Key"])
            body = json.dumps({"slots": [{"id": "A1", "polygon": [[0, 0], [9, 0], [9, 9]]}]}).encode()
            self.send_response(200)
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.handle_request, daemon=True).start()
    slots = fetch_slots(f"http://127.0.0.1:{server.server_port}", 3, "k")
    server.server_close()
    assert seen == {"path": "/api/ingest/cameras/3/slots", "key": "k"}
    assert slots == [Slot("A1", [(0, 0), (9, 0), (9, 9)])]


def test_fetch_slots_from_dead_server_fails():
    with pytest.raises(OSError):
        fetch_slots("http://127.0.0.1:1", 1, "k")
