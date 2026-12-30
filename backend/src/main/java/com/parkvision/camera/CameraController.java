package com.parkvision.camera;

import com.parkvision.auth.LotAccess;
import static com.parkvision.common.ApiErrors.badRequest;
import static com.parkvision.common.ApiErrors.notFound;

import com.parkvision.lot.AreaRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/cameras")
class CameraController {
    record SlotShape(@NotBlank @Size(max = 20) String id, @NotNull List<List<Double>> polygon) {
    }

    record SlotConfig(Long areaId, @NotNull List<@Valid SlotShape> slots) {
    }

    private final CameraRepository cameras;
    private final SlotRepository slots;
    private final AreaRepository areas;

    private final LotAccess access;
    private final JdbcTemplate jdbc;

    CameraController(CameraRepository cameras, SlotRepository slots, AreaRepository areas, LotAccess access,
                     JdbcTemplate jdbc) {
        this.jdbc = jdbc;
        this.access = access;
        this.cameras = cameras;
        this.slots = slots;
        this.areas = areas;
    }

    @GetMapping
    List<Camera> list() {
        var mine = access.lots();
        return cameras.findAll().stream().filter(c -> mine.contains(c.lotId)).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Camera create(@Valid @RequestBody Camera body) {
        body.id = null;
        access.require(body.lotId);
        return cameras.save(body);
    }

    @PutMapping("/{id}")
    @Transactional
    Camera update(@PathVariable long id, @Valid @RequestBody Camera body) {
        Camera camera = find(id);
        access.require(body.lotId);
        if (!camera.lotId.equals(body.lotId) && !slots.findByCameraIdOrderByCode(id).isEmpty()) {
            throw com.parkvision.common.ApiErrors.conflict("Camera con o do, khong the chuyen bai");
        }
        // anh nen cu thuoc nguon cu: bo di de AI chup lai tu nguon moi
        if (!Objects.equals(camera.sourceUrl, body.sourceUrl)) {
            jdbc.update("delete from camera_snapshots where camera_id = ?", id);
        }
        camera.lotId = body.lotId;
        camera.name = body.name;
        camera.sourceUrl = body.sourceUrl;
        return camera;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable long id) {
        cameras.delete(find(id));
    }

    @GetMapping("/{id}/slots")
    SlotConfig getSlots(@PathVariable long id) {
        List<Slot> found = slots.findByCameraIdOrderByCode(find(id).id);
        return new SlotConfig(found.isEmpty() ? null : found.getFirst().areaId,
                found.stream().map(s -> new SlotShape(s.code, s.polygon)).toList());
    }

    /** Thay toan bo o cua camera. O bi bo se mat ca lich su. */
    @PutMapping("/{id}/slots")
    @Transactional
    SlotConfig putSlots(@PathVariable long id, @Valid @RequestBody SlotConfig body) {
        Camera camera = find(id);
        if (!body.slots().isEmpty()) {
            boolean sameLot = body.areaId() != null && areas.findById(body.areaId())
                    .map(a -> a.lotId.equals(camera.lotId)).orElse(false);
            if (!sameLot) {
                throw badRequest("areaId phai thuoc cung bai voi camera");
            }
        }
        Map<String, Slot> existing = slots.findByCameraIdOrderByCode(id).stream()
                .collect(Collectors.toMap(s -> s.code, s -> s));
        Set<String> seen = new HashSet<>();
        for (SlotShape shape : body.slots()) {
            check(shape);
            if (!seen.add(shape.id())) {
                throw badRequest("Trung ma o " + shape.id());
            }
            Slot slot = existing.remove(shape.id());
            if (slot == null) {
                slot = new Slot();
                slot.cameraId = id;
                slot.code = shape.id();
            }
            slot.areaId = body.areaId();
            slot.polygon = shape.polygon();
            slots.save(slot);
        }
        slots.deleteAll(existing.values());
        return getSlots(id);
    }

    private static void check(SlotShape shape) {
        boolean valid = shape.polygon().size() >= 3 && shape.polygon().stream().allMatch(point ->
                point != null && point.size() == 2
                        && point.stream().allMatch(v -> v != null && v >= 0 && v <= 100));
        if (!valid) {
            throw badRequest("O " + shape.id() + ": can it nhat 3 diem [x,y] trong khoang 0..100");
        }
    }

    private Camera find(long id) {
        return cameras.findById(id).orElseThrow(() -> notFound("Khong co camera " + id));
    }
}
