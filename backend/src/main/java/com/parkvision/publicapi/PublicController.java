package com.parkvision.publicapi;

import static com.parkvision.common.ApiErrors.notFound;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Khong can dang nhap: chi cac bai Admin bat cong khai, khong co video. */
@RestController
@RequestMapping("/api/public/lots")
class PublicController {
    record PublicLot(long id, String name, String address, long total, long empty, long occupied, long unknown,
                     Double latitude, Double longitude, Double pricePerHour, String openingHours, boolean hasImage,
                     Instant updatedAt, Integer carSlots, Integer motoSlots, Double carOvernight, Double carMonthly,
                     Double motoOvernight, Double motoMonthly) {
    }

    record PublicSlot(String code, String status, JsonNode polygon) {
    }

    record Diagram(List<PublicSlot> slots) {
    }

    record Detail(PublicLot lot, List<Diagram> cameras) {
    }

    private static final String LOTS = """
            select l.id, l.name, l.address, count(s.id) as total,
                count(*) filter (where s.status = 'EMPTY') as empty,
                count(*) filter (where s.status = 'OCCUPIED') as occupied,
                count(*) filter (where s.status = 'UNKNOWN') as unknown,
                i.latitude, i.longitude, i.price_per_hour, i.opening_hours,
                i.car_slots, i.moto_slots, i.car_overnight, i.car_monthly, i.moto_overnight, i.moto_monthly,
                exists (select 1 from lot_images p where p.lot_id = l.id) as has_image,
                (select max(c.last_seen_at) from cameras c where c.lot_id = l.id) as updated_at
            from lots l left join areas a on a.lot_id = l.id left join slots s on s.area_id = a.id
                left join lot_info i on i.lot_id = l.id
            where l.public_visible %s group by l.id, i.lot_id order by l.id""";

    private final JdbcTemplate jdbc;
    private final JsonMapper json;

    PublicController(JdbcTemplate jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    @GetMapping
    List<PublicLot> lots() {
        return jdbc.query(LOTS.formatted(""), (row, i) -> lot(row));
    }

    @GetMapping("/{id}")
    Detail detail(@PathVariable long id) {
        PublicLot lot = find(id);
        Map<Long, List<PublicSlot>> byCamera = new LinkedHashMap<>();
        jdbc.query("select s.camera_id, s.code, s.status, s.polygon::text from slots s "
                        + "join areas a on a.id = s.area_id where a.lot_id = ? order by s.camera_id, s.code",
                row -> {
                    byCamera.computeIfAbsent(row.getLong(1), k -> new ArrayList<>())
                            .add(new PublicSlot(row.getString(2), row.getString(3), json.readTree(row.getString(4))));
                }, id);
        return new Detail(lot, byCamera.values().stream().map(Diagram::new).toList());
    }

    @GetMapping(value = "/{id}/image", produces = MediaType.IMAGE_JPEG_VALUE)
    byte[] image(@PathVariable long id) {
        find(id);
        return jdbc.query("select image from lot_images where lot_id = ?", (row, i) -> row.getBytes(1), id)
                .stream().findFirst().orElseThrow(() -> notFound("Bai chua co anh"));
    }

    private PublicLot find(long id) {
        return jdbc.query(LOTS.formatted("and l.id = ?"), (row, i) -> lot(row), id)
                .stream().findFirst().orElseThrow(() -> notFound("Khong co bai " + id));
    }

    private static PublicLot lot(ResultSet row) throws SQLException {
        Timestamp updated = row.getTimestamp("updated_at");
        return new PublicLot(row.getLong("id"), row.getString("name"), row.getString("address"), row.getLong("total"),
                row.getLong("empty"), row.getLong("occupied"), row.getLong("unknown"),
                row.getObject("latitude", Double.class), row.getObject("longitude", Double.class),
                row.getObject("price_per_hour", Double.class), row.getString("opening_hours"),
                row.getBoolean("has_image"), updated == null ? null : updated.toInstant(),
                row.getObject("car_slots", Integer.class), row.getObject("moto_slots", Integer.class),
                row.getObject("car_overnight", Double.class), row.getObject("car_monthly", Double.class),
                row.getObject("moto_overnight", Double.class), row.getObject("moto_monthly", Double.class));
    }
}
