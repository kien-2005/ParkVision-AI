package com.parkvision.tracking;

import com.parkvision.auth.LotAccess;
import static com.parkvision.common.ApiErrors.badRequest;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

/** Luu luong qua vach theo gio va theo loai xe. */
@RestController
class TrafficController {
    record Hour(Instant hour, long in, long out) {
    }

    record Kind(String kind, long count) {
    }

    /** Xe dung tu 60 giay tro len duoc coi la do. */
    record Stops(long count, double avgSeconds) {
    }

    record Traffic(List<Hour> hours, List<Kind> kinds, Stops stops) {
    }

    private final JdbcTemplate jdbc;

    private final LotAccess access;

    TrafficController(JdbcTemplate jdbc, LotAccess access) {
        this.access = access;
        this.jdbc = jdbc;
    }

    @GetMapping("/api/traffic")
    Traffic traffic(@RequestParam Instant from, @RequestParam Instant to,
                    @RequestParam(required = false) Long lotId) {
        if (!from.isBefore(to) || Duration.between(from, to).compareTo(Duration.ofDays(31)) > 0) {
            throw badRequest("Khoang thoi gian phai tu truoc den sau va toi da 31 ngay");
        }
        List<Object> args = new ArrayList<>(List.of(Timestamp.from(from), Timestamp.from(to)));
        String where = " from crossing_events e join cameras c on c.id = e.camera_id where e.at >= ? and e.at < ?";
        String mine = " and c.lot_id in " + access.sqlLots();
        where += mine;
        if (lotId != null) {
            where += " and c.lot_id = ?";
            args.add(lotId);
        }
        List<Hour> hours = jdbc.query("select date_trunc('hour', e.at) h, "
                        + "count(*) filter (where e.direction = 'in'), count(*) filter (where e.direction = 'out')"
                        + where + " group by h order by h",
                (row, i) -> new Hour(row.getTimestamp(1).toInstant(), row.getLong(2), row.getLong(3)), args.toArray());
        List<Kind> kinds = jdbc.query("select e.kind, count(*) n" + where + " group by e.kind order by n desc, e.kind",
                (row, i) -> new Kind(row.getString(1), row.getLong(2)), args.toArray());
        String parked = " from tracked_vehicles v join cameras c on c.id = v.camera_id "
                + "where v.max_still_s >= 60 and v.last_seen >= ? and v.first_seen < ?"
                + mine + (lotId != null ? " and c.lot_id = ?" : "");
        Stops stops = jdbc.queryForObject("select count(*), coalesce(avg(v.max_still_s), 0)" + parked,
                (row, i) -> new Stops(row.getLong(1), row.getDouble(2)), args.toArray());
        return new Traffic(hours, kinds, stops);
    }
}
