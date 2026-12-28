"""Tao cac bai mau (bai, khu, camera, o, anh nen) tren backend: python seed_lots.py
Chay lai khong tao trung. Can bien moi truong ADMIN_PASSWORD."""
import argparse
import json
import os
import urllib.request
from pathlib import Path

import cv2

ROOT = Path(__file__).resolve().parent
LOTS = ["baia_mare", "deva", "bacau"]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--server", default="http://127.0.0.1:8080")
    args = parser.parse_args()
    password = os.environ.get("ADMIN_PASSWORD")
    if not password:
        raise SystemExit("Loi: can bien moi truong ADMIN_PASSWORD")
    token = None

    def call(method, path, body=None, content="application/json"):
        data = json.dumps(body).encode() if content == "application/json" and body is not None else body
        headers = {"Content-Type": content}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        request = urllib.request.Request(args.server + path, data=data, headers=headers, method=method)
        with urllib.request.urlopen(request, timeout=20) as response:
            text = response.read()
            return json.loads(text) if text else None

    token = call("POST", "/api/auth/login", {"username": "admin", "password": password})["token"]
    sources = {c["id"]: c for c in json.loads((ROOT / "configs" / "cameras.json").read_text(encoding="utf-8"))}
    live = []
    for key in LOTS:
        source = sources[key]
        name = f"Bãi {source['name']}"
        lot = next((x for x in call("GET", "/api/lots") if x["name"] == name), None) \
            or call("POST", "/api/lots", {"name": name})
        area = next(iter(call("GET", f"/api/lots/{lot['id']}/areas")), None) \
            or call("POST", f"/api/lots/{lot['id']}/areas", {"name": "Khu A"})
        camera = next((x for x in call("GET", "/api/cameras") if x["lotId"] == lot["id"]), None) \
            or call("POST", "/api/cameras", {"lotId": lot["id"], "name": f"Camera {source['name']}",
                                             "sourceUrl": source["video"]})
        if not call("GET", f"/api/cameras/{camera['id']}/slots")["slots"]:  # giu o da sua tren web
            slots = json.loads((ROOT / "configs" / "lots" / f"{key}.json").read_text(encoding="utf-8"))["slots"]
            call("PUT", f"/api/cameras/{camera['id']}/slots", {"areaId": area["id"], "slots": slots})
        capture = cv2.VideoCapture(str(ROOT.parent / source["video"]))
        capture.set(cv2.CAP_PROP_POS_MSEC, 30000)
        ok, frame = capture.read()
        if ok:
            jpg = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 85])[1].tobytes()
            call("PUT", f"/api/cameras/{camera['id']}/snapshot", jpg, "image/jpeg")
        live.append({"camera": camera["id"], "video": source["video"]})
        print(f"{name}: camera {camera['id']}")
    (ROOT / "configs" / "live_lots.json").write_text(json.dumps(live, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
