package com.parkvision.ingest;

import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class IngestKeyTest {
    @Test
    void blankKeyStopsStartup() {
        assertThrows(IllegalStateException.class, () -> new IngestController(null, null, null, null, "  "));
    }
}
