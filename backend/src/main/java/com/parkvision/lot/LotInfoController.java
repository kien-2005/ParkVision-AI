package com.parkvision.lot;

import static com.parkvision.common.ApiErrors.badRequest;
import static com.parkvision.common.ApiErrors.notFound;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

/** Thong tin hien cho khach: toa do, gia, gio mo cua, anh. Ghi: chi Admin. */
@RestController
@RequestMapping("/api/lots/{id}")
class LotInfoController {
    record Info(Double latitude, Double longitude, Double pricePerHour, String openingHours) {
    }

    private static final int MAX_BYTES = 2 * 1024 * 1024;

    private final LotRepository lots;
    private final JdbcTemplate jdbc;

    LotInfoController(LotRepository lots, JdbcTemplate jdbc) {
        this.lots = lots;
        this.jdbc = jdbc;
    }

    @GetMapping("/info")
    Info get(@PathVariable long id) {
        requireLot(id);
        return jdbc.query("select latitude, longitude, price_per_hour, opening_hours from lot_info where lot_id = ?",
                (row, i) -> new Info(row.getObject(1, Double.class), row.getObject(2, Double.class),
                        row.getObject(3, Double.class), row.getString(4)), id)
                .stream().findFirst().orElse(new Info(null, null, null, null));
    }

    @PutMapping("/info")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void put(@PathVariable long id, @RequestBody Info info) {
        requireLot(id);
        if ((info.latitude() == null) != (info.longitude() == null)
                || outside(info.latitude(), -90, 90) || outside(info.longitude(), -180, 180)) {
            throw badRequest("Toa do phai du ca vi do (-90..90) va kinh do (-180..180)");
        }
        if (outside(info.pricePerHour(), 0, 1_000_000)) {
            throw badRequest("Gia khong duoc am");
        }
        if (info.openingHours() != null && info.openingHours().length() > 100) {
            throw badRequest("Gio mo cua toi da 100 ky tu");
        }
        jdbc.update("""
                insert into lot_info (lot_id, latitude, longitude, price_per_hour, opening_hours) values (?, ?, ?, ?, ?)
                on conflict (lot_id) do update set latitude = excluded.latitude, longitude = excluded.longitude,
                    price_per_hour = excluded.price_per_hour, opening_hours = excluded.opening_hours""",
                id, info.latitude(), info.longitude(), info.pricePerHour(), info.openingHours());
    }

    @PutMapping(value = "/image", consumes = MediaType.IMAGE_JPEG_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void image(@PathVariable long id, @RequestBody byte[] image) {
        requireLot(id);
        if (image.length > MAX_BYTES || image.length < 2 || image[0] != (byte) 0xFF || image[1] != (byte) 0xD8) {
            throw badRequest("Anh phai la JPEG toi da 2 MB");
        }
        jdbc.update("insert into lot_images (lot_id, image) values (?, ?) "
                + "on conflict (lot_id) do update set image = excluded.image", id, image);
    }

    private static boolean outside(Double value, double min, double max) {
        return value != null && !(value >= min && value <= max);
    }

    private void requireLot(long id) {
        if (!lots.existsById(id)) {
            throw notFound("Khong co bai " + id);
        }
    }
}
