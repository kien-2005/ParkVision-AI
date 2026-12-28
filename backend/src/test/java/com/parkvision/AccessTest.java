package com.parkvision;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/** Chu bai va nhan vien chi thay bai duoc giao. */
class AccessTest extends IntegrationTest {
    String admin;
    String owner;
    String staff;

    @BeforeEach
    void setUp() throws Exception {
        jdbc.execute("insert into lots (name) values ('Cua toi'), ('Nguoi khac')");
        jdbc.execute("insert into areas (lot_id, name) values (1, 'A'), (2, 'B')");
        jdbc.execute("insert into cameras (lot_id, name) values (1, 'Cam 1'), (2, 'Cam 2')");
        jdbc.execute("insert into slots (area_id, camera_id, code, polygon, status) values "
                + "(1, 1, 'S01', '[[0,0],[1,0],[1,1]]', 'EMPTY'), (2, 2, 'S02', '[[0,0],[1,0],[1,1]]', 'EMPTY')");
        jdbc.execute("insert into slot_events (slot_id, status, at) values (1, 'EMPTY', now()), (2, 'EMPTY', now())");
        jdbc.execute("insert into alerts (camera_id, message, opened_at) values (1, 'mot', now()), (2, 'hai', now())");
        jdbc.execute("insert into tracked_vehicles (camera_id, run_id, track_id, kind, state, first_seen, last_seen, "
                + "max_still_s, trail) values (1, 'r', 1, 'car', 'parked', now(), now(), 70, '[]'), "
                + "(2, 'r', 2, 'car', 'parked', now(), now(), 70, '[]')");
        admin = bearer("ADMIN");
        owner = bearer("MANAGER");
        staff = bearer("STAFF");
        jdbc.execute("insert into user_lots select id, 1 from users where role <> 'ADMIN'");
    }

    @Test
    void listsShowOnlyOwnLot_adminSeesAll() throws Exception {
        for (String who : new String[] {owner, staff}) {
            as(who, "/api/lots").andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].name").value("Cua toi"));
            as(who, "/api/cameras").andExpect(jsonPath("$.length()").value(1));
            as(who, "/api/status").andExpect(jsonPath("$.total").value(1));
            as(who, "/api/status?lotId=2").andExpect(jsonPath("$.total").value(0));
            as(who, "/api/history").andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].code").value("S01"));
            as(who, "/api/alerts").andExpect(jsonPath("$.length()").value(1));
            as(who, "/api/alerts?open=true").andExpect(jsonPath("$.length()").value(1));
            as(who, "/api/vehicles").andExpect(jsonPath("$.length()").value(1));
            as(who, "/api/traffic?from=2020-01-01T00:00:00Z&to=2020-01-02T00:00:00Z").andExpect(status().isOk());
        }
        as(admin, "/api/lots").andExpect(jsonPath("$.length()").value(2));
        as(admin, "/api/alerts").andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void otherLotsThingsAreForbidden() throws Exception {
        for (String url : new String[] {"/api/lots/2/areas", "/api/lots/2/info", "/api/cameras/2/slots",
                "/api/cameras/2/scene", "/api/cameras/2/snapshot", "/api/vehicles/2"}) {
            as(staff, url).andExpect(status().isForbidden());
            as(owner, url).andExpect(status().isForbidden());
        }
        as(owner, "/api/reports/occupancy?lotId=2&from=2020-01-01T00:00:00Z&to=2020-01-02T00:00:00Z")
                .andExpect(status().isForbidden());
        as(staff, "/api/cameras/1/slots").andExpect(status().isOk());
    }

    @Test
    void ownerEditsOwnLotOnly_staffEditsNothing() throws Exception {
        String lot = "{\"name\":\"Ten moi\"}";
        mvc.perform(json(put("/api/lots/1"), lot).header("Authorization", owner)).andExpect(status().isOk());
        mvc.perform(json(put("/api/lots/2"), lot).header("Authorization", owner)).andExpect(status().isForbidden());
        mvc.perform(json(put("/api/lots/1"), lot).header("Authorization", staff)).andExpect(status().isForbidden());
        mvc.perform(json(post("/api/lots"), lot).header("Authorization", owner)).andExpect(status().isForbidden());
        mvc.perform(delete("/api/lots/1").header("Authorization", owner)).andExpect(status().isForbidden());
        mvc.perform(json(post("/api/cameras"), "{\"lotId\":1,\"name\":\"C\"}").header("Authorization", owner))
                .andExpect(status().isCreated());
        mvc.perform(json(post("/api/cameras"), "{\"lotId\":2,\"name\":\"C\"}").header("Authorization", owner))
                .andExpect(status().isForbidden());
        // khong duoc chuyen camera cua minh sang bai nguoi khac
        mvc.perform(json(put("/api/cameras/1"), "{\"lotId\":2,\"name\":\"C\"}").header("Authorization", owner))
                .andExpect(status().isForbidden());
    }

    @Test
    void ownerManagesOnlyOwnStaff() throws Exception {
        String body = "{\"username\":\"nv\",\"password\":\"password123\",\"role\":\"%s\",\"lotIds\":[%d]}";
        mvc.perform(json(post("/api/users"), body.formatted("STAFF", 2)).header("Authorization", owner))
                .andExpect(status().isForbidden());
        mvc.perform(json(post("/api/users"), body.formatted("MANAGER", 1)).header("Authorization", owner))
                .andExpect(status().isForbidden());
        mvc.perform(json(post("/api/users"), body.formatted("STAFF", 1)).header("Authorization", owner))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.lotIds[0]").value(1));
        long other = createUser("la", "STAFF");
        jdbc.update("insert into user_lots values (?, 2)", other);
        as(owner, "/api/users").andExpect(jsonPath("$[?(@.username=='la')]").isEmpty())
                .andExpect(jsonPath("$[?(@.role!='STAFF')]").isEmpty())
                .andExpect(jsonPath("$[?(@.username=='nv')]").isNotEmpty());
        mvc.perform(delete("/api/users/" + other).header("Authorization", owner)).andExpect(status().isForbidden());
        mvc.perform(json(put("/api/users/" + other), "{\"password\":\"matkhaumoi1\"}").header("Authorization", owner))
                .andExpect(status().isForbidden());
        as(staff, "/api/users").andExpect(status().isForbidden());
        mvc.perform(json(put("/api/users/" + other), "{\"lotIds\":[1,2]}").header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.lotIds.length()").value(2));
    }

    private ResultActions as(String who, String url) throws Exception {
        return mvc.perform(get(url).header("Authorization", who));
    }
}
