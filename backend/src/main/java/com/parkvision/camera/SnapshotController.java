package com.parkvision.camera;

import static com.parkvision.common.ApiErrors.badRequest;
import static com.parkvision.common.ApiErrors.notFound;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

/** Anh nen cua camera, dung de ve o va hien so do. */
@RestController
@RequestMapping("/api/cameras/{id}/snapshot")
class SnapshotController {
    private static final int MAX_BYTES = 2 * 1024 * 1024;

    private final CameraRepository cameras;
    private final JdbcTemplate jdbc;

    SnapshotController(CameraRepository cameras, JdbcTemplate jdbc) {
        this.cameras = cameras;
        this.jdbc = jdbc;
    }

    @PutMapping(consumes = MediaType.IMAGE_JPEG_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void put(@PathVariable long id, @RequestBody byte[] image) {
        if (!cameras.existsById(id)) {
            throw notFound("Khong co camera " + id);
        }
        if (image.length > MAX_BYTES || image.length < 2 || image[0] != (byte) 0xFF || image[1] != (byte) 0xD8) {
            throw badRequest("Anh phai la JPEG toi da 2 MB");
        }
        jdbc.update("insert into camera_snapshots (camera_id, image) values (?, ?) "
                + "on conflict (camera_id) do update set image = excluded.image", id, image);
    }

    @GetMapping(produces = MediaType.IMAGE_JPEG_VALUE)
    byte[] get(@PathVariable long id) {
        List<byte[]> found = jdbc.query("select image from camera_snapshots where camera_id = ?",
                (row, i) -> row.getBytes(1), id);
        if (found.isEmpty()) {
            throw notFound("Camera chua co anh nen");
        }
        return found.getFirst();
    }
}
