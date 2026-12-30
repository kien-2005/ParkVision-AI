from live_lots import frame_index, occupied, read_lot, resolve_source, send_once, sync
from preprocessing import Slot
from video_processor import Smoother

SQUARE = [(0, 0), (10, 0), (10, 10), (0, 10)]


def test_frame_index_follows_wall_clock_and_loops():
    assert frame_index(2.0, fps=10, count=100) == 20
    assert frame_index(12.0, fps=10, count=100) == 20


def test_slot_is_occupied_when_a_car_sized_box_covers_its_centre():
    assert occupied(SQUARE, [(0, 0, 11, 11)]) == 1
    assert occupied(SQUARE, [(20, 20, 30, 30)]) == 0


def test_oversized_box_is_a_false_detection():
    assert occupied(SQUARE, [(-10, -5, 20, 15)]) == 0  # to gap 6 lan o


def test_read_lot_smooths_each_slot():
    slots = [Slot("S01", [(0, 0), (10, 0), (10, 10), (0, 10)]), Slot("S02", [(50, 50), (60, 50), (60, 60), (50, 60)])]
    smoother = Smoother()
    car = [(0, 0, 10, 10)]  # khung hinh 100x100 nen phan tram = pixel
    assert read_lot(slots, car, (100, 100), smoother) == {"S01": 1, "S02": 0}
    read_lot(slots, car, (100, 100), smoother)
    assert read_lot(slots, [], (100, 100), smoother) == {"S01": 1, "S02": 0}  # mat mot lan chua doi


def test_only_videos_folder_files_and_remote_streams_are_opened(tmp_path):
    (tmp_path / "videos" / "sub").mkdir(parents=True)
    video = tmp_path / "videos" / "sub" / "a.mp4"
    video.write_bytes(b"x")
    (tmp_path / "secret.mp4").write_bytes(b"x")
    assert resolve_source("videos/sub/a.mp4", tmp_path) == str(video.resolve())
    assert resolve_source(" rtsp://192.168.1.10:554/live ", tmp_path) == "rtsp://192.168.1.10:554/live"
    assert resolve_source("https://cam.example.com/x.m3u8", tmp_path) == "https://cam.example.com/x.m3u8"
    for bad in ["secret.mp4", "videos/../secret.mp4", str(tmp_path / "secret.mp4"), "videos/missing.mp4",
                "file:///etc/passwd", "concat:videos/sub/a.mp4", "ftp://host/a.mp4", "http://localhost:8080/api",
                "http://127.0.0.1/x", "rtsp://[::1]/x", "http://169.254.169.254/latest", "http://0.0.0.0/", "0", ""]:
        assert resolve_source(bad, tmp_path) is None, bad


def test_sync_opens_new_cameras_and_closes_removed_or_changed_ones():
    closed = []

    class Fake:
        def __init__(self, source):
            self.source = source

        def close(self):
            closed.append(self.source)

    open_fake = lambda source: None if source == "bad" else Fake(source)
    running = {}
    sync(running, {1: "a", 2: "b", 3: "bad"}, open_fake)
    assert sorted(running) == [1, 2, 3] and running[3][1] is None
    first = running[1][1]
    sync(running, {1: "a", 2: "c"}, open_fake)
    assert running[1][1] is first  # nguon khong doi thi giu nguyen
    assert running[2][1].source == "c" and sorted(running) == [1, 2]
    assert closed == ["b"]


def test_first_picture_is_sent_once_per_camera_source_and_retried_after_a_failure():
    done, calls = set(), []

    def send():
        calls.append(1)
        if len(calls) == 1:
            raise OSError("backend chua san sang")

    for _ in range(3):
        send_once(done, (6, "videos/a.mp4"), send)
    assert len(calls) == 2
    send_once(done, (6, "videos/b.mp4"), send)  # doi nguon thi chup lai
    assert len(calls) == 3
