package com.parkvision.auth;

import com.parkvision.user.User;
import com.parkvision.user.UserRepository;
import java.time.Duration;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
class AuthController {
    record Login(String username, String password) {
    }

    record Token(String token, String role) {
    }

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtEncoder jwt;

    AuthController(UserRepository users, PasswordEncoder encoder, JwtEncoder jwt) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
    }

    @PostMapping("/api/auth/login")
    Token login(@RequestBody Login body) {
        User user = users.findByUsername(body.username())
                .filter(u -> body.password() != null && encoder.matches(body.password(), u.passwordHash))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "Sai ten dang nhap hoac mat khau"));
        Instant now = Instant.now();
        var claims = JwtClaimsSet.builder().subject(user.id.toString()).issuedAt(now)
                .expiresAt(now.plus(Duration.ofHours(8))).build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        return new Token(jwt.encode(JwtEncoderParameters.from(header, claims)).getTokenValue(), user.role.name());
    }
}
