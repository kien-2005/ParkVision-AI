from evaluate_tracks import gt_boxes, score

GT = [{"label": "Parked Car", "keyframes": [
    {"frame": 0, "x": 10, "y": 10, "w": 10, "h": 10, "enabled": True},
    {"frame": 50, "x": 20, "y": 10, "w": 10, "h": 10, "enabled": False}]}]


def test_interpolates_keyframes():
    assert gt_boxes(GT)[25] == [(0, "Parked Car", (15, 10, 25, 20))]


def test_scores_matches_and_id_switch():
    pred = [{"frame": f, "vehicles": [{"id": i, "state": "parked", "box": [x, 10, x + 10, 20]}]}
            for f, i, x in ((0, 1, 10), (25, 2, 15), (50, 2, 80))]
    s = score(gt_boxes(GT), pred)
    assert s["precision"] == s["recall"] == 2 / 3
    assert s["id_switches"] == 1 and s["motion_accuracy"] == 1.0
