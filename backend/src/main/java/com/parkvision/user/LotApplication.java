package com.parkvision.user;

import static com.parkvision.common.ApiErrors.badRequest;

import java.util.Optional;
import org.springframework.jdbc.core.DataClassRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;

/** Ho so bai cua chu bai dang cho duyet. */
public record LotApplication(String name, String address, Double latitude, Double longitude, Integer carSlots,
                             Integer motoSlots, Double carOvernight, Double carMonthly, Double motoOvernight,
                             Double motoMonthly) {

    /** Kiem tra du lieu nguoi dung gui len; gia cua loai xe khong co cho bi bo di. */
    public LotApplication checked() {
        String lotName = text(name, 100, "Hãy nhập tên bãi (tối đa 100 ký tự)");
        String lotAddress = text(address, 200, "Hãy nhập địa chỉ bãi (tối đa 200 ký tự)");
        int cars = slots(carSlots);
        int motos = slots(motoSlots);
        if (cars + motos == 0) {
            throw badRequest("Bãi cần có chỗ cho ô tô hoặc xe máy");
        }
        if (cars > 0 && carOvernight == null && carMonthly == null) {
            throw badRequest("Hãy nhập giá ô tô qua đêm hoặc theo tháng");
        }
        if (motos > 0 && motoOvernight == null && motoMonthly == null) {
            throw badRequest("Hãy nhập giá xe máy qua đêm hoặc theo tháng");
        }
        if ((latitude == null) != (longitude == null) || outside(latitude, -90, 90) || outside(longitude, -180, 180)) {
            throw badRequest("Vị trí không hợp lệ");
        }
        for (Double price : new Double[] {carOvernight, carMonthly, motoOvernight, motoMonthly}) {
            if (outside(price, 0, 100_000_000)) {
                throw badRequest("Giá phải từ 0 đến 100.000.000 đ");
            }
        }
        return new LotApplication(lotName, lotAddress, latitude, longitude, cars, motos,
                cars > 0 ? carOvernight : null, cars > 0 ? carMonthly : null,
                motos > 0 ? motoOvernight : null, motos > 0 ? motoMonthly : null);
    }

    public void save(JdbcTemplate jdbc, long userId) {
        jdbc.update("insert into owner_applications values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", userId, name, address,
                latitude, longitude, carSlots, motoSlots, carOvernight, carMonthly, motoOvernight, motoMonthly);
    }

    static Optional<LotApplication> of(JdbcTemplate jdbc, long userId) {
        return jdbc.query("select * from owner_applications where user_id = ?",
                new DataClassRowMapper<>(LotApplication.class), userId).stream().findFirst();
    }

    /** Tao bai cong khai tu ho so, giao cho chu bai roi xoa ho so. Khong co ho so thi khong lam gi. */
    static void approve(JdbcTemplate jdbc, long userId) {
        of(jdbc, userId).ifPresent(a -> {
            long lot = jdbc.queryForObject("insert into lots (name, address, public_visible) values (?, ?, true) "
                    + "returning id", Long.class, a.name, a.address);
            jdbc.update("insert into lot_info (lot_id, latitude, longitude, car_slots, moto_slots, car_overnight, "
                    + "car_monthly, moto_overnight, moto_monthly) values (?, ?, ?, ?, ?, ?, ?, ?, ?)", lot,
                    a.latitude, a.longitude, a.carSlots, a.motoSlots, a.carOvernight, a.carMonthly,
                    a.motoOvernight, a.motoMonthly);
            jdbc.update("insert into user_lots values (?, ?)", userId, lot);
            jdbc.update("delete from owner_applications where user_id = ?", userId);
        });
    }

    private static String text(String value, int max, String message) {
        String clean = value == null ? "" : value.strip();
        if (clean.isEmpty() || clean.length() > max) {
            throw badRequest(message);
        }
        return clean;
    }

    private static int slots(Integer value) {
        int count = value == null ? 0 : value;
        if (count < 0 || count > 100_000) {
            throw badRequest("Số chỗ phải từ 0 đến 100.000");
        }
        return count;
    }

    private static boolean outside(Double value, double min, double max) {
        return value != null && !(value >= min && value <= max);
    }
}
