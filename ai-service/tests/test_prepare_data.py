from prepare_data import prepare


def test_splits_by_camera(tmp_path):
    patches = tmp_path / "P"
    for camera, name in ((1, "a.jpg"), (9, "b.jpg")):
        folder = patches / "SUNNY" / "d" / f"camera{camera}"
        folder.mkdir(parents=True)
        (folder / name).write_bytes(b"x")
    labels = tmp_path / "all.txt"
    labels.write_text("SUNNY/d/camera1/a.jpg 0\nSUNNY/d/camera9/b.jpg 1\n")
    counts = prepare(labels, patches, tmp_path / "out", val_cameras={"camera9"})
    assert counts == {"train": 1, "val": 1}
    assert (tmp_path / "out/train/empty/a.jpg").is_file()
    assert (tmp_path / "out/val/occupied/b.jpg").is_file()
