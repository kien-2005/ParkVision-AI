package com.parkvision.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Map;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Moi duong dan co ma bai, khu vuc, camera hoac xe deu bi chan neu khong thuoc bai duoc giao. */
@Configuration
class LotGuard implements WebMvcConfigurer, HandlerInterceptor {
    private static final Map<String, String> LOT_OF = Map.of(
            "/api/lots/{id}", "select id from lots where id = ?",
            "/api/areas/{id}", "select lot_id from areas where id = ?",
            "/api/cameras/{id}", "select lot_id from cameras where id = ?",
            "/api/vehicles/{id}", "select c.lot_id from tracked_vehicles v join cameras c on c.id = v.camera_id where v.id = ?");

    private final LotAccess access;
    private final JdbcTemplate jdbc;

    LotGuard(LotAccess access, JdbcTemplate jdbc) {
        this.access = access;
        this.jdbc = jdbc;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/api/lots/**", "/api/areas/**", "/api/cameras/**", "/api/vehicles/**");
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        String pattern = String.valueOf(request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE));
        Map<?, ?> variables = (Map<?, ?>) request.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE);
        String id = variables == null ? null : (String) variables.get("id");
        if (id == null || !id.matches("\\d{1,18}")) {
            return true;
        }
        LOT_OF.forEach((prefix, sql) -> {
            if (pattern.startsWith(prefix)) {
                // khong tim thay thi de controller tra 404
                jdbc.queryForList(sql, Long.class, Long.parseLong(id)).forEach(access::require);
            }
        });
        return true;
    }
}
