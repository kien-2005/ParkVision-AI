import gzip
import json

from evaluate_videos import VIDEOS, load_tracks, on_label_timeline, table


def test_tracks_are_read_from_plain_or_gzipped_files(tmp_path):
    tracks = [{"label": "Car", "keyframes": []}]
    (tmp_path / "a.json").write_text(json.dumps(tracks), encoding="utf-8")
    (tmp_path / "b.json.gz").write_bytes(gzip.compress(json.dumps(tracks).encode()))
    assert load_tracks(tmp_path / "a.json") == tracks
    assert load_tracks(tmp_path / "b.json.gz") == tracks


def test_only_the_hand_checked_labels_are_called_ground_truth():
    assert [v.name for v in VIDEOS if v.checked_by_human] == ["suceava"]


def test_table_says_which_rows_are_compared_with_machine_output():
    result = {"recall": 0.865, "precision": 0.325, "id_switches": 12, "motion_accuracy": 0.96}
    rows = table([("suceava", True, 3000, 11.42, result), ("deva", False, 3000, 9.0, result)]).splitlines()
    assert rows[2] == "| suceava | người kiểm | 3000 | 11.4 | 0.865 | 0.325 | 12 | 0.960 |"
    assert rows[3].startswith("| deva | máy (OpenPK) |")


def test_frames_are_matched_to_labels_by_time_not_by_number():
    # video 15 khung/giay, nhan danh so theo 25 khung/giay: giay thu 2 la khung 30 cua video, khung 50 cua nhan
    rows = [{"frame": i, "vehicles": [i]} for i in range(46)]
    assert on_label_timeline(rows, fps=15.0) == [{"frame": 0, "vehicles": [0]}, {"frame": 25, "vehicles": [15]},
                                                 {"frame": 50, "vehicles": [30]}, {"frame": 75, "vehicles": [45]}]
