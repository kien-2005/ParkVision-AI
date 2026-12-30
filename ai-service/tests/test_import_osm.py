from import_osm import to_lots

ELEMENTS = [
    {"type": "node", "id": 1, "lat": 21.03, "lon": 105.85,
     "tags": {"amenity": "parking", "name": "Bãi A", "capacity": "40", "fee": "yes", "opening_hours": "24/7",
              "addr:housenumber": "5", "addr:street": "Phố Huế"}},
    {"type": "way", "id": 2, "center": {"lat": 21.0, "lon": 105.8}, "tags": {"amenity": "parking", "parking": "underground"}},
    {"type": "node", "id": 3, "lat": 21.0, "lon": 105.8, "tags": {"amenity": "parking", "access": "private"}},
    {"type": "relation", "id": 4, "tags": {"amenity": "parking"}},  # khong co toa do
    {"type": "node", "id": 5, "lat": 21.1, "lon": 105.9, "tags": {"amenity": "parking", "capacity": "nhiều"}},
]


def test_keeps_public_parking_with_position_and_cleans_tags():
    lots = to_lots(ELEMENTS)
    assert lots[0] == {"id": "node/1", "name": "Bãi A", "address": "5 Phố Huế", "lat": 21.03, "lon": 105.85,
                       "capacity": 40, "fee": True, "hours": "24/7"}
    assert lots[1] == {"id": "way/2", "name": "Hầm gửi xe", "address": None, "lat": 21.0, "lon": 105.8,
                       "capacity": None, "fee": None, "hours": None}
    assert [lot["id"] for lot in lots] == ["node/1", "way/2", "node/5"]
    assert lots[2]["capacity"] is None and lots[2]["name"] == "Bãi đỗ xe"
