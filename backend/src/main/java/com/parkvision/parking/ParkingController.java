package com.parkvision.parking;

import static com.parkvision.common.ApiErrors.badRequest;
import static com.parkvision.common.ApiErrors.conflict;
import static com.parkvision.common.ApiErrors.notFound;

import com.parkvision.auth.LotAccess;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.DateTimeException;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.SortedMap;
import java.util.TreeMap;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

/** Xe vao/ra do nhan vien ghi, va doanh thu tu cac luot da cho ra. Quyen theo bai: xem LotGuard. */
@RestController
@RequestMapping("/api/lots/{id}")
class ParkingController {
    record Entry(String plate) {
    }

    /** Luot chua ra: fee la tien tam tinh den luc nay. */
    record Session(long id, String plate, Instant enteredAt, Instant exitedAt, double pricePerHour, double fee,
                   String enteredBy, String exitedBy) {
    }

    record Day(String day, long count, double total) {
    }

    record Revenue(long count, double total, List<Day> days) {
    }

    private final JdbcTemplate jdbc;
    private final LotAccess access;

    ParkingController(JdbcTemplate jdbc, LotAccess access) {
        this.jdbc = jdbc;
        this.access = access;
    }

    @GetMapping("/parking")
    List<Session> parked(@PathVariable long id) {
        requireLot(id);
        return jdbc.query("select * from parking_sessions where lot_id = ? and exited_at is null order by entered_at desc",
                (row, i) -> session(row), id);
    }

    @PostMapping("/parking")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    Session enter(@PathVariable long id, @RequestBody Entry body) {
        requireLot(id);
        String plate = body.plate() == null ? "" : body.plate().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
        if (plate.length() < 2 || plate.length() > 15) {
            throw badRequest("Bien so phai co 2 den 15 chu va so");
        }
        List<Long> created = jdbc.queryForList("""
                insert into parking_sessions (lot_id, plate, entered_at, price_per_hour, entered_by)
                values (?, ?, now(), coalesce((select price_per_hour from lot_info where lot_id = ?), 0),
                    (select username from users where id = ?))
                on conflict (lot_id, plate) where exited_at is null do nothing returning id""",
                Long.class, id, plate, id, access.userId());
        if (created.isEmpty()) {
            throw conflict("Xe " + plate + " dang o trong bai");
        }
        return find(id, created.getFirst());
    }

    @PostMapping("/parking/{sessionId}/exit")
    @Transactional
    Session exit(@PathVariable long id, @PathVariable long sessionId) {
        Session open = jdbc.query("select * from parking_sessions where id = ? and lot_id = ? and exited_at is null "
                        + "for update", (row, i) -> session(row), sessionId, id)
                .stream().findFirst().orElseThrow(() -> notFound("Khong co luot dang gui " + sessionId));
        Instant now = Instant.now();
        jdbc.update("update parking_sessions set exited_at = ?, fee = ?, exited_by = (select username from users where id = ?) "
                + "where id = ?", Timestamp.from(now), fee(open.pricePerHour(), open.enteredAt(), now), access.userId(), sessionId);
        return find(id, sessionId);
    }

    /** Huy luot ghi nham. Chi chu bai va Admin (SecurityConfig). */
    @DeleteMapping("/parking/{sessionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancel(@PathVariable long id, @PathVariable long sessionId) {
        if (jdbc.update("delete from parking_sessions where id = ? and lot_id = ? and exited_at is null", sessionId, id) == 0) {
            throw notFound("Khong co luot dang gui " + sessionId);
        }
    }

    @GetMapping("/revenue")
    Revenue revenue(@PathVariable long id, @RequestParam Instant from, @RequestParam Instant to,
                    @RequestParam(defaultValue = "UTC") String zone) {
        requireLot(id);
        if (!from.isBefore(to) || Duration.between(from, to).compareTo(Duration.ofDays(366)) > 0) {
            throw badRequest("from phai truoc to va khoang toi da 366 ngay");
        }
        ZoneId place;
        try {
            place = ZoneId.of(zone);
        } catch (DateTimeException e) {
            throw badRequest("Mui gio khong hop le: " + zone);
        }
        SortedMap<String, double[]> days = new TreeMap<>(); // ngay -> {so luot, tien}
        jdbc.query("select exited_at, fee from parking_sessions where lot_id = ? and exited_at >= ? and exited_at < ?",
                row -> {
                    String day = row.getTimestamp(1).toInstant().atZone(place).toLocalDate().toString();
                    double[] total = days.computeIfAbsent(day, d -> new double[2]);
                    total[0]++;
                    total[1] += row.getDouble(2);
                }, id, Timestamp.from(from), Timestamp.from(to));
        List<Day> list = days.entrySet().stream()
                .map(e -> new Day(e.getKey(), (long) e.getValue()[0], e.getValue()[1])).toList();
        return new Revenue(list.stream().mapToLong(Day::count).sum(), list.stream().mapToDouble(Day::total).sum(), list);
    }

    private void requireLot(long id) {
        if (!jdbc.queryForObject("select exists (select 1 from lots where id = ?)", Boolean.class, id)) {
            throw notFound("Khong co bai " + id);
        }
    }

    private Session find(long lot, long sessionId) {
        return jdbc.query("select * from parking_sessions where id = ? and lot_id = ?",
                (row, i) -> session(row), sessionId, lot).getFirst();
    }

    /** Moi gio bat dau tinh mot gio, toi thieu mot gio. */
    private static double fee(double pricePerHour, Instant from, Instant to) {
        return pricePerHour * Math.max(1, Math.ceil(Duration.between(from, to).toMillis() / 3_600_000.0));
    }

    private static Session session(ResultSet row) throws SQLException {
        Instant entered = row.getTimestamp("entered_at").toInstant();
        Timestamp exited = row.getTimestamp("exited_at");
        double price = row.getDouble("price_per_hour");
        return new Session(row.getLong("id"), row.getString("plate"), entered, exited == null ? null : exited.toInstant(),
                price, exited == null ? fee(price, entered, Instant.now()) : row.getDouble("fee"),
                row.getString("entered_by"), row.getString("exited_by"));
    }
}
