package com.parkvision;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.Test;

class IngestCamerasTest extends IntegrationTest {
    @Test
    void aiGetsEveryCameraThatHasASource() throws Exception {
        long lot = jdbc.queryForObject("insert into lots (name) values ('A') returning id", Long.class);
        long with = jdbc.queryForObject("insert into cameras (lot_id, name, source_url) values (?, 'c1', ' videos/a.mp4 ') "
                + "returning id", Long.class, lot);
        jdbc.update("insert into cameras (lot_id, name, source_url) values (?, 'c2', ''), (?, 'c3', null)", lot, lot);
        mvc.perform(get("/api/ingest/cameras").header("X-Ingest-Key", "test-ingest-key"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(with))
                .andExpect(jsonPath("$[0].sourceUrl").value("videos/a.mp4"));
        mvc.perform(get("/api/ingest/cameras")).andExpect(status().isUnauthorized());
    }

    @Test
    void aiGivesANewCameraItsFirstPictureAndChangingTheSourceDropsIt() throws Exception {
        long lot = jdbc.queryForObject("insert into lots (name) values ('A') returning id", Long.class);
        long camera = jdbc.queryForObject("insert into cameras (lot_id, name, source_url) values (?, 'c1', 'videos/a.mp4') "
                + "returning id", Long.class, lot);
        String path = "/api/ingest/cameras/" + camera + "/snapshot";
        byte[] first = {(byte) 0xFF, (byte) 0xD8, 1};
        mvc.perform(put(path).contentType("image/jpeg").content(first)).andExpect(status().isUnauthorized());
        mvc.perform(put(path).header("X-Ingest-Key", "test-ingest-key").contentType("image/jpeg").content(first))
                .andExpect(status().isNoContent());
        // anh da co (co the do nguoi dung chon) thi AI khong ghi de
        mvc.perform(put(path).header("X-Ingest-Key", "test-ingest-key").contentType("image/jpeg")
                .content(new byte[] {(byte) 0xFF, (byte) 0xD8, 2})).andExpect(status().isNoContent());
        String admin = bearer("ADMIN");
        String snapshot = "/api/cameras/" + camera + "/snapshot";
        mvc.perform(get(snapshot).header("Authorization", admin)).andExpect(content().bytes(first));

        String body = "{\"lotId\":" + lot + ",\"name\":\"c1\",\"sourceUrl\":\"videos/a.mp4\"}";
        mvc.perform(json(put("/api/cameras/" + camera), body).header("Authorization", admin)).andExpect(status().isOk());
        mvc.perform(get(snapshot).header("Authorization", admin)).andExpect(status().isOk());
        mvc.perform(json(put("/api/cameras/" + camera), body.replace("a.mp4", "b.mp4")).header("Authorization", admin))
                .andExpect(status().isOk());
        mvc.perform(get(snapshot).header("Authorization", admin)).andExpect(status().isNotFound());
    }
}
