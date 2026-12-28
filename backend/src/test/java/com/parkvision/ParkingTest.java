package com.parkvision;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

class ParkingTest extends IntegrationTest {
    String owner;
    String staff;

    @BeforeEach
    void setUp() throws Exception {
        jdbc.execute("insert into lots (name) values ('Penny'), ('Khac')");
        jdbc.execute("insert into lot_info (lot_id, price_per_hour) values (1, 5)");
        owner = bearer("MANAGER");
        staff = bearer("STAFF");
        jdbc.execute("insert into user_lots select id, 1 from users");
    }

    @Test
    void enterAndExit_chargesEveryStartedHour() throws Exception {
        enter(staff, 1, " sv-12 abc ").andExpect(status().isCreated()).andExpect(jsonPath("$.plate").value("SV12ABC"))
                .andExpect(jsonPath("$.fee").value(5.0));
        enter(staff, 1, "SV12ABC").andExpect(status().isConflict());
        jdbc.execute("update parking_sessions set entered_at = now() - interval '61 minutes'");
        // gia doi sau khi xe vao khong anh huong
        jdbc.execute("update lot_info set price_per_hour = 100");
        mvc.perform(post("/api/lots/1/parking/1/exit").header("Authorization", staff))
                .andExpect(status().isOk()).andExpect(jsonPath("$.fee").value(10.0))
                .andExpect(jsonPath("$.exitedAt").isNotEmpty());
        mvc.perform(post("/api/lots/1/parking/1/exit").header("Authorization", staff)).andExpect(status().isNotFound());
        mvc.perform(get("/api/lots/1/parking").header("Authorization", staff)).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void badPlateAndOtherLotRefused() throws Exception {
        enter(staff, 1, "  -- ").andExpect(status().isBadRequest());
        enter(staff, 2, "AB123").andExpect(status().isForbidden());
    }

    @Test
    void onlyOwnerCancels_andSessionMustBelongToLot() throws Exception {
        enter(staff, 1, "AB123").andExpect(status().isCreated());
        mvc.perform(delete("/api/lots/1/parking/1").header("Authorization", staff)).andExpect(status().isForbidden());
        jdbc.execute("insert into parking_sessions (lot_id, plate, entered_at, price_per_hour) values (2, 'X1', now(), 5)");
        mvc.perform(post("/api/lots/1/parking/2/exit").header("Authorization", staff)).andExpect(status().isNotFound());
        mvc.perform(delete("/api/lots/1/parking/1").header("Authorization", owner)).andExpect(status().isNoContent());
    }

    @Test
    void revenueByDay_ownerOnly() throws Exception {
        jdbc.execute("insert into parking_sessions (lot_id, plate, entered_at, exited_at, price_per_hour, fee) values "
                + "(1, 'A', '2026-01-01T08:00Z', '2026-01-01T09:00Z', 5, 5), "
                + "(1, 'B', '2026-01-01T20:00Z', '2026-01-01T23:30Z', 5, 20), "
                + "(1, 'C', '2026-01-02T08:00Z', null, 5, null), "
                + "(2, 'D', '2026-01-01T08:00Z', '2026-01-01T09:00Z', 5, 99)");
        String url = "/api/lots/1/revenue?from=2026-01-01T00:00:00Z&to=2026-01-05T00:00:00Z&zone=";
        mvc.perform(get(url + "UTC").header("Authorization", owner)).andExpect(jsonPath("$.total").value(25.0))
                .andExpect(jsonPath("$.count").value(2)).andExpect(jsonPath("$.days.length()").value(1));
        // 23:30Z la ngay hom sau o Bucharest
        mvc.perform(get(url + "Europe/Bucharest").header("Authorization", owner))
                .andExpect(jsonPath("$.days.length()").value(2)).andExpect(jsonPath("$.days[1].day").value("2026-01-02"));
        mvc.perform(get(url + "Sai/Vung").header("Authorization", owner)).andExpect(status().isBadRequest());
        mvc.perform(get(url + "UTC").header("Authorization", staff)).andExpect(status().isForbidden());
    }

    private ResultActions enter(String who, int lot, String plate) throws Exception {
        return mvc.perform(json(post("/api/lots/" + lot + "/parking"), "{\"plate\":\"" + plate + "\"}")
                .header("Authorization", who));
    }
}
