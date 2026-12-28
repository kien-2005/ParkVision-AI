package com.parkvision;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:postgresql://localhost:5432/parkvision_test",
        "parkvision.ingest-key=test-ingest-key",
        "parkvision.admin-password=test-admin-password",
        "parkvision.alert-check-ms=3600000"})
@AutoConfigureMockMvc
public abstract class IntegrationTest {
    @Autowired
    protected MockMvc mvc;
    @Autowired
    protected JdbcTemplate jdbc;

    @BeforeEach
    void cleanDatabase() {
        if (jdbc.queryForObject("select to_regclass('public.users') is not null", Boolean.class)) {
            jdbc.execute("truncate alerts, slot_events, slots, cameras, areas, lots, users restart identity cascade");
        }
    }

    @Autowired
    protected PasswordEncoder encoder;

    protected long createUser(String username, String role) {
        return jdbc.queryForObject("insert into users (username, password_hash, role) values (?, ?, ?) returning id",
                Long.class, username, encoder.encode("password123"), role);
    }

    /** Tao user voi vai tro cho truoc va tra ve header Authorization. */
    protected String bearer(String role) throws Exception {
        String username = role.toLowerCase() + System.nanoTime();
        createUser(username, role);
        String body = mvc.perform(json(MockMvcRequestBuilders.post("/api/auth/login"),
                "{\"username\":\"" + username + "\",\"password\":\"password123\"}"))
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + JsonPath.read(body, "$.token");
    }

    /** Giao moi bai cho moi tai khoan khong phai Admin (goi sau khi da tao bai va tai khoan). */
    protected void assignAllLots() {
        jdbc.update("insert into user_lots select u.id, l.id from users u cross join lots l where u.role <> 'ADMIN' "
                + "on conflict do nothing");
    }

    protected static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
        return request.contentType(MediaType.APPLICATION_JSON).content(body);
    }
}
