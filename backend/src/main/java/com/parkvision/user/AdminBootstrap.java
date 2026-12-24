package com.parkvision.user;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Tao tai khoan "admin" khi chua co admin nao. */
@Component
public class AdminBootstrap implements ApplicationRunner {
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final String password;

    AdminBootstrap(UserRepository users, PasswordEncoder encoder,
                   @Value("${parkvision.admin-password}") String password) {
        this.users = users;
        this.encoder = encoder;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (users.countByRole(Role.ADMIN) == 0) {
            users.save(new User("admin", encoder.encode(password), Role.ADMIN));
        }
    }
}
