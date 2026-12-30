"""Lay bai do xe cong khai o Ha Noi tu OpenStreetMap: python import_osm.py

Ket qua ghi vao frontend/public/osm-parking.json. Du lieu (c) nguoi dong gop OpenStreetMap, giay phep ODbL.
Chay lai khi muon cap nhat."""
import json
import urllib.parse
import urllib.request
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / "frontend" / "public" / "osm-parking.json"
HANOI = "20.90,105.68,21.15,105.95"  # nam, tay, bac, dong: cac quan noi thanh
QUERY = f'[out:json][timeout:90];nwr["amenity"="parking"]({HANOI});out center tags;'
KINDS = {"underground": "Hầm gửi xe", "multi-storey": "Nhà để xe nhiều tầng"}


def to_lots(elements: list[dict]) -> list[dict]:
    lots = []
    for item in elements:
        tags = item.get("tags", {})
        at = item if "lat" in item else item.get("center")
        if at is None or tags.get("access") in ("private", "no"):
            continue
        address = " ".join(filter(None, (tags.get("addr:housenumber"), tags.get("addr:street")))) or None
        capacity = tags.get("capacity", "")
        lots.append({
            "id": f"{item['type']}/{item['id']}",
            "name": tags.get("name") or KINDS.get(tags.get("parking"), "Bãi đỗ xe"),
            "address": address,
            "lat": at["lat"],
            "lon": at["lon"],
            "capacity": int(capacity) if capacity.isdigit() else None,
            "fee": {"yes": True, "no": False}.get(tags.get("fee")),
            "hours": tags.get("opening_hours"),
        })
    return lots


def main():
    request = urllib.request.Request("https://overpass-api.de/api/interpreter",
                                     data=urllib.parse.urlencode({"data": QUERY}).encode(),
                                     headers={"User-Agent": "parking-import-script"})
    with urllib.request.urlopen(request, timeout=120) as response:
        lots = to_lots(json.load(response)["elements"])
    if not lots:
        raise SystemExit("Loi: OpenStreetMap khong tra ve bai nao, giu nguyen tep cu")
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(json.dumps(lots, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    named = sum(1 for lot in lots if lot["name"] not in {"Bãi đỗ xe", *KINDS.values()})
    print(f"{len(lots)} bai ({named} co ten) -> {OUTPUT}")


if __name__ == "__main__":
    main()
