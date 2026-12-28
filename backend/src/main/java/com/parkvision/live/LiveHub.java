package com.parkvision.live;

import com.parkvision.auth.LotAccess;
import com.parkvision.user.UserRepository;
import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.socket.BinaryMessage;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.AbstractWebSocketHandler;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Day so lieu va anh cua mot camera toi nguoi dang xem. Token gui trong tin nhan dau, khong dat tren URL. */
@Component
public class LiveHub extends AbstractWebSocketHandler {
    private record Viewer(WebSocketSession session, long cameraId, long userId, Instant expires) {
    }

    private final Map<String, Viewer> viewers = new ConcurrentHashMap<>();
    private final Map<Long, byte[]> frames = new ConcurrentHashMap<>();  // chi giu tam moi nhat, khong luu
    private final JwtDecoder jwt;
    private final UserRepository users;
    private final JsonMapper json;

    private final LotAccess access;

    LiveHub(JwtDecoder jwt, UserRepository users, JsonMapper json, LotAccess access) {
        this.access = access;
        this.jwt = jwt;
        this.users = users;
        this.json = json;
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws IOException {
        try {
            JsonNode hello = json.readTree(message.getPayload());
            Jwt token = jwt.decode(hello.path("token").asString());
            long userId = Long.parseLong(token.getSubject());
            long cameraId = hello.path("cameraId").asLong();
            if (!users.existsById(userId) || cameraId <= 0 || !access.canWatch(userId, cameraId)) {
                throw new JwtException("khong hop le");
            }
            // nguoi xem cham thi bo tin cu, khong lam nghen AI
            var safe = new ConcurrentWebSocketSessionDecorator(session, 2000, 4 * 1024 * 1024,
                    ConcurrentWebSocketSessionDecorator.OverflowStrategy.DROP);
            Viewer viewer = new Viewer(safe, cameraId, userId, token.getExpiresAt());
            send(viewer, new TextMessage("{\"type\":\"ready\",\"cameraId\":" + cameraId + "}"));
            viewers.put(session.getId(), viewer);
            byte[] last = frames.get(cameraId);
            if (last != null) {
                send(viewer, new BinaryMessage(last));
            }
        } catch (RuntimeException e) {
            session.close(CloseStatus.POLICY_VIOLATION);
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        viewers.remove(session.getId());
    }

    /** Gui sau khi transaction da ghi xong (neu dang trong transaction). */
    public void publish(long cameraId, Map<String, ?> data) {
        TextMessage message = new TextMessage(json.writeValueAsString(data));
        Runnable send = () -> broadcast(cameraId, message);
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            send.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                send.run();
            }
        });
    }

    public void publishFrame(long cameraId, byte[] jpeg) {
        frames.put(cameraId, jpeg);
        broadcast(cameraId, new BinaryMessage(jpeg));
    }

    /** Tai khoan bi xoa hoac token het han thi ngat. */
    @Scheduled(fixedDelay = 10_000)
    void dropExpired() {
        viewers.values().stream()
                .filter(v -> v.expires().isBefore(Instant.now()) || !access.canWatch(v.userId(), v.cameraId()))
                .forEach(v -> close(v, CloseStatus.POLICY_VIOLATION));
    }

    private void broadcast(long cameraId, WebSocketMessage<?> message) {
        viewers.values().stream().filter(v -> v.cameraId() == cameraId).forEach(v -> send(v, message));
    }

    private void send(Viewer viewer, WebSocketMessage<?> message) {
        try {
            viewer.session().sendMessage(message);
        } catch (IOException | RuntimeException e) {
            close(viewer, CloseStatus.SERVER_ERROR);
        }
    }

    private void close(Viewer viewer, CloseStatus status) {
        viewers.remove(viewer.session().getId());
        try {
            viewer.session().close(status);
        } catch (IOException ignored) {
            // ket noi da mat
        }
    }
}
