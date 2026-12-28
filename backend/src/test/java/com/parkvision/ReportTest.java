package com.parkvision;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

class ReportTest extends IntegrationTest {
    static final String RANGE = "lotId=1&from=2026-01-01T10:00:00Z&to=2026-01-01T12:00:00Z";
    String manager;

    @BeforeEach
    void setUp() throws Exception {
        manager = bearer("MANAGER");
        jdbc.execute("insert into lots (name) values ('Penny')");
        jdbc.execute("insert into areas (lot_id, name) values (1, 'A')");
        jdbc.execute("insert into cameras (lot_id, name) values (1, 'Cam 1')");
        jdbc.execute("insert into slots (area_id, camera_id, code, polygon) values (1, 1, 'S01', '[]')");
        assignAllLots();
    }

    @Test
    void halfHourOccupied_rateHalf_andStateCarriesOver() throws Exception {
        event("OCCUPIED", "10:00");
        event("EMPTY", "10:30");
        report(RANGE).andExpect(jsonPath("$[0].hour").value("2026-01-01T10:00:00Z"))
                .andExpect(jsonPath("$[0].occupancyRate").value(0.5))
                .andExpect(jsonPath("$[1].occupancyRate").value(0.0));
    }

    @Test
    void stateBeforeRangeIsUsed() throws Exception {
        event("OCCUPIED", "09:00");
        report(RANGE).andExpect(jsonPath("$.length()").value(2)).andExpect(jsonPath("$[1].occupancyRate").value(1.0));
    }

    @Test
    void unknownTimeExcluded() throws Exception {
        event("OCCUPIED", "10:00");
        event("UNKNOWN", "10:30");
        report(RANGE).andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].occupancyRate").value(1.0));
    }

    @Test
    void csvHasHeaderAndRows() throws Exception {
        event("OCCUPIED", "10:00");
        String csv = report(RANGE + "&format=csv")
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"occupancy.csv\""))
                .andReturn().getResponse().getContentAsString();
        assertEquals("hour,occupancyRate\n2026-01-01T10:00:00Z,1.0000\n2026-01-01T11:00:00Z,1.0000\n", csv);
    }

    @Test
    void fromAfterTo_400() throws Exception {
        report("lotId=1&from=2026-01-02T00:00:00Z&to=2026-01-01T00:00:00Z").andExpect(status().isBadRequest());
    }

    @Test
    void staffForbidden() throws Exception {
        mvc.perform(get("/api/reports/occupancy?" + RANGE).header("Authorization", bearer("STAFF")))
                .andExpect(status().isForbidden());
    }

    private void event(String status, String time) {
        jdbc.update("insert into slot_events (slot_id, status, at) values (1, ?, ?::timestamptz)",
                status, "2026-01-01T" + time + ":00Z");
    }

    private ResultActions report(String query) throws Exception {
        return mvc.perform(get("/api/reports/occupancy?" + query).header("Authorization", manager));
    }
}
