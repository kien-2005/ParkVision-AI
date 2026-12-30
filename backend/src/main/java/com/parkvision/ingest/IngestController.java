package com.parkvision.ingest;

import static com.parkvision.common.ApiErrors.badRequest;
import static com.parkvision.common.ApiErrors.notFound;

import com.parkvision.alert.AlertService;
import com.parkvision.camera.*;
import com.parkvision.common.IngestKey;
import com.parkvision.live.LiveHub;
import com.parkvision.status.SlotStatusService;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
class IngestController {
    record Reading(Map<String, Integer> slots) {
    }

    private final CameraRepository cameras;
    private final SlotRepository slots;
    private final SlotStatusService statuses;
    private final AlertService alerts;
    private final IngestKey key;
    private final LiveHub live;
    private final JdbcTemplate jdbc;

    IngestController(CameraRepository cameras, SlotRepository slots, SlotStatusService statuses,
                     AlertService alerts, IngestKey key, LiveHub live, JdbcTemplate jdbc) {
        this.jdbc = jdbc;
        this.cameras = cameras;
        this.slots = slots;
        this.statuses = statuses;
        this.alerts = alerts;
        this.key = key;
        this.live = live;
    }

    record Shape(String id, List<List<Double>> polygon) {
    }

    record Config(List<Shape> slots) {
    }

    record Source(long id, String sourceUrl) {
    }

    /** Camera nao co nguon video thi AI tu mo, khong can khai them o tep cau hinh. */
    @GetMapping("/api/ingest/cameras")
    List<Source> sources(@RequestHeader(value = "X-Ingest-Key", defaultValue = "") String given) {
        key.check(given);
        return cameras.findAll().stream()
                .filter(c -> c.sourceUrl != null && !c.sourceUrl.isBlank())
                .map(c -> new Source(c.id, c.sourceUrl.strip())).toList();
    }

    /** Camera moi chua co anh de ve o thi AI gui khung dau tien; anh da co thi giu nguyen. */
    @PutMapping(value = "/api/ingest/cameras/{id}/snapshot", consumes = "image/jpeg")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void snapshot(@PathVariable long id, @RequestHeader(value = "X-Ingest-Key", defaultValue = "") String given,
                  @RequestBody byte[] image) {
        key.check(given);
        if (!cameras.existsById(id)) {
            throw notFound("Khong co camera " + id);
        }
        if (image.length > 2 * 1024 * 1024 || image.length < 2 || image[0] != (byte) 0xFF || image[1] != (byte) 0xD8) {
            throw badRequest("Anh phai la JPEG toi da 2 MB");
        }
        jdbc.update("insert into camera_snapshots (camera_id, image) values (?, ?) on conflict do nothing", id, image);
    }

    /** AI service lay cac o da ve tren web, cung dinh dang parking_slots.json. */
    @GetMapping("/api/ingest/cameras/{id}/slots")
    Config config(@PathVariable long id, @RequestHeader(value = "X-Ingest-Key", defaultValue = "") String given) {
        key.check(given);
        if (!cameras.existsById(id)) {
            throw notFound("Khong co camera " + id);
        }
        return new Config(slots.findByCameraIdOrderByCode(id).stream()
                .map(s -> new Shape(s.code, s.polygon)).toList());
    }

    @PostMapping("/api/ingest/cameras/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    void ingest(@PathVariable long id, @RequestHeader(value = "X-Ingest-Key", defaultValue = "") String given,
                @RequestBody Reading reading) {
        key.check(given);
        Camera camera = cameras.findById(id).orElseThrow(() -> notFound("Khong co camera " + id));
        Instant now = Instant.now();
        // backend co the vua bat lai: ghi nhan khoang mat tin hieu truoc khi nhan so moi
        if (camera.lastSeenAt != null) {
            alerts.check(camera, now);
        }
        Map<String, Slot> byCode = slots.findByCameraIdOrderByCode(id).stream()
                .collect(Collectors.toMap(s -> s.code, s -> s));
        if (reading.slots() == null) {
            throw badRequest("Thieu slots");
        }
        // kiem tra het truoc khi ghi
        reading.slots().forEach((code, value) -> {
            if (!byCode.containsKey(code)) {
                throw badRequest("Khong co o " + code + " tren camera " + id);
            }
            if (value == null || (value != 0 && value != 1)) {
                throw badRequest("O " + code + ": gia tri phai la 0 hoac 1");
            }
        });
        reading.slots().forEach((code, value) ->
                statuses.change(byCode.get(code), value == 1 ? SlotStatus.OCCUPIED : SlotStatus.EMPTY, now));
        camera.lastSeenAt = now;
        alerts.close(id, now);
        live.publish(id, Map.of("type", "slots", "cameraId", id, "slots", reading.slots()));
    }
}
