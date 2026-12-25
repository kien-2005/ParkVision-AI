from fastapi.testclient import TestClient

from service import LiveState, create_app, summarize


def test_health_and_status():
    state = LiveState()
    client = TestClient(create_app(state))
    assert client.get("/health").json() == {"ok": False}
    state.set(b"jpg", {"vehicles": {}, "totals": {}, "slots": {}})
    assert client.get("/health").json() == {"ok": True}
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
