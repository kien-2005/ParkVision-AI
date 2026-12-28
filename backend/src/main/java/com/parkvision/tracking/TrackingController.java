package com.parkvision.tracking;

import com.parkvision.auth.LotAccess;
import static com.parkvision.common.ApiErrors.badRequest;
import static com.parkvision.common.ApiErrors.notFound;

import com.parkvision.camera.Camera;
import com.parkvision.camera.CameraRepository;
import com.parkvision.common.IngestKey;
import com.parkvision.live.LiveHub;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Nhan du lieu theo doi tu AI va cho web tra cuu. */
@RestController
class TrackingController {
    private static final Set<String> KINDS = Set.of("car", "motorcycle", "bus", "truck");
    private static final Set<String> STATES = Set.of("moving", "stopped", "parked");
    private static final int TRAIL_LIMIT = 300;
    private static final int MAX_FRAME = 2 * 1024 * 1024;

    record Seen(Integer id, String kind, String state, double stillS, List<Double> point, Double seenS) {
    }

    record Event(String type, String line, String direction, String zone, Integer trackId, String kind) {
    }

    record Batch(String runId, List<Seen> vehicles, List<Event> events, Map<String, Map<String, Integer>> totals) {
    }

    record VehicleRow(long id, long cameraId, String runId, int trackId, String kind, String state,
                      Instant firstSeen, Instant lastSeen, double maxStillSeconds) {
    }

    record VehicleDetail(long id, long cameraId, String runId, int trackId, String kind, String state,
                         Instant firstSeen, Instant lastSeen, double maxStillSeconds, JsonNode trail) {
    }

    private final CameraRepository cameras;
    private final JdbcTemplate jdbc;
    private final JsonMapper json;
    private final IngestKey key;
    private final LiveHub live;

    private final LotAccess access;

    TrackingController(CameraRepository cameras, JdbcTemplate jdbc, JsonMapper json, IngestKey key, LiveHub live, LotAccess access) {
        this.access = access;
        this.cameras = cameras;
        this.jdbc = jdbc;
        this.json = json;
        this.key = key;
        this.live = live;
    }

    @PostMapping("/api/ingest/cameras/{id}/tracking")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    void ingest(@PathVariable long id, @RequestHeader(value = IngestKey.HEADER, defaultValue = "") String given,
                @RequestBody Batch batch) {
        key.check(given);
        Camera camera = cameras.findById(id).orElseThrow(() -> notFound("Khong co camera " + id));
        check(batch);
        List<Seen> vehicles = batch.vehicles() == null ? List.of() : batch.vehicles();
        List<Event> events = batch.events() == null ? List.of() : batch.events();
        Timestamp now = Timestamp.from(Instant.now());

        for (Seen v : vehicles) {
            jdbc.update("""
                    insert into tracked_vehicles (camera_id, run_id, track_id, kind, state, first_seen, last_seen,
                        max_still_s, trail)
                    values (?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb)
                    on conflict (camera_id, run_id, track_id) do update set kind = excluded.kind,
                        state = excluded.state, last_seen = excluded.last_seen,
                        max_still_s = greatest(tracked_vehicles.max_still_s, excluded.max_still_s),
                        trail = case when jsonb_array_length(tracked_vehicles.trail) >= ?
                            then (tracked_vehicles.trail - 0) || excluded.trail
                            else tracked_vehicles.trail || excluded.trail end""",
                    id, batch.runId(), v.id(), v.kind(), v.state(), now, now, v.stillS(),
                    json.writeValueAsString(List.of(v.point())), TRAIL_LIMIT);
        }
        for (Event e : events) {
            if (e.type().equals("crossing")) {
                // AI gui lai sau loi mang thi khong dem hai lan
                jdbc.update("insert into crossing_events (camera_id, run_id, track_id, line_code, direction, kind, at) "
                        + "values (?, ?, ?, ?, ?, ?, ?) on conflict do nothing",
                        id, batch.runId(), e.trackId(), e.line(), e.direction(), e.kind(), now);
            } else {
                String vehicle = batch.runId() + ":" + e.trackId();
                jdbc.update("insert into alerts (camera_id, type, vehicle_key, message, opened_at) "
                        + "values (?, 'NO_PARKING', ?, ?, ?) on conflict do nothing",
                        id, vehicle, "Xe #" + e.trackId() + " do trong vung cam " + e.zone() + " - " + camera.name, now);
            }
        }
        if (batch.vehicles() != null) {
            closeViolations(id, batch.runId(), vehicles, now);
        }

        Map<String, Object> message = new LinkedHashMap<>();
        message.put("type", "tracking");
        message.put("cameraId", id);
        message.put("vehicles", vehicles);
        message.put("events", events);
        message.put("totals", batch.totals() == null ? Map.of() : batch.totals());
        live.publish(id, message);
    }

    /** Xe da roi di hoac chay lai thi dong canh bao cam do cua no. */
    private void closeViolations(long cameraId, String runId, List<Seen> vehicles, Timestamp now) {
        Set<String> still = vehicles.stream().filter(v -> !v.state().equals("moving"))
                .map(v -> runId + ":" + v.id()).collect(Collectors.toSet());
        jdbc.queryForList("select vehicle_key from alerts where camera_id = ? and type = 'NO_PARKING' "
                        + "and closed_at is null", String.class, cameraId).stream()
                .filter(k -> !still.contains(k))
                .forEach(k -> jdbc.update("update alerts set closed_at = ? where camera_id = ? and vehicle_key = ? "
                        + "and closed_at is null", now, cameraId, k));
    }

    @PutMapping(value = "/api/ingest/cameras/{id}/frame", consumes = "image/jpeg")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void frame(@PathVariable long id, @RequestHeader(value = IngestKey.HEADER, defaultValue = "") String given,
               @RequestBody byte[] image) {
        key.check(given);
        if (!cameras.existsById(id)) {
            throw notFound("Khong co camera " + id);
        }
        if (image.length > MAX_FRAME || image.length < 2 || image[0] != (byte) 0xFF || image[1] != (byte) 0xD8) {
            throw badRequest("Anh phai la JPEG toi da 2 MB");
        }
        live.publishFrame(id, image);
    }

    @GetMapping("/api/vehicles")
    List<VehicleRow> vehicles(@RequestParam(required = false) Long cameraId,
                              @RequestParam(required = false) String kind,
                              @RequestParam(required = false) Instant from,
                              @RequestParam(required = false) Instant to) {
        StringBuilder sql = new StringBuilder("select * from tracked_vehicles where camera_id in "
                + "(select id from cameras where lot_id in " + access.sqlLots() + ")");
        List<Object> args = new ArrayList<>();
        if (cameraId != null) {
            sql.append(" and camera_id = ?");
            args.add(cameraId);
        }
        if (kind != null) {
            sql.append(" and kind = ?");
            args.add(kind);
        }
        if (from != null) {
            sql.append(" and last_seen >= ?");
            args.add(Timestamp.from(from));
        }
        if (to != null) {
            sql.append(" and first_seen <= ?");
            args.add(Timestamp.from(to));
        }
        sql.append(" order by last_seen desc, id desc limit 200");
        return jdbc.query(sql.toString(), (row, i) -> row(row), args.toArray());
    }

    @GetMapping("/api/vehicles/{id}")
    VehicleDetail vehicle(@PathVariable long id) {
        return jdbc.query("select * from tracked_vehicles where id = ?", (row, i) -> {
            VehicleRow v = row(row);
            return new VehicleDetail(v.id(), v.cameraId(), v.runId(), v.trackId(), v.kind(), v.state(),
                    v.firstSeen(), v.lastSeen(), v.maxStillSeconds(), json.readTree(row.getString("trail")));
        }, id).stream().findFirst().orElseThrow(() -> notFound("Khong co xe " + id));
    }

    private static VehicleRow row(ResultSet row) throws SQLException {
        return new VehicleRow(row.getLong("id"), row.getLong("camera_id"), row.getString("run_id"),
                row.getInt("track_id"), row.getString("kind"), row.getString("state"),
                row.getTimestamp("first_seen").toInstant(), row.getTimestamp("last_seen").toInstant(),
                row.getDouble("max_still_s"));
    }

    /** Kiem tra het truoc khi ghi. */
    private static void check(Batch batch) {
        if (batch.runId() == null || batch.runId().isBlank() || batch.runId().length() > 40) {
            throw badRequest("Thieu runId (toi da 40 ky tu)");
        }
        if (batch.vehicles() != null) {
            for (Seen v : batch.vehicles()) {
                if (v.id() == null || v.kind() == null || !KINDS.contains(v.kind()) || v.state() == null
                        || !STATES.contains(v.state()) || v.stillS() < 0) {
                    throw badRequest("Xe khong hop le: " + v);
                }
                SceneController.checkPoint(v.point());
            }
        }
        if (batch.events() != null) {
            for (Event e : batch.events()) {
                boolean crossing = "crossing".equals(e.type()) && isCode(e.line())
                        && ("in".equals(e.direction()) || "out".equals(e.direction()));
                boolean violation = "violation".equals(e.type()) && isCode(e.zone());
                if (!(crossing || violation) || e.trackId() == null || e.kind() == null || !KINDS.contains(e.kind())) {
                    throw badRequest("Su kien khong hop le: " + e);
                }
            }
        }
    }

    private static boolean isCode(String code) {
        return code != null && !code.isBlank() && code.length() <= 20;
    }
}
