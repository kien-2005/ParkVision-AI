package com.parkvision;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

class SharedLotTest extends IntegrationTest {
    private static final String BODY = """
            {"name":" Bai pho Hue ","address":"1 Pho Hue","latitude":21.01,"longitude":105.85,"kind":"OUTDOOR",
             "payment":"PER_VISIT","price":30000,"rating":4,"comment":"Rong"}""";

    private ResultActions share(String token, String body) throws Exception {
        return mvc.perform(json(post("/api/shared-lots"), body).header("Authorization", token));
    }

    private long id() {
        return jdbc.queryForObject("select max(id) from shared_lots", Long.class);
    }

    @Test
    void hiddenUntilAdminApprovesAndSenderStaysPrivate() throws Exception {
        String driver = bearer("DRIVER");
        String admin = bearer("ADMIN");
        share(driver, BODY).andExpect(status().isCreated());
        mvc.perform(get("/api/public/shared-lots")).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/shared-lots").header("Authorization", admin))
                .andExpect(jsonPath("$[0].name").value("Bai pho Hue"))
                .andExpect(jsonPath("$[0].approved").value(false))
                .andExpect(jsonPath("$[0].username").isNotEmpty());

        mvc.perform(post("/api/shared-lots/" + id() + "/approve").header("Authorization", admin))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/public/shared-lots"))
                .andExpect(jsonPath("$[0].price").value(30000.0))
                .andExpect(jsonPath("$[0].rating").value(4))
                .andExpect(jsonPath("$[0].username").doesNotExist());

        mvc.perform(delete("/api/shared-lots/" + id()).header("Authorization", admin))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/public/shared-lots")).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void needsSignInAndOnlyAdminModerates() throws Exception {
        mvc.perform(json(post("/api/shared-lots"), BODY)).andExpect(status().isUnauthorized());
        String driver = bearer("DRIVER");
        share(driver, BODY).andExpect(status().isCreated());
        for (String role : new String[] {"DRIVER", "MANAGER", "STAFF"}) {
            String token = bearer(role);
            mvc.perform(get("/api/shared-lots").header("Authorization", token)).andExpect(status().isForbidden());
            mvc.perform(post("/api/shared-lots/" + id() + "/approve").header("Authorization", token))
                    .andExpect(status().isForbidden());
            mvc.perform(delete("/api/shared-lots/" + id()).header("Authorization", token))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void refusesBadInputAndTooManyWaiting() throws Exception {
        String driver = bearer("DRIVER");
        share(driver, BODY.replace("\" Bai pho Hue \"", "\"  \"")).andExpect(status().isBadRequest());
        share(driver, BODY.replace("21.01", "210")).andExpect(status().isBadRequest());
        share(driver, BODY.replace("\"latitude\":21.01,", "")).andExpect(status().isBadRequest());
        share(driver, BODY.replace("OUTDOOR", "ROOF")).andExpect(status().isBadRequest());
        share(driver, BODY.replace("30000", "-1")).andExpect(status().isBadRequest());
        share(driver, BODY.replace("\"rating\":4", "\"rating\":6")).andExpect(status().isBadRequest());
        for (int i = 0; i < 5; i++) {
            share(driver, BODY).andExpect(status().isCreated());
        }
        share(driver, BODY).andExpect(status().isConflict());
    }
}
