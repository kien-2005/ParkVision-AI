package com.parkvision;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

import java.util.List;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.HttpMethod;

/**
 * Bang phan quyen: moi dong la mot API va nhung vai tro duoc dung (ADMIN = quan tri, MANAGER = chu bai,
 * STAFF = nhan vien, DRIVER = khach). Vai tro khac phai nhan 403, chua dang nhap phai nhan 401.
 */
class RoleMatrixTest extends IntegrationTest {
    @ParameterizedTest(name = "{0} {1}: chi {2}")
    @CsvSource({
            "GET,    /api/lots,             ADMIN MANAGER STAFF",
            "GET,    /api/cameras,          ADMIN MANAGER STAFF",
            "GET,    /api/status,           ADMIN MANAGER STAFF",
            "GET,    /api/history,          ADMIN MANAGER STAFF",
            "GET,    /api/alerts,           ADMIN MANAGER STAFF",
            "GET,    /api/vehicles,         ADMIN MANAGER STAFF",
            "POST,   /api/lots/1/parking,   ADMIN MANAGER STAFF",
            "GET,    /api/users,            ADMIN MANAGER",
            "POST,   /api/users,            ADMIN MANAGER",
            "GET,    /api/lots/1/revenue,   ADMIN MANAGER",
            "GET,    /api/reports/occupancy, ADMIN MANAGER",
            "PUT,    /api/lots/1,           ADMIN MANAGER",
            "POST,   /api/cameras,          ADMIN MANAGER",
            "DELETE, /api/cameras/999,      ADMIN MANAGER",
            "POST,   /api/lots,             ADMIN",
            "DELETE, /api/lots/999,         ADMIN",
            "GET,    /api/shared-lots,      ADMIN",
            "GET,    /api/favorites,        DRIVER",
    })
    void onlyListedRolesGetThrough(String method, String path, String allowed) throws Exception {
        jdbc.execute("insert into lots (name) values ('Bai thu')");
        List<String> roles = List.of(allowed.split(" "));
        assertEquals(401, status(method, path, null), "chua dang nhap");
        for (String role : new String[] {"ADMIN", "MANAGER", "STAFF", "DRIVER"}) {
            String token = bearer(role);
            assignAllLots();
            int code = status(method, path, token);
            if (roles.contains(role)) {
                assertNotEquals(401, code, role);
                assertNotEquals(403, code, role);
            } else {
                assertEquals(403, code, role);
            }
        }
    }

    private int status(String method, String path, String token) throws Exception {
        var builder = json(request(HttpMethod.valueOf(method), path), "{}");
        if (token != null) {
            builder.header("Authorization", token);
        }
        return mvc.perform(builder).andReturn().getResponse().getStatus();
    }
}
