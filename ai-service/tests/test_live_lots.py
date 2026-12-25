from live_lots import frame_index, occupied, read_lot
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
