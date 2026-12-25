from fastapi.testclient import TestClient

from service import LiveState, create_app, summarize


def test_health_and_status():
    state = LiveState()
    client = TestClient(create_app(state))
    assert client.get("/health").json()["ok"] is False
    state.set(b"jpg", {"vehicles": {}, "totals": {}, "slots": {}})
    assert client.get("/health").json()["ok"] is True
    assert client.get("/status").json()["slots"] == {}


def test_stream_sends_each_new_frame():
    state = LiveState()
    state.set(b"one", {})
    assert b"Content-Type: image/jpeg" in next(state.frames()) 


def test_summarize_counts_by_kind_and_state():
    from types import SimpleNamespace as NS

    vehicles = [NS(kind="car", state="moving"), NS(kind="car", state="moving"), NS(kind="bus", state="parked")]
    assert summarize(vehicles) == {"car": {"moving": 2}, "bus": {"parked": 1}}


def test_model_is_loaded_in_the_thread_that_runs_it(monkeypatch):
    """Nap o luong chinh roi chay o luong phu lam torch sap (access violation)."""
    import threading

    import service

    seen, done = [], threading.Event()

    def fake_open(args):
        seen.append(threading.get_ident())
        return "capture", 25, (1, 1), "pipeline"

    def fake_run(state, capture, fps, pipeline):
        seen.append(threading.get_ident())
        done.set()

    monkeypatch.setattr(service, "open_pipeline", fake_open)
    monkeypatch.setattr(service, "run", fake_run)
    service.start_worker(service.LiveState(), None)
    assert done.wait(5)
    assert seen[0] == seen[1] != threading.get_ident()


def test_open_error_is_reported_to_the_caller(monkeypatch):
    import pytest

    import service

    def fail(args):
        raise FileNotFoundError("khong co video")

    monkeypatch.setattr(service, "open_pipeline", fail)
    with pytest.raises(FileNotFoundError):
        service.start_worker(service.LiveState(), None)


CAMERAS = {"a": {"id": "a", "name": "A", "video": "v/a.mp4", "slots": "s.json", "scene": "sa.json"},
           "b": {"id": "b", "name": "B", "video": "v/b.mp4", "scene": "sb.json"}}


def test_list_and_select_cameras():
    state = LiveState("a")
    client = TestClient(create_app(state, CAMERAS))
    assert client.get("/cameras").json() == {"cameras": [{"id": "a", "name": "A"}, {"id": "b", "name": "B"}],
                                             "selected": "a"}
    state.set(b"jpg", {})
    assert client.post("/cameras/b/select").status_code == 204
    health = client.get("/health").json()
    assert health == {"ok": False, "loading": True, "camera": "b"}
    assert client.post("/cameras/khong-co/select").status_code == 404


def test_worker_switches_camera_in_the_same_thread(monkeypatch):
    import threading
    from argparse import Namespace

    import service

    opened, threads, switched = [], set(), threading.Event()

    def fake_open(args):
        opened.append((args.video, args.slots))
        threads.add(threading.get_ident())
        capture = Namespace(release=lambda: None)
        return capture, 25, (1, 1), "pipeline"

    def fake_run(state, capture, fps, pipeline):
        if state.camera == "a":
            state.select("b")
        else:
            switched.set()

    monkeypatch.setattr(service, "open_pipeline", fake_open)
    monkeypatch.setattr(service, "run", fake_run)
    service.start_worker(service.LiveState("a"), Namespace(video=None, slots=None, scene=None), CAMERAS)
    assert switched.wait(5)
    assert [video.replace("\\", "/").split("/", 1)[0] != "" for video, _ in opened] == [True, True]
    assert opened[0][0].endswith("a.mp4") and opened[1][0].endswith("b.mp4")
    assert opened[1][1] is None  # camera chua ve o thi khong dung o cua camera khac
    assert len(threads) == 1


def test_vehicle_list_for_the_tracking_page():
    from motion import Vehicle
    from service import vehicle_list

    v = Vehicle(7, "bus", (0, 0, 1, 1), "stopped", 4.26, [], first_seen=10, last_seen=22.04)
    assert vehicle_list([v]) == [{"id": 7, "kind": "bus", "state": "stopped", "still_s": 4.3, "seen_s": 12.0}]
