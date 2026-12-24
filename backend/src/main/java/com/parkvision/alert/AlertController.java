package com.parkvision.alert;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class AlertController {
    private final AlertRepository alerts;

    AlertController(AlertRepository alerts) {
        this.alerts = alerts;
    }

    @GetMapping("/api/alerts")
    List<Alert> list(@RequestParam(defaultValue = "false") boolean open) {
        return open ? alerts.findByClosedAtIsNullOrderByOpenedAtDesc() : alerts.findTop200ByOrderByOpenedAtDesc();
    }
}
