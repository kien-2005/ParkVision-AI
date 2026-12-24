package com.parkvision;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.parkvision.user.AdminBootstrap;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class AuthTest extends IntegrationTest {
    @Autowired
    AdminBootstrap bootstrap;

    @Test
    void login_ok_returnsToken() throws Exception {
        createUser("an", "STAFF");
        mvc.perform(json(post("/api/auth/login"), "{\"username\":\"an\",\"password\":\"password123\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.role").value("STAFF"));
    }

    @Test
    void wrongPassword_401() throws Exception {
        createUser("an", "STAFF");
        mvc.perform(json(post("/api/auth/login"), "{\"username\":\"an\",\"password\":\"wrong-password\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void bootstrapCreatesFirstAdmin() throws Exception {
        bootstrap.run(null);
        bootstrap.run(null);
        mvc.perform(json(post("/api/auth/login"), "{\"username\":\"admin\",\"password\":\"test-admin-password\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void staffCannotListUsers_403() throws Exception {
        mvc.perform(get("/api/users").header("Authorization", bearer("STAFF"))).andExpect(status().isForbidden());
    }

    @Test
    void noToken_401() throws Exception {
        mvc.perform(get("/api/users")).andExpect(status().isUnauthorized());
    }

    @Test
    void deletedUsersTokenStopsWorking() throws Exception {
        String staff = bearer("STAFF");
        jdbc.execute("delete from users");
        mvc.perform(get("/api/users").header("Authorization", staff)).andExpect(status().isUnauthorized());
    }

    @Test
    void cannotDeleteLastAdmin_409() throws Exception {
        String admin = bearer("ADMIN");
        Long id = jdbc.queryForObject("select id from users", Long.class);
        mvc.perform(delete("/api/users/" + id).header("Authorization", admin)).andExpect(status().isConflict());
        mvc.perform(json(put("/api/users/" + id), "{\"role\":\"STAFF\"}").header("Authorization", admin))
                .andExpect(status().isConflict());
    }

    @Test
    void responseNeverContainsPasswordHash() throws Exception {
        String admin = bearer("ADMIN");
        String created = mvc.perform(json(post("/api/users"),
                        "{\"username\":\"binh\",\"password\":\"password123\",\"role\":\"MANAGER\"}")
                        .header("Authorization", admin))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String list = mvc.perform(get("/api/users").header("Authorization", admin))
                .andReturn().getResponse().getContentAsString();
        assertFalse((created + list).toLowerCase().contains("password"));
    }

    @Test
    void duplicateUsername_409() throws Exception {
        String admin = bearer("ADMIN");
        createUser("binh", "STAFF");
        mvc.perform(json(post("/api/users"), "{\"username\":\"binh\",\"password\":\"password123\",\"role\":\"STAFF\"}")
                .header("Authorization", admin)).andExpect(status().isConflict());
    }
}
