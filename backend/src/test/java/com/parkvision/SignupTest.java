package com.parkvision;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

class SignupTest extends IntegrationTest {
    private static final String LOT = """
            {"name":"Bai Chu A","address":"1 Tran Duy Hung","latitude":21.01,"longitude":105.8,
             "carSlots":20,"motoSlots":0,"carOvernight":100000,"carMonthly":1500000,"motoOvernight":5000}""";

    private ResultActions register(String role, String email, String password) throws Exception {
        return register(role, email, password, role.equals("MANAGER") ? LOT : "null");
    }

    private ResultActions register(String role, String email, String password, String lot) throws Exception {
        return mvc.perform(json(post("/api/auth/register"), "{\"role\":\"" + role + "\",\"fullName\":\"Nguyen Van A\","
                + "\"email\":\"" + email + "\",\"password\":\"" + password + "\",\"lot\":" + lot + "}"));
    }

    private ResultActions login(String username) throws Exception {
        return mvc.perform(json(post("/api/auth/login"),
                "{\"username\":\"" + username + "\",\"password\":\"password123\"}"));
    }

    private String tokenOf(String email) throws Exception {
        return "Bearer " + JsonPath.read(login(email).andReturn().getResponse().getContentAsString(), "$.token");
    }

    private long lot(String name, boolean visible) {
        return jdbc.queryForObject("insert into lots (name, public_visible) values (?, ?) returning id",
                Long.class, name, visible);
    }

    @Test
    void driverCanRegisterAndSignInAtOnce() throws Exception {
        register("DRIVER", "Tai.Xe@Example.com", "password123").andExpect(status().isCreated());
        login("tai.xe@example.com").andExpect(status().isOk()).andExpect(jsonPath("$.role").value("DRIVER"));
        login("TAI.XE@example.com").andExpect(status().isOk());
        register("DRIVER", "tai.xe@example.com", "password123").andExpect(status().isConflict());
    }

    @Test
    void refusesStaffRolesAndBadInput() throws Exception {
        register("ADMIN", "a@example.com", "password123").andExpect(status().isBadRequest());
        register("STAFF", "a@example.com", "password123").andExpect(status().isBadRequest());
        register("DRIVER", "khong-phai-email", "password123").andExpect(status().isBadRequest());
        register("DRIVER", "a@example.com", "ngan").andExpect(status().isBadRequest());
        register("DRIVER", "a@example.com", "đ".repeat(40)).andExpect(status().isBadRequest());
    }

    @Test
    void driverCannotReachStaffApis() throws Exception {
        long lot = lot("A", true);
        register("DRIVER", "d@example.com", "password123");
        String driver = tokenOf("d@example.com");
        for (String path : new String[] {"/api/lots", "/api/cameras", "/api/users", "/api/alerts",
                "/api/lots/" + lot + "/parking", "/api/lots/" + lot + "/revenue"}) {
            mvc.perform(get(path).header("Authorization", driver)).andExpect(status().isForbidden());
        }
        mvc.perform(json(post("/api/lots/" + lot + "/parking"), "{\"plate\":\"30A12345\"}")
                .header("Authorization", driver)).andExpect(status().isForbidden());
    }

    @Test
    void ownerWaitsForAdminApproval() throws Exception {
        register("MANAGER", "chu@example.com", "password123").andExpect(status().isCreated());
        login("chu@example.com").andExpect(status().isForbidden());
        String admin = bearer("ADMIN");
        long id = jdbc.queryForObject("select id from users where username = 'chu@example.com'", Long.class);
        mvc.perform(get("/api/users").header("Authorization", admin))
                .andExpect(jsonPath("$[?(@.username == 'chu@example.com')].approved").value(false))
                .andExpect(jsonPath("$[?(@.username == 'chu@example.com')].fullName").value("Nguyen Van A"));
        mvc.perform(json(put("/api/users/" + id), "{\"approved\":true}").header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.approved").value(true));
        login("chu@example.com").andExpect(status().isOk()).andExpect(jsonPath("$.role").value("MANAGER"));
    }

    @Test
    void ownerMustDescribeTheLot() throws Exception {
        String[] bad = {"null",
                "{\"address\":\"x\",\"carSlots\":1,\"carMonthly\":1}",
                "{\"name\":\"x\",\"carSlots\":1,\"carMonthly\":1}",
                "{\"name\":\"x\",\"address\":\"x\",\"carSlots\":0,\"motoSlots\":0}",
                "{\"name\":\"x\",\"address\":\"x\",\"carSlots\":-1,\"motoSlots\":5,\"motoMonthly\":1}",
                "{\"name\":\"x\",\"address\":\"x\",\"carSlots\":3}",
                "{\"name\":\"x\",\"address\":\"x\",\"motoSlots\":3,\"motoOvernight\":-5}",
                "{\"name\":\"x\",\"address\":\"x\",\"carSlots\":3,\"carMonthly\":1,\"latitude\":21}"};
        for (String lot : bad) {
            register("MANAGER", "chu@example.com", "password123", lot).andExpect(status().isBadRequest());
        }
    }

    @Test
    void approvalCreatesTheLotAndGivesItToTheOwner() throws Exception {
        register("MANAGER", "chu@example.com", "password123").andExpect(status().isCreated());
        mvc.perform(get("/api/public/lots")).andExpect(jsonPath("$.length()").value(0));
        String admin = bearer("ADMIN");
        long id = jdbc.queryForObject("select id from users where username = 'chu@example.com'", Long.class);
        mvc.perform(get("/api/users").header("Authorization", admin))
                .andExpect(jsonPath("$[?(@.id == " + id + ")].application.name").value("Bai Chu A"))
                .andExpect(jsonPath("$[?(@.id == " + id + ")].application.carSlots").value(20));
        for (int i = 0; i < 2; i++) { // bam Duyet hai lan khong tao hai bai
            mvc.perform(json(put("/api/users/" + id), "{\"approved\":true}").header("Authorization", admin))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.lotIds.length()").value(1));
        }
        mvc.perform(get("/api/public/lots"))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].name").value("Bai Chu A"))
                .andExpect(jsonPath("$[0].address").value("1 Tran Duy Hung"))
                .andExpect(jsonPath("$[0].latitude").value(21.01))
                .andExpect(jsonPath("$[0].carSlots").value(20))
                .andExpect(jsonPath("$[0].carOvernight").value(100000.0))
                .andExpect(jsonPath("$[0].carMonthly").value(1500000.0))
                .andExpect(jsonPath("$[0].motoOvernight").doesNotExist());
    }

    @Test
    void driverSavesPublicLots() throws Exception {
        long open = lot("A", true);
        long hidden = lot("B", false);
        register("DRIVER", "d@example.com", "password123");
        String driver = tokenOf("d@example.com");
        mvc.perform(put("/api/favorites/" + open).header("Authorization", driver)).andExpect(status().isNoContent());
        mvc.perform(put("/api/favorites/" + open).header("Authorization", driver)).andExpect(status().isNoContent());
        mvc.perform(put("/api/favorites/" + hidden).header("Authorization", driver)).andExpect(status().isNotFound());
        mvc.perform(get("/api/favorites").header("Authorization", driver))
                .andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0]").value(open));
        mvc.perform(delete("/api/favorites/" + open).header("Authorization", driver))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/favorites").header("Authorization", driver)).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/favorites")).andExpect(status().isUnauthorized());
    }
}
