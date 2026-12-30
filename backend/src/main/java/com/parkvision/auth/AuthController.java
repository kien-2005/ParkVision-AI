package com.parkvision.auth;

import static com.parkvision.common.ApiErrors.badRequest;
import static com.parkvision.common.ApiErrors.conflict;

import com.parkvision.user.LotApplication;
import com.parkvision.user.Role;
import com.parkvision.user.User;
import com.parkvision.user.UserRepository;
import java.time.Duration;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
class AuthController {
    record Login(String username, String password) {
    }

    record Token(String token, String role) {
    }

    record Signup(String role, String fullName, String email, String password, LotApplication lot) {
    }

    private static final Pattern EMAIL = Pattern.compile("[^@\\s]+@[^@\\s]+\\.[^@\\s]+");

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtEncoder jwt;
    private final JdbcTemplate jdbc;

    AuthController(UserRepository users, PasswordEncoder encoder, JwtEncoder jwt, JdbcTemplate jdbc) {
        this.jdbc = jdbc;
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
    }

    /** Ai cung goi duoc: chi tao tai xe, hoac chu bai cho duyet. */
    @PostMapping("/api/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    void register(@RequestBody Signup body) {
        boolean owner = "MANAGER".equals(body.role());
        if (!owner && !"DRIVER".equals(body.role())) {
            throw badRequest("Chỉ đăng ký được tài xế hoặc chủ bãi");
        }
        String fullName = body.fullName() == null ? "" : body.fullName().strip();
        if (fullName.isEmpty() || fullName.length() > 100) {
            throw badRequest("Hãy nhập họ và tên (tối đa 100 ký tự)");
        }
        String email = body.email() == null ? "" : body.email().strip().toLowerCase(Locale.ROOT);
        if (email.length() > 100 || !EMAIL.matcher(email).matches()) {
            throw badRequest("Email không hợp lệ");
        }
        // BCrypt chi nhan toi da 72 byte, chu co dau ton 2-3 byte
        String password = body.password() == null ? "" : body.password();
        if (password.length() < 8 || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw badRequest("Mật khẩu cần 8 đến 72 ký tự");
        }
        if (owner && body.lot() == null) {
            throw badRequest("Hãy nhập thông tin bãi xe");
        }
        LotApplication lot = owner ? body.lot().checked() : null;
        if (users.findByUsername(email).isPresent()) {
            throw conflict("Email này đã được đăng ký");
        }
        User user = new User(email, encoder.encode(password), owner ? Role.MANAGER : Role.DRIVER);
        user.fullName = fullName;
        user.approved = !owner;
        users.save(user);
        if (lot != null) {
            lot.save(jdbc, user.id);
        }
    }

    @PostMapping("/api/auth/login")
    Token login(@RequestBody Login body) {
        String name = body.username() == null ? "" : body.username();
        User user = users.findByUsername(name)
                // email duoc luu chu thuong
                .or(() -> users.findByUsername(name.toLowerCase(Locale.ROOT)).filter(u -> name.contains("@")))
                .filter(u -> body.password() != null && encoder.matches(body.password(), u.passwordHash))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "Sai ten dang nhap hoac mat khau"));
        if (!user.approved) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản chủ bãi đang chờ admin duyệt");
        }
        Instant now = Instant.now();
        var claims = JwtClaimsSet.builder().subject(user.id.toString()).issuedAt(now)
                .expiresAt(now.plus(Duration.ofHours(8))).build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        return new Token(jwt.encode(JwtEncoderParameters.from(header, claims)).getTokenValue(), user.role.name());
    }
}
