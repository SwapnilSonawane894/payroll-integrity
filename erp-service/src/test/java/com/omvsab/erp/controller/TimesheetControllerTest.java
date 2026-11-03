package com.omvsab.erp.controller;

import com.omvsab.erp.dto.AuditDecisionRequestDTO;
import com.omvsab.erp.dto.TimesheetDTO;
import com.omvsab.erp.dto.TimesheetResolutionRequestDTO;
import com.omvsab.erp.model.Employee;
import com.omvsab.erp.repository.EmployeeRepository;
import com.omvsab.erp.service.AuditService;
import com.omvsab.erp.service.TimesheetService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class TimesheetControllerTest {

    @Test
    void resolvePendingShiftUsesTimesheetDecisionPath() {
        TimesheetService timesheetService = mock(TimesheetService.class);
        AuditService auditService = mock(AuditService.class);
        EmployeeRepository employeeRepository = mock(EmployeeRepository.class);

        String empCode = "20";
        String shiftDate = "2026-10-02";
        Employee employee = new Employee();
        employee.setEmpCode(empCode);
        when(employeeRepository.findByEmpCode(empCode)).thenReturn(Optional.of(employee));

        TimesheetDTO pendingShift = new TimesheetDTO();
        pendingShift.setEmpCode(empCode);
        pendingShift.setShiftDate(LocalDate.parse(shiftDate));
        pendingShift.setMissingOutPunch(true);
        pendingShift.setApprovalStatus("PENDING_SUPERVISOR_APPROVAL");
        when(timesheetService.generateTimesheets()).thenReturn(List.of(pendingShift));

        TimesheetResolutionRequestDTO request = new TimesheetResolutionRequestDTO();
        request.setEmpCode(empCode);
        request.setShiftDate(shiftDate);
        request.setDecision("APPROVED");
        request.setApprovedHours(2.5);
        request.setResolutionNote("manual review");
        Principal supervisor = () -> "reviewer";

        TimesheetController controller = new TimesheetController(
                timesheetService, auditService, employeeRepository);
        var response = controller.resolveImputedTimesheet(request, supervisor);

        assertEquals(HttpStatus.OK, response.getStatusCode());
        Map<String, Object> body = response.getBody();
        assertEquals(2.5, body.get("approvedHours"));
        verify(auditService).recordTimesheetDecision(
                empCode, shiftDate, "APPROVED", 2.5, "manual review", "reviewer");
        verify(auditService, never()).recordDecision(any(AuditDecisionRequestDTO.class));
    }
}
