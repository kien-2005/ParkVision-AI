package com.parkvision.alert;

import com.parkvision.auth.LotAccess;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class AlertController {
    private final AlertRepository alerts;

    private final LotAccess access;

    AlertController(AlertRepository alerts, LotAccess access) {
        this.access = access;
        this.alerts = alerts;
    }

    @GetMapping("/api/alerts")
    List<Alert> list(@RequestParam(defaultValue = "false") boolean open) {
        var mine = access.cameras();
        return open ? alerts.findByClosedAtIsNullAndCameraIdInOrderByOpenedAtDesc(mine)
                : alerts.findTop200ByCameraIdInOrderByOpenedAtDesc(mine);
    }
}
