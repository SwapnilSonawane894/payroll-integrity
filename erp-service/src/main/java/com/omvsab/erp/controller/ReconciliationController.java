package com.omvsab.erp.controller;

import com.omvsab.erp.dto.GhostReconciliationDTO;
import com.omvsab.erp.service.ReconciliationService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reconciliation")
public class ReconciliationController {

    private final ReconciliationService reconciliationService;

    public ReconciliationController(ReconciliationService reconciliationService) {
        this.reconciliationService = reconciliationService;
    }

    @GetMapping("/ghost-analysis")
    public GhostReconciliationDTO getGhostAnalysis() {
        return reconciliationService.executeReconciliation();
    }
}