package com.parkvision;

import org.junit.jupiter.api.BeforeEach;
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
}
