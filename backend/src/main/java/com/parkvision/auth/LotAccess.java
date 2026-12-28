package com.parkvision.auth;

import java.util.LinkedHashSet;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/** Noi duy nhat tra loi "tai khoan nay duoc dung bai nao". Admin: moi bai. */
@Component
public class LotAccess {
    private final JdbcTemplate jdbc;

    LotAccess(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public long userId() {
        return Long.parseLong(SecurityContextHolder.getContext().getAuthentication().getName());
    }

    public boolean isAdmin() {
        return SecurityContextHolder.getContext().getAuthentication().getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }

    /** Luon co -1 de danh sach khong rong trong cau "in (...)". */
    public Set<Long> lots() {
        Set<Long> ids = new LinkedHashSet<>(isAdmin()
                ? jdbc.queryForList("select id from lots", Long.class)
                : jdbc.queryForList("select lot_id from user_lots where user_id = ?", Long.class, userId()));
        ids.add(-1L);
        return ids;
    }

    /** "(1,2,-1)" de ghep vao SQL; chi gom so. */
    public String sqlLots() {
        return lots().stream().map(String::valueOf).collect(Collectors.joining(",", "(", ")"));
    }

    public Set<Long> cameras() {
        Set<Long> ids = new LinkedHashSet<>(jdbc.queryForList(
                "select id from cameras where lot_id in " + sqlLots(), Long.class));
        ids.add(-1L);
        return ids;
    }

    public void require(Long lotId) {
        if (!isAdmin() && (lotId == null || !lots().contains(lotId))) {
            throw new AccessDeniedException("Khong co quyen voi bai nay");
        }
    }

    /** Dung cho WebSocket, noi khong co SecurityContext. */
    public boolean canWatch(long userId, long cameraId) {
        return jdbc.queryForObject("select exists (select 1 from users where id = ? and role = 'ADMIN') "
                + "or exists (select 1 from user_lots u join cameras c on c.lot_id = u.lot_id "
                + "where u.user_id = ? and c.id = ?)", Boolean.class, userId, userId, cameraId);
    }
}
