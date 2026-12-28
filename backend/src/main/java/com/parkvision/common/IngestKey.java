package com.parkvision.common;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/** Khoa rieng cua AI service (header X-Ingest-Key). */
@Component
public class IngestKey {
    public static final String HEADER = "X-Ingest-Key";

    private final byte[] key;

    IngestKey(@Value("${parkvision.ingest-key}") String key) {
        if (key.isBlank()) {
            throw new IllegalStateException("INGEST_KEY khong duoc de trong");
        }
        this.key = key.getBytes(StandardCharsets.UTF_8);
    }

    public void check(String given) {
        if (given == null || !MessageDigest.isEqual(key, given.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sai khoa ingest");
        }
    }
}
