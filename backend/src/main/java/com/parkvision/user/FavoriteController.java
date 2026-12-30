package com.parkvision.user;

import static com.parkvision.common.ApiErrors.notFound;

import com.parkvision.auth.LotAccess;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

/** Bai tai xe da luu. Chi luu duoc bai dang cong khai. */
@RestController
@RequestMapping("/api/favorites")
class FavoriteController {
    private final JdbcTemplate jdbc;
    private final LotAccess access;

    FavoriteController(JdbcTemplate jdbc, LotAccess access) {
        this.jdbc = jdbc;
        this.access = access;
    }

    @GetMapping
    List<Long> list() {
        return jdbc.queryForList("select f.lot_id from favorites f join lots l on l.id = f.lot_id "
                + "where f.user_id = ? and l.public_visible order by f.lot_id", Long.class, access.userId());
    }

    @PutMapping("/{lotId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void add(@PathVariable long lotId) {
        if (!jdbc.queryForObject("select exists (select 1 from lots where id = ? and public_visible)",
                Boolean.class, lotId)) {
            throw notFound("Không có bãi " + lotId);
        }
        jdbc.update("insert into favorites values (?, ?) on conflict do nothing", access.userId(), lotId);
    }

    @DeleteMapping("/{lotId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@PathVariable long lotId) {
        jdbc.update("delete from favorites where user_id = ? and lot_id = ?", access.userId(), lotId);
    }
}
