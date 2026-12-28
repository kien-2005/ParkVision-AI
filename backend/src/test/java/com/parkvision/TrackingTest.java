package com.parkvision;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.parkvision.alert.AlertService;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

class TrackingTest extends IntegrationTest {
    static final String SCENE = """
            {"lines":[{"id":"L1","a":[10,60],"b":[50,60]}],
             "zones":[{"id":"Z1","polygon":[[0,0],[20,0],[20,20]]}]}""";

    @Autowired
    AlertService alerts;
    String admin;
    String staff;

    @BeforeEach
    void setUp() throws Exception {
        admin = bearer("ADMIN");
        staff = bearer("STAFF");
        jdbc.execute("insert into lots (name) values ('Penny'), ('Kin')");
        jdbc.execute("insert into areas (lot_id, name) values (1, 'A')");
        jdbc.execute("insert into cameras (lot_id, name) values (1, 'Cam 1')");
        jdbc.execute("insert into slots (area_id, camera_id, code, polygon, status) values "
                + "(1, 1, 'S01', '[[0,0],[1,0],[1,1]]', 'EMPTY')");
        saveScene(admin, SCENE).andExpect(status().isOk());
        assignAllLots();
    }

    @Test
    void sceneReadByWebAndAi_editedByAdminOnly() throws Exception {
        mvc.perform(get("/api/cameras/1/scene").header("Authorization", staff))
                .andExpect(jsonPath("$.lines[0].id").value("L1"))
                .andExpect(jsonPath("$.zones[0].polygon[1][0]").value(20.0));
        mvc.perform(get("/api/ingest/cameras/1/scene").header("X-Ingest-Key", "test-ingest-key"))
                .andExpect(jsonPath("$.lines[0].b[0]").value(50.0));
        saveScene(staff, SCENE).andExpect(status().isForbidden());
    }

    @Test
    void badScene_400_oldOneKept() throws Exception {
        saveScene(admin, "{\"lines\":[{\"id\":\"L2\",\"a\":[1,1],\"b\":[1,1]}],\"zones\":[]}")
                .andExpect(status().isBadRequest());
        saveScene(admin, "{\"lines\":[],\"zones\":[{\"id\":\"Z\",\"polygon\":[[0,0],[200,0],[1,1]]}]}")
                .andExpect(status().isBadRequest());
        assertEquals(1, count("select count(*) from count_lines"));
    }

    @Test
    void sameVehicleUpdatesOneRow_andTrailGrows() throws Exception {
        track("r1", vehicle(7, "moving", 0, "[10,10]"), "").andExpect(status().isNoContent());
        track("r1", vehicle(7, "stopped", 5, "[11,12]"), "").andExpect(status().isNoContent());
        track("r2", vehicle(7, "moving", 0, "[10,10]"), "").andExpect(status().isNoContent());
        assertEquals(2, count("select count(*) from tracked_vehicles"));
        mvc.perform(get("/api/vehicles?cameraId=1").header("Authorization", staff))
                .andExpect(jsonPath("$.length()").value(2));
        mvc.perform(get("/api/vehicles/1").header("Authorization", staff))
                .andExpect(jsonPath("$.state").value("stopped"))
                .andExpect(jsonPath("$.maxStillSeconds").value(5.0))
                .andExpect(jsonPath("$.trail.length()").value(2));
    }

    @Test
    void crossingCountedOnce_andShownInTraffic() throws Exception {
        String crossing = "{\"type\":\"crossing\",\"line\":\"L1\",\"direction\":\"in\",\"trackId\":7,\"kind\":\"car\"}";
        track("r1", vehicle(7, "moving", 0, "[10,10]"), crossing);
        track("r1", "", crossing);  // gui lai sau loi mang
        assertEquals(1, count("select count(*) from crossing_events"));
        Instant now = Instant.now();
        mvc.perform(get("/api/traffic?from=" + now.minus(1, ChronoUnit.HOURS) + "&to=" + now.plusSeconds(60))
                        .header("Authorization", staff))
                .andExpect(jsonPath("$.hours[0].in").value(1)).andExpect(jsonPath("$.hours[0].out").value(0))
                .andExpect(jsonPath("$.kinds[0].kind").value("car")).andExpect(jsonPath("$.kinds[0].count").value(1));
    }

    @Test
    void trafficReportsAverageStopOfParkedVehicles() throws Exception {
        track("r1", vehicle(1, "parked", 90, "[1,1]") + "," + vehicle(2, "parked", 150, "[2,2]") + ","
                + vehicle(3, "stopped", 5, "[3,3]"), "");
        Instant now = Instant.now();
        mvc.perform(get("/api/traffic?from=" + now.minus(1, ChronoUnit.HOURS) + "&to=" + now.plusSeconds(60))
                        .header("Authorization", staff))
                .andExpect(jsonPath("$.stops.count").value(2)).andExpect(jsonPath("$.stops.avgSeconds").value(120.0));
    }

    @Test
    void invalidTracking_400_nothingSaved() throws Exception {
        track("r1", vehicle(7, "flying", 0, "[10,10]"), "").andExpect(status().isBadRequest());
        assertEquals(0, count("select count(*) from tracked_vehicles"));
        mvc.perform(json(post("/api/ingest/cameras/1/tracking"), "{\"runId\":\"r\"}").header("X-Ingest-Key", "nope"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void violationAlert_closesWhenVehicleLeaves_cameraAlertUnaffected() throws Exception {
        alerts.check(Instant.now().plusSeconds(60));  // mat tin hieu
        String violation = "{\"type\":\"violation\",\"zone\":\"Z1\",\"trackId\":7,\"kind\":\"car\"}";
        track("r1", vehicle(7, "parked", 61, "[10,10]"), violation);
        track("r1", vehicle(7, "parked", 62, "[10,10]"), violation);
        assertEquals(1, count("select count(*) from alerts where type = 'NO_PARKING' and closed_at is null"));
        assertEquals(1, count("select count(*) from alerts where type = 'CAMERA_LOST' and closed_at is null"));
        // goi chi co su kien (khong kem danh sach xe) khong duoc dong canh bao
        mvc.perform(json(post("/api/ingest/cameras/1/tracking"), "{\"runId\":\"r1\"}")
                .header("X-Ingest-Key", "test-ingest-key"));
        assertEquals(1, count("select count(*) from alerts where type = 'NO_PARKING' and closed_at is null"));
        track("r1", vehicle(7, "moving", 0, "[30,30]"), "");
        assertEquals(0, count("select count(*) from alerts where type = 'NO_PARKING' and closed_at is null"));
    }

    @Test
    void publicApiShowsOnlyPublicLots() throws Exception {
        mvc.perform(get("/api/public/lots")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(json(put("/api/lots/1"), "{\"name\":\"Penny\",\"publicVisible\":true}").header("Authorization", admin))
                .andExpect(status().isOk());
        // web cu sua ten khong gui co cong khai: giu nguyen
        mvc.perform(json(put("/api/lots/1"), "{\"name\":\"Penny 2\"}").header("Authorization", admin));
        mvc.perform(get("/api/public/lots"))
                .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].name").value("Penny 2"))
                .andExpect(jsonPath("$[0].total").value(1)).andExpect(jsonPath("$[0].empty").value(1))
                .andExpect(jsonPath("$[0].slots").doesNotExist());
    }

    private ResultActions saveScene(String who, String body) throws Exception {
        return mvc.perform(json(put("/api/cameras/1/scene"), body).header("Authorization", who));
    }

    private static String vehicle(int id, String state, int still, String point) {
        return "{\"id\":%d,\"kind\":\"car\",\"state\":\"%s\",\"stillS\":%d,\"point\":%s}".formatted(id, state, still, point);
    }

    private ResultActions track(String run, String vehicles, String events) throws Exception {
        String body = "{\"runId\":\"%s\",\"vehicles\":[%s],\"events\":[%s]}".formatted(run, vehicles, events);
        return mvc.perform(json(post("/api/ingest/cameras/1/tracking"), body).header("X-Ingest-Key", "test-ingest-key"));
    }

    private int count(String sql) {
        return jdbc.queryForObject(sql, Integer.class);
    }
}
