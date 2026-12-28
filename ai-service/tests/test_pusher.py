from counting import Counter  # noqa: F401  (dam bao src tren sys.path)
from motion import Vehicle
from pusher import Pusher

SIZE = (200, 100)


def car(track_id=7, box=(10, 10, 30, 50)):
    return Vehicle(track_id, "car", box, "stopped", 4.26, [], 0, 1)


def crossing():
    return {"type": "crossing", "line": "L1", "direction": "in", "track_id": 7, "kind": "car", "time_s": 1.0}


def make():
    sent, failing = [], []

    def send(path, body, content):
        if failing:
            raise OSError("mat mang")
        sent.append((path.rsplit("/", 1)[1], body))

    return Pusher("http://x", 3, "k", send=send), sent, failing


def test_sends_frames_5_per_second_and_stats_once_a_second():
    pusher, sent, _ = make()
    for i in range(20):  # 2 giay, 10 khung/giay
        pusher.offer(i / 10, "r1", [car()], [], {}, SIZE, b"jpg")
        pusher.flush()
    kinds = [k for k, _ in sent]
    assert kinds.count("frame") == 10 and kinds.count("tracking") == 2


def test_vehicle_is_sent_in_percent_of_the_frame():
    pusher, sent, _ = make()
    pusher.offer(0, "r1", [car()], [], {"L1": {"in": 1, "out": 0}}, SIZE, b"jpg")
    pusher.flush()
    batch = dict(sent)["tracking"]
    assert batch["vehicles"] == [{"id": 7, "kind": "car", "state": "stopped", "stillS": 4.3, "seenS": 1, "point": [10.0, 50.0]}]
    assert batch["runId"] == "r1" and batch["totals"]["L1"]["in"] == 1


def test_events_go_out_at_once_and_survive_a_network_error():
    pusher, sent, failing = make()
    pusher.offer(0, "r1", [car()], [], {}, SIZE, b"jpg")
    pusher.flush()
    sent.clear()
    failing.append(True)
    pusher.offer(0.1, "r1", [car()], [crossing()], {}, SIZE, b"jpg")
    pusher.flush()
    failing.clear()
    pusher.offer(1.5, "r2", [car()], [], {}, SIZE, b"jpg")  # luot chay moi: su kien cu giu runId cu
    pusher.flush()
    batches = [body for kind, body in sent if kind == "tracking"]
    assert batches[0]["runId"] == "r1" and batches[0]["events"][0]["trackId"] == 7
    assert "vehicles" not in batches[0]
    assert batches[1]["runId"] == "r2" and batches[1]["events"] == []


def test_scene_drawn_on_web_replaces_the_local_file():
    from pusher import parse_push
    from scene import Scene, choose_scene

    local = Scene([], [])
    remote = {"lines": [{"id": "W1", "a": [1, 2], "b": [3, 4]}], "zones": []}
    assert choose_scene(remote, local).lines[0].id == "W1"
    assert choose_scene({"lines": [], "zones": []}, local) is local
    assert parse_push("suceava=1, deva=3") == {"suceava": 1, "deva": 3}
