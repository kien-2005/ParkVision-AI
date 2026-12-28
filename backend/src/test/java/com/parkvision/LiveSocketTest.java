package com.parkvision;

import static org.junit.jupiter.api.Assertions.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.WebSocket;
import java.nio.ByteBuffer;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=jdbc:postgresql://localhost:5432/parkvision_test",
        "parkvision.ingest-key=test-ingest-key",
        "parkvision.admin-password=test-admin-password",
        "parkvision.alert-check-ms=3600000"})
class LiveSocketTest extends IntegrationTest {
    @LocalServerPort
    int port;
    final HttpClient http = HttpClient.newHttpClient();

    static class Inbox implements WebSocket.Listener {
        final BlockingQueue<String> messages = new LinkedBlockingQueue<>();
        final StringBuilder text = new StringBuilder();

        public CompletionStage<?> onText(WebSocket socket, CharSequence data, boolean last) {
            text.append(data);
            if (last) {
                messages.add(text.toString());
                text.setLength(0);
            }
            socket.request(1);
            return null;
        }

        public CompletionStage<?> onBinary(WebSocket socket, ByteBuffer data, boolean last) {
            messages.add("binary " + data.remaining());
            socket.request(1);
            return null;
        }

        public CompletionStage<?> onClose(WebSocket socket, int code, String reason) {
            messages.add("closed " + code);
            return null;
        }

        String next() throws InterruptedException {
            return messages.poll(5, TimeUnit.SECONDS);
        }
    }

    @BeforeEach
    void setUp() {
        jdbc.execute("insert into lots (name) values ('Penny')");
        jdbc.execute("insert into cameras (lot_id, name) values (1, 'Cam 1'), (1, 'Cam 2')");
    }

    @Test
    void viewerGetsDataAndFramesOfChosenCameraOnly() throws Exception {
        String token = bearer("STAFF").substring("Bearer ".length());
        assignAllLots();
        Inbox inbox = open("{\"token\":\"" + token + "\",\"cameraId\":1}");
        assertTrue(inbox.next().contains("\"ready\""));

        send("POST", "/api/ingest/cameras/2/tracking", "application/json", "{\"runId\":\"r\"}".getBytes());
        send("POST", "/api/ingest/cameras/1/tracking", "application/json",
                "{\"runId\":\"r\",\"totals\":{\"L1\":{\"in\":2,\"out\":0}}}".getBytes());
        String message = inbox.next();
        assertTrue(message.contains("\"tracking\"") && message.contains("\"cameraId\":1") && message.contains("L1"), message);

        send("PUT", "/api/ingest/cameras/1/frame", "image/jpeg", new byte[] {(byte) 0xFF, (byte) 0xD8, 1, 2});
        assertEquals("binary 4", inbox.next());
    }

    @Test
    void badTokenIsClosed() throws Exception {
        assertEquals("closed 1008", open("{\"token\":\"sai\",\"cameraId\":1}").next());
    }

    private Inbox open(String hello) throws Exception {
        Inbox inbox = new Inbox();
        http.newWebSocketBuilder().buildAsync(URI.create("ws://localhost:" + port + "/api/ws"), inbox)
                .get(5, TimeUnit.SECONDS).sendText(hello, true);
        return inbox;
    }

    private void send(String method, String path, String type, byte[] body) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Content-Type", type).header("X-Ingest-Key", "test-ingest-key")
                .method(method, HttpRequest.BodyPublishers.ofByteArray(body)).build();
        assertEquals(204, http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode());
    }
}
