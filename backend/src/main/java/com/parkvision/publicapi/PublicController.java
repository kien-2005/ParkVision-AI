package com.parkvision.publicapi;

import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Khong can dang nhap: chi so tong cua cac bai Admin bat cong khai. */
@RestController
class PublicController {
    record PublicLot(long id, String name, String address, long total, long empty, long occupied, long unknown) {
    }

    private final JdbcTemplate jdbc;

    PublicController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/api/public/lots")
    List<PublicLot> lots() {
        return jdbc.query("""
                select l.id, l.name, l.address, count(s.id),
                    count(*) filter (where s.status = 'EMPTY'),
                    count(*) filter (where s.status = 'OCCUPIED'),
                    count(*) filter (where s.status = 'UNKNOWN')
                from lots l left join areas a on a.lot_id = l.id left join slots s on s.area_id = a.id
                where l.public_visible group by l.id order by l.id""",
                (row, i) -> new PublicLot(row.getLong(1), row.getString(2), row.getString(3), row.getLong(4),
                        row.getLong(5), row.getLong(6), row.getLong(7)));
    }
}
