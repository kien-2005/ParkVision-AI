package com.parkvision.user;

import static com.parkvision.common.ApiErrors.conflict;
import static com.parkvision.common.ApiErrors.notFound;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
class UserController {
    record UserView(Long id, String username, Role role) {
        static UserView of(User user) {
            return new UserView(user.id, user.username, user.role);
        }
    }

    record NewUser(@NotBlank @Size(max = 50) String username, @NotNull @Size(min = 8, max = 72) String password,
                   @NotNull Role role) {
    }

    record UserChange(Role role, @Size(min = 8, max = 72) String password) {
    }

    private final UserRepository users;
    private final PasswordEncoder encoder;

    UserController(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    @GetMapping
    List<UserView> list() {
        return users.findAll().stream().map(UserView::of).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    UserView create(@Valid @RequestBody NewUser body) {
        return UserView.of(users.save(new User(body.username(), encoder.encode(body.password()), body.role())));
    }

    @PutMapping("/{id}")
    @Transactional(isolation = Isolation.SERIALIZABLE)
    UserView update(@PathVariable long id, @Valid @RequestBody UserChange body) {
        User user = find(id);
        if (body.role() != null && body.role() != user.role) {
            keepOneAdmin(user);
            user.role = body.role();
        }
        if (body.password() != null) {
            user.passwordHash = encoder.encode(body.password());
        }
        return UserView.of(user);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional(isolation = Isolation.SERIALIZABLE)
    void delete(@PathVariable long id) {
        User user = find(id);
        keepOneAdmin(user);
        users.delete(user);
    }

    private User find(long id) {
        return users.findById(id).orElseThrow(() -> notFound("Khong co tai khoan " + id));
    }

    private void keepOneAdmin(User user) {
        if (user.role == Role.ADMIN && users.countByRole(Role.ADMIN) == 1) {
            throw conflict("Phai con it nhat mot admin");
        }
    }
}
