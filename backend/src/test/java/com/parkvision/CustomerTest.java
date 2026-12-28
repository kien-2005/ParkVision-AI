package com.parkvision;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class CustomerTest extends IntegrationTest {
    static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, 1, 2};
    static final String INFO = "{\"latitude\":47.65,\"longitude\":26.25,\"pricePerHour\":5,\"openingHours\":\"06:00-22:00\"}";
    String admin;
    String staff;

    @BeforeEach
    void setUp() throws Exception {
        admin = bearer("ADMIN");
        staff = bearer("STAFF");
        jdbc.execute("insert into lots (name, public_visible) values ('Penny', true), ('Kin', false)");
        jdbc.execute("insert into areas (lot_id, name) values (1, 'A'), (2, 'B')");
        jdbc.execute("insert into cameras (lot_id, name, last_seen_at) values (1, 'Cam 1', now()), (2, 'Cam 2', now())");
        jdbc.execute("insert into slots (area_id, camera_id, code, polygon, status) values "
                + "(1, 1, 'S01', '[[0,0],[1,0],[1,1]]', 'EMPTY'), (1, 1, 'S02', '[[2,0],[3,0],[3,1]]', 'OCCUPIED'), "
                + "(2, 2, 'S01', '[[0,0],[1,0],[1,1]]', 'EMPTY')");
        assignAllLots();
    }

    @Test
    void adminSetsInfo_guestsSeeIt() throws Exception {
        saveInfo(admin, INFO).andExpect(status().isNoContent());
        saveInfo(admin, INFO.replace("\"pricePerHour\":5", "\"pricePerHour\":7")).andExpect(status().isNoContent());
        mvc.perform(get("/api/lots/1/info").header("Authorization", staff)).andExpect(jsonPath("$.pricePerHour").value(7.0));
        mvc.perform(get("/api/public/lots"))
                .andExpect(jsonPath("$[0].latitude").value(47.65)).andExpect(jsonPath("$[0].openingHours").value("06:00-22:00"))
                .andExpect(jsonPath("$[0].updatedAt").isNotEmpty()).andExpect(jsonPath("$[0].hasImage").value(false));
    }

    @Test
    void onlyAdminEdits_andBadValuesRejected() throws Exception {
        saveInfo(staff, INFO).andExpect(status().isForbidden());
        saveInfo(admin, INFO.replace("47.65", "97")).andExpect(status().isBadRequest());
        saveInfo(admin, INFO.replace("\"pricePerHour\":5", "\"pricePerHour\":-1")).andExpect(status().isBadRequest());
        saveInfo(admin, "{\"latitude\":47.65}").andExpect(status().isBadRequest());  // toa do phai du cap
        saveInfo(admin, "{}").andExpect(status().isNoContent());  // bo trong het thi duoc
    }

    @Test
    void detailHasSlots_onlyForPublicLots() throws Exception {
        mvc.perform(get("/api/public/lots/1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.lot.total").value(2)).andExpect(jsonPath("$.lot.empty").value(1))
                .andExpect(jsonPath("$.cameras.length()").value(1))
                .andExpect(jsonPath("$.cameras[0].slots[1].code").value("S02"))
                .andExpect(jsonPath("$.cameras[0].slots[1].status").value("OCCUPIED"))
                .andExpect(jsonPath("$.cameras[0].slots[1].polygon[0][0]").value(2.0));
        mvc.perform(get("/api/public/lots/2")).andExpect(status().isNotFound());
        mvc.perform(get("/api/public/lots/99")).andExpect(status().isNotFound());
    }

    @Test
    void image_uploadedByAdmin_servedOnlyForPublicLots() throws Exception {
        mvc.perform(get("/api/public/lots/1/image")).andExpect(status().isNotFound());
        upload(1, staff).andExpect(status().isForbidden());
        upload(1, admin).andExpect(status().isNoContent());
        upload(2, admin).andExpect(status().isNoContent());
        mvc.perform(get("/api/public/lots/1/image")).andExpect(status().isOk()).andExpect(content().bytes(JPEG));
        mvc.perform(get("/api/public/lots/2/image")).andExpect(status().isNotFound());
        mvc.perform(get("/api/public/lots")).andExpect(jsonPath("$[0].hasImage").value(true));
        mvc.perform(put("/api/lots/1/image").contentType(MediaType.IMAGE_JPEG).content(new byte[] {1, 2})
                .header("Authorization", admin)).andExpect(status().isBadRequest());
    }

    private org.springframework.test.web.servlet.ResultActions saveInfo(String who, String body) throws Exception {
        return mvc.perform(json(put("/api/lots/1/info"), body).header("Authorization", who));
    }

    private org.springframework.test.web.servlet.ResultActions upload(int lot, String who) throws Exception {
        return mvc.perform(put("/api/lots/" + lot + "/image").contentType(MediaType.IMAGE_JPEG).content(JPEG)
                .header("Authorization", who));
    }
}
