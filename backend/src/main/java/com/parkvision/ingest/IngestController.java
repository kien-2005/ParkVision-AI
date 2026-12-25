package com.parkvision.ingest;

import static com.parkvision.common.ApiErrors.badRequest;
import static com.parkvision.common.ApiErrors.notFound;

import com.parkvision.alert.AlertService;
import com.parkvision.camera.*;
import com.parkvision.status.SlotStatusService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class IngestController {
    record Reading(Map<String, Integer> slots) {
    }

    private final CameraRepository cameras;
    private final SlotRepository slots;
    private final SlotStatusService statuses;
    private final AlertService alerts;
    private final byte[] key;

    IngestController(CameraRepository cameras, SlotRepository slots, SlotStatusService statuses,
                     AlertService alerts, @Value("${parkvision.ingest-key}") String key) {
        this.cameras = cameras;
        this.slots = slots;
        this.statuses = statuses;
        this.alerts = alerts;
        if (key.isBlank()) {
            throw new IllegalStateException("INGEST_KEY khong duoc de trong");
        }
        this.key = key.getBytes(StandardCharsets.UTF_8);
    }

    record Shape(String id, List<List<Double>> polygon) {
    }

    record Config(List<Shape> slots) {
    }

    /** AI service lay cac o da ve tren web, cung dinh dang parking_slots.json. */
    @GetMapping("/api/ingest/cameras/{id}/slots")
    Config config(@PathVariable long id, @RequestHeader(value = "X-Ingest-Key", defaultValue = "") String given) {
        checkKey(given);
        if (!cameras.existsById(id)) {
            throw notFound("Khong co camera " + id);
        }
        return new Config(slots.findByCameraIdOrderByCode(id).stream()
                .map(s -> new Shape(s.code, s.polygon)).toList());
    }

    private void checkKey(String given) {
        if (!MessageDigest.isEqual(key, given.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sai khoa ingest");
        }
    }

    @PostMapping("/api/ingest/cameras/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    void ingest(@PathVariable long id, @RequestHeader(value = "X-Ingest-Key", defaultValue = "") String given,
                @RequestBody Reading reading) {
        checkKey(given);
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
    }
}
