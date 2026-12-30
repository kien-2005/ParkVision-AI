package com.parkvision.user;

import com.parkvision.auth.LotAccess;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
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
    record UserView(Long id, String username, Role role, List<Long> lotIds, String fullName, boolean approved,
                    LotApplication application) {
    }

    record NewUser(@NotBlank @Size(max = 50) String username, @NotNull @Size(min = 8, max = 72) String password,
                   @NotNull Role role, List<Long> lotIds) {
    }

    record UserChange(Role role, @Size(min = 8, max = 72) String password, List<Long> lotIds, Boolean approved) {
    }

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final LotAccess access;
    private final JdbcTemplate jdbc;

    UserController(UserRepository users, PasswordEncoder encoder, LotAccess access, JdbcTemplate jdbc) {
        this.users = users;
        this.encoder = encoder;
        this.access = access;
        this.jdbc = jdbc;
    }

    /** Chu bai chi thay nhan vien cua rieng bai minh. */
    @GetMapping
    List<UserView> list() {
        return users.findAll().stream().filter(u -> access.isAdmin() || manages(u)).map(this::view).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    UserView create(@Valid @RequestBody NewUser body) {
        requireAllowed(body.role(), body.lotIds() == null ? List.of() : body.lotIds());
        User user = users.save(new User(body.username(), encoder.encode(body.password()), body.role()));
        assign(user, body.lotIds());
        return view(user);
    }

    @PutMapping("/{id}")
    @Transactional(isolation = Isolation.SERIALIZABLE)
    UserView update(@PathVariable long id, @Valid @RequestBody UserChange body) {
        User user = find(id);
        if (!access.isAdmin()) {
            requireManaged(user);
            requireAllowed(body.role() == null ? user.role : body.role(),
                    body.lotIds() == null ? lotsOf(user) : body.lotIds());
        }
        if (body.role() != null && body.role() != user.role) {
            keepOneAdmin(user);
            user.role = body.role();
        }
        if (body.password() != null) {
            user.passwordHash = encoder.encode(body.password());
        }
        if (body.lotIds() != null) {
            assign(user, body.lotIds());
        }
        if (body.approved() != null && access.isAdmin()) {
            user.approved = body.approved();
            if (user.approved && user.role == Role.MANAGER) {
                LotApplication.approve(jdbc, user.id);
            }
        }
        if (user.role == Role.DRIVER) {
            assign(user, List.of()); // tai xe khong duoc xem bai nao trong trang quan tri
        }
        return view(user);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional(isolation = Isolation.SERIALIZABLE)
    void delete(@PathVariable long id) {
        User user = find(id);
        if (!access.isAdmin()) {
            requireManaged(user);
        }
        keepOneAdmin(user);
        users.delete(user);
    }

    private UserView view(User user) {
        return new UserView(user.id, user.username, user.role, lotsOf(user), user.fullName, user.approved,
                user.approved ? null : LotApplication.of(jdbc, user.id).orElse(null));
    }

    private List<Long> lotsOf(User user) {
        return jdbc.queryForList("select lot_id from user_lots where user_id = ? order by lot_id", Long.class, user.id);
    }

    private void assign(User user, List<Long> lotIds) {
        jdbc.update("delete from user_lots where user_id = ?", user.id);
        if (lotIds != null) {
            lotIds.stream().distinct()
                    .forEach(lot -> jdbc.update("insert into user_lots values (?, ?)", user.id, lot));
        }
    }

    private boolean manages(User user) {
        List<Long> lots = lotsOf(user);
        return user.role == Role.STAFF && !lots.isEmpty() && access.lots().containsAll(lots);
    }

    private void requireManaged(User user) {
        if (!manages(user)) {
            throw new AccessDeniedException("Khong phai nhan vien cua bai ban quan ly");
        }
    }

    /** Chu bai chi tao/giu duoc nhan vien thuoc bai cua minh. */
    private void requireAllowed(Role role, List<Long> lotIds) {
        if (!access.isAdmin() && (role != Role.STAFF || lotIds.isEmpty() || !access.lots().containsAll(lotIds))) {
            throw new AccessDeniedException("Chu bai chi quan ly nhan vien cua bai minh");
        }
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
