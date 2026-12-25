"""Lay o do tu backend va gui trang thai len."""
import json
import urllib.request

from preprocessing import Slot, parse_slots


def fetch_slots(base_url: str, camera_id: int, key: str) -> list[Slot]:
    url = f"{base_url.rstrip('/')}/api/ingest/cameras/{camera_id}/slots"
    request = urllib.request.Request(url, headers={"X-Ingest-Key": key})
    with urllib.request.urlopen(request, timeout=10) as response:
        return parse_slots(json.load(response), url)


def publish(base_url: str, camera_id: int, key: str, slots: dict[str, int]) -> bool:
    request = urllib.request.Request(
        f"{base_url.rstrip('/')}/api/ingest/cameras/{camera_id}",
        data=json.dumps({"slots": slots}).encode(),
        headers={"Content-Type": "application/json", "X-Ingest-Key": key},
    )
    try:
        with urllib.request.urlopen(request, timeout=5):
            return True
    except OSError as error:
        print(f"Khong gui duoc len backend: {error}")
        return False
