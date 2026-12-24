package com.parkvision;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class SchemaTest extends IntegrationTest {
    @Test
    void contextLoadsAndMigrates() {
        assertEquals(7, jdbc.queryForObject("""
                select count(*) from information_schema.tables where table_schema = 'public'
                and table_name in ('users','lots','areas','cameras','slots','slot_events','alerts')""", Integer.class));
    }
}
