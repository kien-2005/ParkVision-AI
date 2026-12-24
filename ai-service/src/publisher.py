"""Gui trang thai o do len backend."""
import json
import urllib.request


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
