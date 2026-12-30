package com.parkvision.auth;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import com.parkvision.user.UserRepository;
import java.nio.charset.StandardCharsets;
import java.util.List;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfig {
    @Bean
    SecurityFilterChain security(HttpSecurity http, UserRepository users) throws Exception {
        return http
                // API chi nhan token trong header, khong dung cookie nen khong can CSRF
                .csrf(csrf -> csrf.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(a -> a
                        .requestMatchers("/api/auth/login", "/api/auth/register", "/api/ingest/**", "/error").permitAll()
                        // WebSocket tu xac thuc bang tin nhan dau tien
                        .requestMatchers(HttpMethod.GET, "/api/ws", "/api/public/**").permitAll()
                        .requestMatchers("/api/users/**", "/api/reports/**", "/api/lots/*/revenue").hasAnyRole("ADMIN", "MANAGER")
                        .requestMatchers("/api/favorites", "/api/favorites/**").hasRole("DRIVER")
                        // ai dang nhap cung chia se duoc bai; chi Admin xem hang cho va duyet
                        .requestMatchers(HttpMethod.POST, "/api/shared-lots").authenticated()
                        .requestMatchers("/api/shared-lots", "/api/shared-lots/**").hasRole("ADMIN")
                        // tai xe tu dang ky duoc nen "da dang nhap" khong con du: phai la nguoi cua bai
                        .requestMatchers(HttpMethod.POST, "/api/lots/*/parking", "/api/lots/*/parking/*/exit")
                        .hasAnyRole("ADMIN", "MANAGER", "STAFF")
                        .requestMatchers(HttpMethod.GET, "/api/**").hasAnyRole("ADMIN", "MANAGER", "STAFF")
                        .requestMatchers(HttpMethod.POST, "/api/lots").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/lots/*").hasRole("ADMIN")
                        // chu bai sua duoc bai cua minh; bai nao thi LotGuard kiem tra
                        .requestMatchers("/api/lots/**", "/api/areas/**", "/api/cameras/**").hasAnyRole("ADMIN", "MANAGER")
                        .anyRequest().hasRole("ADMIN"))
                // vai tro lay tu database: tai khoan bi xoa hoac ha quyen mat hieu luc ngay
                .oauth2ResourceServer(o -> o.jwt(jwt -> jwt.jwtAuthenticationConverter(token -> {
                    var user = users.findById(Long.valueOf(token.getSubject()))
                            .orElseThrow(() -> new InvalidBearerTokenException("Tai khoan khong con ton tai"));
                    return new JwtAuthenticationToken(token,
                            List.of(new SimpleGrantedAuthority("ROLE_" + user.role)));
                })))
                .build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    JwtEncoder jwtEncoder(@Value("${parkvision.jwt-secret}") String secret) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(key(secret)));
    }

    @Bean
    JwtDecoder jwtDecoder(@Value("${parkvision.jwt-secret}") String secret) {
        return NimbusJwtDecoder.withSecretKey(key(secret)).macAlgorithm(MacAlgorithm.HS256).build();
    }

    private static SecretKeySpec key(String secret) {
        return new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }
}
