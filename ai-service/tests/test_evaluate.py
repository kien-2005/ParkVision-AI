from evaluate import evaluate


def test_half_correct():
    pred = [{"time_s": 0, "slots": {"S01": 0, "S02": 0}}]
    truth = [{"time_s": 0, "slots": {"S01": 0, "S02": 1}}]
    assert evaluate(pred, truth) == 0.5
