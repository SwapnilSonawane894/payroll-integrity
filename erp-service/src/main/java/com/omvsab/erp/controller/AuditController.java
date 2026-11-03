package com.omvsab.erp.controller;

import com.omvsab.erp.dto.AuditDecisionRequestDTO;
import com.omvsab.erp.dto.AuditQueueItemDTO;
import com.omvsab.erp.dto.SystemIntegrityReportDTO;
import com.omvsab.erp.model.AuditDecision;
import com.omvsab.erp.service.AuditService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/audit")
public class AuditController {
    private final AuditService auditService;
    public AuditController(AuditService auditService) { this.auditService = auditService; }

    @GetMapping("/queue")
    public List<AuditQueueItemDTO> getActiveLearningQueue() { return auditService.generateActiveLearningQueue(); }

    @PostMapping("/decisions")
    public AuditDecision submitDecision(@Valid @RequestBody AuditDecisionRequestDTO request, Principal principal) {
        if ("TIMESHEET".equalsIgnoreCase(request.getTargetType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Timesheet decisions must be routed through /api/timesheets/resolve");
        }
        String supervisorId = principal != null ? principal.getName() : "SYSTEM";
        request.setSupervisorId(supervisorId);
        return auditService.recordDecision(request);
    }

    @GetMapping("/decisions")
    public List<AuditDecision> getHistoricalDecisions() { return auditService.getAllDecisions(); }

    @GetMapping("/system-integrity")
    public SystemIntegrityReportDTO getSystemIntegrityReport() { return auditService.compileSystemIntegrityReport(); }
}