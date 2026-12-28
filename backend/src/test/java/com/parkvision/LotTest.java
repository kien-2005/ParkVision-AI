package com.parkvision;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class LotTest extends IntegrationTest {
    String admin;

    @BeforeEach
    void setUp() throws Exception {
        admin = bearer("ADMIN");
        mvc.perform(json(post("/api/lots"), "{\"name\":\"Penny\"}").header("Authorization", admin))
                .andExpect(status().isCreated());
        mvc.perform(json(post("/api/lots/1/areas"), "{\"name\":\"A\"}").header("Authorization", admin))
                .andExpect(status().isCreated());
        mvc.perform(json(post("/api/cameras"), "{\"lotId\":1,\"name\":\"Cam 1\"}").header("Authorization", admin))
                .andExpect(status().isCreated());
    }

    @Test
    void staffCannotCreateLot_403_butCanRead() throws Exception {
        String staff = bearer("STAFF");
        assignAllLots();
        mvc.perform(json(post("/api/lots"), "{\"name\":\"X\"}").header("Authorization", staff))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/lots").header("Authorization", staff))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].name").value("Penny"));
    }

    @Test
    void deleteLotWithAreas_409() throws Exception {
        mvc.perform(delete("/api/lots/1").header("Authorization", admin)).andExpect(status().isConflict());
    }

    @Test
    void polygonWithTwoPoints_400() throws Exception {
        putSlots("[[0,0],[1,1]]").andExpect(status().isBadRequest());
    }

    @Test
    void coordinateOver100_400() throws Exception {
        putSlots("[[0,0],[101,0],[5,5]]").andExpect(status().isBadRequest());
    }

    @Test
    void putThenGetSlots_roundTrips() throws Exception {
        putSlots("[[1.5,2],[3,2],[3,4]]").andExpect(status().isOk());
        putSlots("[[1.5,2],[3,2],[3,9]]").andExpect(status().isOk());
        mvc.perform(get("/api/cameras/1/slots").header("Authorization", admin))
                .andExpect(jsonPath("$.slots.length()").value(1))
                .andExpect(jsonPath("$.slots[0].id").value("S01"))
                .andExpect(jsonPath("$.slots[0].polygon[0][0]").value(1.5))
                .andExpect(jsonPath("$.slots[0].polygon[2][1]").value(9.0));
    }

    private org.springframework.test.web.servlet.ResultActions putSlots(String polygon) throws Exception {
        return mvc.perform(json(put("/api/cameras/1/slots"),
                "{\"areaId\":1,\"slots\":[{\"id\":\"S01\",\"polygon\":" + polygon + "}]}")
                .header("Authorization", admin));
    }
}
