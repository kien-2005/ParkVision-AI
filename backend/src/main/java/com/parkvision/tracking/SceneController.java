package com.parkvision.tracking;

import static com.parkvision.common.ApiErrors.badRequest;
import static com.parkvision.common.ApiErrors.notFound;

import com.parkvision.camera.CameraRepository;
import com.parkvision.common.IngestKey;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** Vach dem va vung cam do cua tung camera. Toa do la phan tram khung hinh. */
@RestController
class SceneController {
    record Line(String id, List<Double> a, List<Double> b) {
    }

    record Zone(String id, List<List<Double>> polygon) {
    }

    record Scene(List<Line> lines, List<Zone> zones) {
    }

    private final CameraRepository cameras;
    private final JdbcTemplate jdbc;
    private final JsonMapper json;
    private final IngestKey key;

    SceneController(CameraRepository cameras, JdbcTemplate jdbc, JsonMapper json, IngestKey key) {
        this.cameras = cameras;
        this.jdbc = jdbc;
        this.json = json;
        this.key = key;
    }

    @GetMapping("/api/cameras/{id}/scene")
    Scene get(@PathVariable long id) {
        requireCamera(id);
        List<Line> lines = jdbc.query("select code, a::text, b::text from count_lines where camera_id = ? order by code",
                (row, i) -> new Line(row.getString(1), point(row.getString(2)), point(row.getString(3))), id);
        List<Zone> zones = jdbc.query("select code, polygon::text from no_parking_zones where camera_id = ? order by code",
                (row, i) -> new Zone(row.getString(1), json.readValue(row.getString(2), new TypeReference<>() {
                })), id);
        return new Scene(lines, zones);
    }

    @GetMapping("/api/ingest/cameras/{id}/scene")
    Scene forAi(@PathVariable long id, @RequestHeader(value = IngestKey.HEADER, defaultValue = "") String given) {
        key.check(given);
        return get(id);
    }

    @PutMapping("/api/cameras/{id}/scene")
    @Transactional
    Scene put(@PathVariable long id, @RequestBody Scene scene) {
        requireCamera(id);
        if (scene.lines() == null || scene.zones() == null) {
            throw badRequest("Can co lines va zones");
        }
        Set<String> codes = new HashSet<>();
        for (Line line : scene.lines()) {
            checkCode(line.id(), codes);
            checkPoint(line.a());
            checkPoint(line.b());
            if (line.a().equals(line.b())) {
                throw badRequest("Vach " + line.id() + ": hai dau trung nhau");
            }
        }
        codes.clear();
        for (Zone zone : scene.zones()) {
            checkCode(zone.id(), codes);
            if (zone.polygon() == null || zone.polygon().size() < 3) {
                throw badRequest("Vung " + zone.id() + ": can it nhat 3 diem");
            }
            zone.polygon().forEach(SceneController::checkPoint);
        }
        jdbc.update("delete from count_lines where camera_id = ?", id);
        jdbc.update("delete from no_parking_zones where camera_id = ?", id);
        scene.lines().forEach(l -> jdbc.update("insert into count_lines values (?, ?, ?::jsonb, ?::jsonb)",
                id, l.id(), json.writeValueAsString(l.a()), json.writeValueAsString(l.b())));
        scene.zones().forEach(z -> jdbc.update("insert into no_parking_zones values (?, ?, ?::jsonb)",
                id, z.id(), json.writeValueAsString(z.polygon())));
        return get(id);
    }

    private List<Double> point(String text) {
        return json.readValue(text, new TypeReference<>() {
        });
    }

    private void requireCamera(long id) {
        if (!cameras.existsById(id)) {
            throw notFound("Khong co camera " + id);
        }
    }

    private static void checkCode(String code, Set<String> seen) {
        if (code == null || code.isBlank() || code.length() > 20 || !seen.add(code)) {
            throw badRequest("Ma vach/vung trong, qua dai hoac trung: " + code);
        }
    }

    static void checkPoint(List<Double> point) {
        if (point == null || point.size() != 2 || point.stream().anyMatch(v -> v == null || v < 0 || v > 100)) {
            throw badRequest("Diem phai la [x,y] trong khoang 0..100");
        }
    }
}
