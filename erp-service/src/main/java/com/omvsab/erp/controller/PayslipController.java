package com.omvsab.erp.controller;

import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.PayslipDTO;
import com.omvsab.erp.model.Employee;
import com.omvsab.erp.model.PayrollAdjustment;
import com.omvsab.erp.model.PayrollPeriod;
import com.omvsab.erp.model.enums.PeriodStatus;
import com.omvsab.erp.repository.EmployeeRepository;
import com.omvsab.erp.repository.PayrollAdjustmentRepository;
import com.omvsab.erp.repository.PayrollPeriodRepository;
import com.omvsab.erp.service.PayrollService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/payroll/payslips")
public class PayslipController {

    private final PayrollService payrollService;
    private final PayrollPeriodRepository periodRepository;
    private final PayrollAdjustmentRepository adjustmentRepository;
    private final EmployeeRepository employeeRepository;
    private final PayrollProperties payrollProperties;

    public PayslipController(PayrollService payrollService,
                             PayrollPeriodRepository periodRepository,
                             PayrollAdjustmentRepository adjustmentRepository,
                             EmployeeRepository employeeRepository,
                             PayrollProperties payrollProperties) {
        this.payrollService = payrollService;
        this.periodRepository = periodRepository;
        this.adjustmentRepository = adjustmentRepository;
        this.employeeRepository = employeeRepository;
        this.payrollProperties = payrollProperties;
    }

    @GetMapping("/generate/{periodCode}")
    public List<PayslipDTO> generatePayslips(@PathVariable String periodCode) {
        PayrollPeriod period = periodRepository.findByPeriodCode(periodCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payroll Period not found."));

        Map<String, String> empNameMap = employeeRepository.findAll().stream()
                .collect(Collectors.toMap(Employee::getEmpCode, Employee::getFullName));

        List<PayslipDTO> payslips = new ArrayList<>();
        double rate = payrollProperties.getFinance().getHourlyRateInr();
        double multiplier = payrollProperties.getFinance().getOtMultiplier();
        double ptThreshold = payrollProperties.getFinance().getPtThreshold();
        double ptDeduction = payrollProperties.getFinance().getPtDeduction();

        // CLOSED Periods read purely from the immutable ledger for financials
        if (PeriodStatus.CLOSED.name().equals(period.getStatus())) {
            List<PayrollAdjustment> adjustments = adjustmentRepository.findByPayrollPeriodId(period.getId());
            Map<String, List<PayrollAdjustment>> adjByEmp = adjustments.stream()
                    .collect(Collectors.groupingBy(PayrollAdjustment::getEmpCode));

            // Fetch display metadata (pending/suppressed) without affecting the immutable ledger payout
            Map<String, PayrollService.EmployeePayable> displayStats = payrollService.calculateOpenPeriodPayable(period);

            for (Map.Entry<String, List<PayrollAdjustment>> entry : adjByEmp.entrySet()) {
                String empCode = entry.getKey();
                if (!empNameMap.containsKey(empCode)) continue;

                int totalRegMins = entry.getValue().stream().mapToInt(PayrollAdjustment::getRegularDeltaMinutes).sum();
                int totalOtMins = entry.getValue().stream().mapToInt(PayrollAdjustment::getOtDeltaMinutes).sum();

                double regularHours = totalRegMins / 60.0;
                double otHours = totalOtMins / 60.0;
                
                PayrollService.EmployeePayable stats = displayStats.getOrDefault(empCode, new PayrollService.EmployeePayable());
                double suppressedOt = stats.suppressedOtMinutes / 60.0;
                double pendingOt = stats.pendingOtMinutes / 60.0;

                double gross = (regularHours * rate) + (otHours * rate * multiplier);
                double pf = Math.round(gross * 0.12);
                double esic = gross <= 21000 ? Math.round(gross * 0.0075) : 0.0;
                double pt = gross > ptThreshold ? ptDeduction : 0.0;

                PayslipDTO dto = new PayslipDTO();
                dto.setEmpCode(empCode);
                dto.setEmpName(empNameMap.get(empCode));
                dto.setPeriodCode(periodCode + " (LEDGER)");
                dto.setTotalRegularHours(Math.round(regularHours * 100.0) / 100.0);
                dto.setTotalApprovedOvertime(Math.round(otHours * 100.0) / 100.0);
                dto.setSuppressedFraudOvertime(Math.round(suppressedOt * 100.0) / 100.0);
                dto.setPendingAuditOvertime(Math.round(pendingOt * 100.0) / 100.0);
                dto.setGrossSalary(Math.round(gross * 100.0) / 100.0);
                dto.setPfDeduction(pf);
                dto.setEsicDeduction(esic);
                dto.setProfessionalTax(pt);
                dto.setNetSalary(Math.round((gross - pf - esic - pt) * 100.0) / 100.0);
                payslips.add(dto);
            }
            return payslips;
        }

        // OPEN Periods calculate entirely from live timesheet states
        Map<String, PayrollService.EmployeePayable> openPayables = payrollService.calculateOpenPeriodPayable(period);
        for (Map.Entry<String, PayrollService.EmployeePayable> entry : openPayables.entrySet()) {
            String empCode = entry.getKey();
            if (!empNameMap.containsKey(empCode)) continue;
            
            PayrollService.EmployeePayable p = entry.getValue();

            double regularHours = p.regularMinutes / 60.0;
            double approvedOt = p.approvedOtMinutes / 60.0;
            double suppressedOt = p.suppressedOtMinutes / 60.0;
            double pendingOt = p.pendingOtMinutes / 60.0;

            double gross = (regularHours * rate) + (approvedOt * rate * multiplier);
            double pf = Math.round(gross * 0.12);
            double esic = gross <= 21000 ? Math.round(gross * 0.0075) : 0.0;
            double pt = gross > ptThreshold ? ptDeduction : 0.0;

            PayslipDTO dto = new PayslipDTO();
            dto.setEmpCode(empCode);
            dto.setEmpName(empNameMap.get(empCode));
            dto.setPeriodCode(periodCode);
            dto.setTotalRegularHours(Math.round(regularHours * 100.0) / 100.0);
            dto.setTotalApprovedOvertime(Math.round(approvedOt * 100.0) / 100.0);
            dto.setSuppressedFraudOvertime(Math.round(suppressedOt * 100.0) / 100.0);
            dto.setPendingAuditOvertime(Math.round(pendingOt * 100.0) / 100.0);
            dto.setGrossSalary(Math.round(gross * 100.0) / 100.0);
            dto.setPfDeduction(pf);
            dto.setEsicDeduction(esic);
            dto.setProfessionalTax(pt);
            dto.setNetSalary(Math.round((gross - pf - esic - pt) * 100.0) / 100.0);
            payslips.add(dto);
        }
        return payslips;
    }
}