package com.parkvision.lot;

import static com.parkvision.common.ApiErrors.badRequest;
import static com.parkvision.common.ApiErrors.notFound;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

/** Thong tin hien cho khach: toa do, gia, gio mo cua, anh. Ghi: chi Admin. */
@RestController
@RequestMapping("/api/lots/{id}")
class LotInfoController {
    record Info(Double latitude, Double longitude, Double pricePerHour, String openingHours, Integer carSlots,
                Integer motoSlots, Double carOvernight, Double carMonthly, Double motoOvernight, Double motoMonthly) {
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
        return jdbc.query("select * from lot_info where lot_id = ?", new DataClassRowMapper<>(Info.class), id)
                .stream().findFirst()
                .orElse(new Info(null, null, null, null, null, null, null, null, null, null));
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
        for (Double price : new Double[] {info.carOvernight(), info.carMonthly(), info.motoOvernight(), info.motoMonthly()}) {
            if (outside(price, 0, 100_000_000)) {
                throw badRequest("Gia qua dem, theo thang phai tu 0 den 100.000.000");
            }
        }
        for (Integer slots : new Integer[] {info.carSlots(), info.motoSlots()}) {
            if (slots != null && (slots < 0 || slots > 100_000)) {
                throw badRequest("So cho phai tu 0 den 100.000");
            }
        }
        if (info.openingHours() != null && info.openingHours().length() > 100) {
            throw badRequest("Gio mo cua toi da 100 ky tu");
        }
        jdbc.update("""
                insert into lot_info (lot_id, latitude, longitude, price_per_hour, opening_hours, car_slots, moto_slots,
                    car_overnight, car_monthly, moto_overnight, moto_monthly) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                on conflict (lot_id) do update set latitude = excluded.latitude, longitude = excluded.longitude,
                    price_per_hour = excluded.price_per_hour, opening_hours = excluded.opening_hours,
                    car_slots = excluded.car_slots, moto_slots = excluded.moto_slots,
                    car_overnight = excluded.car_overnight, car_monthly = excluded.car_monthly,
                    moto_overnight = excluded.moto_overnight, moto_monthly = excluded.moto_monthly""",
                id, info.latitude(), info.longitude(), info.pricePerHour(), info.openingHours(), info.carSlots(),
                info.motoSlots(), info.carOvernight(), info.carMonthly(), info.motoOvernight(), info.motoMonthly());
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
