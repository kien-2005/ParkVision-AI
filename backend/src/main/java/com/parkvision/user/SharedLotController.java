package com.parkvision.user;

import static com.parkvision.common.ApiErrors.badRequest;
import static com.parkvision.common.ApiErrors.conflict;
import static com.parkvision.common.ApiErrors.notFound;

import com.parkvision.auth.LotAccess;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

/** Bai do cong dong chia se: ai dang nhap cung gui duoc, Admin duyet roi moi hien cho khach. */
@RestController
class SharedLotController {
    private static final String COLUMNS = "s.id, s.name, s.address, s.latitude, s.longitude, s.kind, s.payment, "
            + "s.price, s.rating, s.comment";
    private static final int MAX_WAITING = 5;

    private final JdbcTemplate jdbc;
    private final LotAccess access;

    SharedLotController(JdbcTemplate jdbc, LotAccess access) {
        this.jdbc = jdbc;
        this.access = access;
    }

    record Shared(String name, String address, Double latitude, Double longitude, String kind, String payment,
                  Double price, Integer rating, String comment) {
    }

    @PostMapping("/api/shared-lots")
    @ResponseStatus(HttpStatus.CREATED)
    void share(@RequestBody Shared lot) {
        String name = text(lot.name(), 100, "Hãy nhập tên bãi (tối đa 100 ký tự)");
        String address = text(lot.address(), 200, "Hãy nhập địa chỉ (tối đa 200 ký tự)");
        if (lot.latitude() == null || lot.longitude() == null || !within(lot.latitude(), -90, 90)
                || !within(lot.longitude(), -180, 180)) {
            throw badRequest("Hãy ghim vị trí bãi trên bản đồ");
        }
        if (lot.kind() == null || !Set.of("OUTDOOR", "INDOOR", "BASEMENT").contains(lot.kind())
                || lot.payment() == null || !Set.of("PER_VISIT", "HOURLY", "MONTHLY", "FREE").contains(lot.payment())) {
            throw badRequest("Loại hình hoặc cách thanh toán không hợp lệ");
        }
        Double price = lot.payment().equals("FREE") ? null : lot.price();
        if (price != null && !within(price, 0, 100_000_000)) {
            throw badRequest("Giá phải từ 0 đến 100.000.000 đ");
        }
        if (lot.rating() != null && !within(lot.rating(), 1, 5)) {
            throw badRequest("Đánh giá từ 1 đến 5 sao");
        }
        String comment = lot.comment() == null || lot.comment().isBlank() ? null
                : text(lot.comment(), 500, "Nhận xét tối đa 500 ký tự");
        // gioi han de mot tai khoan khong lam ngap danh sach cho duyet
        if (jdbc.queryForObject("select count(*) from shared_lots where user_id = ? and not approved",
                Integer.class, access.userId()) >= MAX_WAITING) {
            throw conflict("Bạn đang có " + MAX_WAITING + " bãi chờ duyệt, hãy đợi admin xử lý");
        }
        jdbc.update("insert into shared_lots (user_id, name, address, latitude, longitude, kind, payment, price, "
                        + "rating, comment) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", access.userId(), name, address,
                lot.latitude(), lot.longitude(), lot.kind(), lot.payment(), price, lot.rating(), comment);
    }

    /** Cho khach: chi bai da duyet, khong kem nguoi gui. */
    @GetMapping("/api/public/shared-lots")
    List<Map<String, Object>> approved() {
        return jdbc.queryForList("select " + COLUMNS + " from shared_lots s where s.approved order by s.id");
    }

    @GetMapping("/api/shared-lots")
    List<Map<String, Object>> all() {
        return jdbc.queryForList("select " + COLUMNS + ", s.approved, u.username from shared_lots s "
                + "join users u on u.id = s.user_id order by s.approved, s.id");
    }

    @PostMapping("/api/shared-lots/{id}/approve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void approve(@PathVariable long id) {
        changed(jdbc.update("update shared_lots set approved = true where id = ?", id), id);
    }

    @DeleteMapping("/api/shared-lots/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@PathVariable long id) {
        changed(jdbc.update("delete from shared_lots where id = ?", id), id);
    }

    private static void changed(int rows, long id) {
        if (rows == 0) {
            throw notFound("Không có bãi chia sẻ " + id);
        }
    }

    private static boolean within(double value, double min, double max) {
        return value >= min && value <= max;
    }

    private static String text(String value, int max, String message) {
        if (value == null || value.isBlank() || value.strip().length() > max) {
            throw badRequest(message);
        }
        return value.strip();
    }
}
