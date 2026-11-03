package com.omvsab.erp.controller;

import com.omvsab.erp.dto.TimesheetDTO;
import com.omvsab.erp.dto.TimesheetResolutionRequestDTO;
import com.omvsab.erp.model.enums.ApprovalStatus;
import com.omvsab.erp.model.enums.DecisionType;
import com.omvsab.erp.repository.EmployeeRepository;
import com.omvsab.erp.service.AuditService;
import com.omvsab.erp.service.TimesheetService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/timesheets")
public class TimesheetController {

    private final TimesheetService timesheetService;
    private final AuditService auditService;
    private final EmployeeRepository employeeRepository;

    public TimesheetController(TimesheetService timesheetService, AuditService auditService, EmployeeRepository employeeRepository) {
        this.timesheetService = timesheetService;
        this.auditService = auditService;
        this.employeeRepository = employeeRepository;
    }

    @GetMapping
    public List<TimesheetDTO> getTimesheets() {
        return timesheetService.generateTimesheets();
    }

    @PostMapping("/resolve")
    public ResponseEntity<Map<String, Object>> resolveImputedTimesheet(
            @Valid @RequestBody TimesheetResolutionRequestDTO payload, Principal principal) {

        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unauthorized access.");
        }

        if (employeeRepository.findByEmpCode(payload.getEmpCode()).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found.");
        }

        List<TimesheetDTO> sheets = timesheetService.generateTimesheets();
        TimesheetDTO targetShift = sheets.stream()
                .filter(ts -> ts.getEmpCode().equals(payload.getEmpCode()) && ts.getShiftDate().toString().equals(payload.getShiftDate()))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Shift not found for date: " + payload.getShiftDate()));

        if (!Boolean.TRUE.equals(targetShift.getMissingOutPunch()) ||
                !ApprovalStatus.PENDING_SUPERVISOR_APPROVAL.name().equals(targetShift.getApprovalStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Shift is not pending supervisor approval.");
        }

        String supervisor = principal.getName();
        double finalHours = DecisionType.REJECTED.name().equals(payload.getDecision()) ? 0.0 : payload.getApprovedHours();
        auditService.recordTimesheetDecision(payload.getEmpCode(), payload.getShiftDate(),
                payload.getDecision(), finalHours, payload.getResolutionNote(), supervisor);

        Map<String, Object> response = new HashMap<>();
        response.put("status", "SUCCESS");
        response.put("resolvedEmpCode", payload.getEmpCode());
        response.put("shiftDate", payload.getShiftDate());
        response.put("approvedHours", finalHours);
        response.put("decision", payload.getDecision());
        response.put("supervisor", supervisor);
        response.put("approvalStatus", DecisionType.REJECTED.name().equals(payload.getDecision())
                ? ApprovalStatus.REJECTED.name()
                : ApprovalStatus.SUPERVISOR_RESOLVED.name());

        return ResponseEntity.ok(response);
    }
}