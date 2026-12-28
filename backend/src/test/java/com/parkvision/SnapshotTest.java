package com.parkvision;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

class SnapshotTest extends IntegrationTest {
    static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, 1};
    static final String URL = "/api/cameras/1/snapshot";
    String admin;

    @BeforeEach
    void setUp() throws Exception {
        admin = bearer("ADMIN");
        mvc.perform(json(post("/api/lots"), "{\"name\":\"Penny\"}").header("Authorization", admin))
                .andExpect(status().isCreated());
        mvc.perform(json(post("/api/cameras"), "{\"lotId\":1,\"name\":\"Cam 1\"}").header("Authorization", admin))
                .andExpect(status().isCreated());
    }

    ResultActions upload(String url, String auth, byte[] body) throws Exception {
        return mvc.perform(put(url).contentType("image/jpeg").content(body).header("Authorization", auth));
    }

    ResultActions download() throws Exception {
        return mvc.perform(get(URL).header("Authorization", admin));
    }

    @Test
    void putThenGet_andReplace() throws Exception {
        upload(URL, admin, JPEG).andExpect(status().isNoContent());
        download().andExpect(status().isOk()).andExpect(content().contentType("image/jpeg"))
                .andExpect(content().bytes(JPEG));
        byte[] second = {(byte) 0xFF, (byte) 0xD8, 2, 3};
        upload(URL, admin, second).andExpect(status().isNoContent());
        download().andExpect(content().bytes(second));
    }

    @Test
    void staffCanReadButNotWrite() throws Exception {
        String staff = bearer("STAFF");
        assignAllLots();
        upload(URL, staff, JPEG).andExpect(status().isForbidden());
        upload(URL, admin, JPEG).andExpect(status().isNoContent());
        mvc.perform(get(URL).header("Authorization", staff)).andExpect(status().isOk());
    }

    @Test
    void unknownCameraOrNoImage_404() throws Exception {
        download().andExpect(status().isNotFound());
        upload("/api/cameras/99/snapshot", admin, JPEG).andExpect(status().isNotFound());
    }

    @Test
    void notJpegOrTooBig_400() throws Exception {
        upload(URL, admin, new byte[] {1, 2, 3}).andExpect(status().isBadRequest());
        byte[] big = new byte[2 * 1024 * 1024 + 1];
        big[0] = (byte) 0xFF;
        big[1] = (byte) 0xD8;
        upload(URL, admin, big).andExpect(status().isBadRequest());
    }

    @Test
    void deletingCameraDeletesImage() throws Exception {
        upload(URL, admin, JPEG).andExpect(status().isNoContent());
        mvc.perform(delete("/api/cameras/1").header("Authorization", admin)).andExpect(status().isNoContent());
        org.junit.jupiter.api.Assertions.assertEquals(0,
                jdbc.queryForObject("select count(*) from camera_snapshots", Integer.class));
    }
}
