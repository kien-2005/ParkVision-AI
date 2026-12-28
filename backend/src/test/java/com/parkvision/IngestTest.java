package com.parkvision;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.parkvision.alert.AlertService;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

class IngestTest extends IntegrationTest {
    @Autowired
    AlertService alerts;
    String staff;

    @BeforeEach
    void setUp() throws Exception {
        staff = bearer("STAFF");
        jdbc.execute("insert into lots (name) values ('Penny')");
        jdbc.execute("insert into areas (lot_id, name) values (1, 'A')");
        jdbc.execute("insert into cameras (lot_id, name) values (1, 'Cam 1')");
        jdbc.execute("insert into slots (area_id, camera_id, code, polygon) values "
                + "(1, 1, 'S01', '[[0,0],[1,0],[1,1]]'), (1, 1, 'S02', '[[0,0],[1,0],[1,1]]')");
        assignAllLots();
    }

    @Test
    void wrongKey_401() throws Exception {
        send("nope", "{\"S01\":0}").andExpect(status().isUnauthorized());
    }

    @Test
    void unknownCode_400_nothingSaved() throws Exception {
        send("test-ingest-key", "{\"S01\":1,\"S99\":0}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("S99")));
        assertEquals(0, count("select count(*) from slot_events"));
    }

    @Test
    void invalidValue_400() throws Exception {
        send("test-ingest-key", "{\"S01\":2}").andExpect(status().isBadRequest());
    }

    @Test
    void sameStatusTwice_oneEvent() throws Exception {
        send("test-ingest-key", "{\"S01\":1}").andExpect(status().isNoContent());
        send("test-ingest-key", "{\"S01\":1}").andExpect(status().isNoContent());
        assertEquals(1, count("select count(*) from slot_events"));
    }

    @Test
    void statusCounts() throws Exception {
        send("test-ingest-key", "{\"S01\":1}");
        mvc.perform(get("/api/status").header("Authorization", staff))
                .andExpect(jsonPath("$.total").value(2)).andExpect(jsonPath("$.occupied").value(1))
                .andExpect(jsonPath("$.empty").value(0)).andExpect(jsonPath("$.unknown").value(1))
                .andExpect(jsonPath("$.occupancyRate").value(1.0))
                .andExpect(jsonPath("$.slots[0].code").value("S01"));
        mvc.perform(get("/api/status?lotId=99").header("Authorization", staff))
                .andExpect(jsonPath("$.total").value(0));
        mvc.perform(get("/api/history?slotId=1").header("Authorization", staff))
                .andExpect(jsonPath("$[0].status").value("OCCUPIED")).andExpect(jsonPath("$[0].code").value("S01"));
    }

    @Test
    void silentCamera_opensOneAlert_slotsUnknown() throws Exception {
        send("test-ingest-key", "{\"S01\":1,\"S02\":0}");
        alerts.check(Instant.now().plusSeconds(10));
        assertEquals(0, count("select count(*) from alerts"));
        alerts.check(Instant.now().plusSeconds(60));
        alerts.check(Instant.now().plusSeconds(90));
        assertEquals(1, count("select count(*) from alerts where closed_at is null"));
        assertEquals(2, count("select count(*) from slots where status = 'UNKNOWN'"));
        assertEquals(4, count("select count(*) from slot_events"));
        mvc.perform(get("/api/alerts?open=true").header("Authorization", staff))
                .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].cameraId").value(1));
    }

    @Test
    void signalBack_closesAlert() throws Exception {
        send("test-ingest-key", "{\"S01\":1}");
        alerts.check(Instant.now().plusSeconds(60));
        send("test-ingest-key", "{\"S01\":1}");
        assertEquals(0, count("select count(*) from alerts where closed_at is null"));
        assertEquals(1, count("select count(*) from slots where status = 'OCCUPIED'"));
    }

    @Test
    void gapIsStampedAtTimeout_notAtDetection() throws Exception {
        send("test-ingest-key", "{\"S01\":1}");
        jdbc.execute("update cameras set last_seen_at = now() - interval '10 hours'");
        alerts.check(Instant.now());
        assertEquals(1, count("select count(*) from slot_events e, cameras c where e.status = 'UNKNOWN' "
                + "and e.at = c.last_seen_at + interval '30 seconds'"));
    }

    @Test
    void readingAfterGapRecordsUnknownFirst() throws Exception {
        send("test-ingest-key", "{\"S01\":1}");
        jdbc.execute("update cameras set last_seen_at = now() - interval '10 hours'");
        send("test-ingest-key", "{\"S01\":1}").andExpect(status().isNoContent());
        assertEquals(1, count("select count(*) from slot_events where status = 'UNKNOWN'"));
        assertEquals(1, count("select count(*) from slots where status = 'OCCUPIED'"));
        assertEquals(0, count("select count(*) from alerts where closed_at is null"));
    }

    @Test
    void cameraThatNeverSentRaisesAlert() {
        alerts.check(Instant.now().plusSeconds(10));
        assertEquals(0, count("select count(*) from alerts"));
        alerts.check(Instant.now().plusSeconds(60));
        assertEquals(1, count("select count(*) from alerts where closed_at is null"));
    }

    private ResultActions send(String key, String slots) throws Exception {
        return mvc.perform(json(post("/api/ingest/cameras/1"), "{\"slots\":" + slots + "}").header("X-Ingest-Key", key));
    }

    private int count(String sql) {
        return jdbc.queryForObject(sql, Integer.class);
    }

    @Test
    void aiReadsSlotsDrawnOnWeb() throws Exception {
        mvc.perform(get("/api/ingest/cameras/1/slots").header("X-Ingest-Key", "test-ingest-key"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slots.length()").value(2))
                .andExpect(jsonPath("$.slots[0].id").value("S01"))
                .andExpect(jsonPath("$.slots[0].polygon[1][0]").value(1.0));
        mvc.perform(get("/api/ingest/cameras/1/slots").header("X-Ingest-Key", "nope"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/ingest/cameras/9/slots").header("X-Ingest-Key", "test-ingest-key"))
                .andExpect(status().isNotFound());
    }
}
