package com.parkvision.lot;

import com.parkvision.auth.LotAccess;
import static com.parkvision.common.ApiErrors.notFound;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
class LotController {
    private final LotRepository lots;
    private final AreaRepository areas;

    private final LotAccess access;

    LotController(LotRepository lots, AreaRepository areas, LotAccess access) {
        this.access = access;
        this.lots = lots;
        this.areas = areas;
    }

    @GetMapping("/lots")
    List<Lot> list() {
        var mine = access.lots();
        return lots.findAll().stream().filter(lot -> mine.contains(lot.id)).toList();
    }

    @PostMapping("/lots")
    @ResponseStatus(HttpStatus.CREATED)
    Lot create(@Valid @RequestBody Lot body) {
        body.id = null;
        body.publicVisible = Boolean.TRUE.equals(body.publicVisible);
        return lots.save(body);
    }

    @PutMapping("/lots/{id}")
    Lot update(@PathVariable long id, @Valid @RequestBody Lot body) {
        Lot old = find(id);
        if (body.publicVisible == null) {
            body.publicVisible = old.publicVisible;
        }
        body.id = id;
        return lots.save(body);
    }

    @DeleteMapping("/lots/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable long id) {
        lots.delete(find(id));
    }

    @GetMapping("/lots/{id}/areas")
    List<Area> listAreas(@PathVariable long id) {
        return areas.findByLotIdOrderById(find(id).id);
    }

    @PostMapping("/lots/{id}/areas")
    @ResponseStatus(HttpStatus.CREATED)
    Area createArea(@PathVariable long id, @Valid @RequestBody Area body) {
        body.id = null;
        body.lotId = find(id).id;
        return areas.save(body);
    }

    @PutMapping("/areas/{id}")
    Area updateArea(@PathVariable long id, @Valid @RequestBody Area body) {
        Area area = findArea(id);
        area.name = body.name;
        return areas.save(area);
    }

    @DeleteMapping("/areas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteArea(@PathVariable long id) {
        areas.delete(findArea(id));
    }

    private Lot find(long id) {
        return lots.findById(id).orElseThrow(() -> notFound("Khong co bai " + id));
    }

    private Area findArea(long id) {
        return areas.findById(id).orElseThrow(() -> notFound("Khong co khu vuc " + id));
    }
}
