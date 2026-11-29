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

        // CLOSED periods read financials purely from the immutable ledger
        if (PeriodStatus.CLOSED.name().equals(period.getStatus())) {
            List<PayrollAdjustment> adjustments = adjustmentRepository.findByPayrollPeriodId(period.getId());
            Map<String, List<PayrollAdjustment>> adjByEmp = adjustments.stream()
                    .collect(Collectors.groupingBy(PayrollAdjustment::getEmpCode));

            // Display metadata (pending/suppressed) does not affect the ledger payout
            Map<String, PayrollService.EmployeePayable> displayStats = payrollService.calculateOpenPeriodPayable(period);

            for (Map.Entry<String, List<PayrollAdjustment>> entry : adjByEmp.entrySet()) {
                String empCode = entry.getKey();
                if (!empNameMap.containsKey(empCode)) continue;

                int totalRegMins = entry.getValue().stream().mapToInt(PayrollAdjustment::getRegularDeltaMinutes).sum();
                int totalOtMins = entry.getValue().stream().mapToInt(PayrollAdjustment::getOtDeltaMinutes).sum();

                PayrollService.EmployeePayable stats = displayStats.getOrDefault(empCode, new PayrollService.EmployeePayable());

                payslips.add(buildPayslip(empCode, empNameMap.get(empCode), periodCode + " (LEDGER)",
                        totalRegMins / 60.0, totalOtMins / 60.0,
                        stats.suppressedOtMinutes / 60.0, stats.pendingOtMinutes / 60.0));
            }
            return payslips;
        }

        // OPEN periods calculate entirely from live timesheet states
        Map<String, PayrollService.EmployeePayable> openPayables = payrollService.calculateOpenPeriodPayable(period);
        for (Map.Entry<String, PayrollService.EmployeePayable> entry : openPayables.entrySet()) {
            String empCode = entry.getKey();
            if (!empNameMap.containsKey(empCode)) continue;

            PayrollService.EmployeePayable p = entry.getValue();
            payslips.add(buildPayslip(empCode, empNameMap.get(empCode), periodCode,
                    p.regularMinutes / 60.0, p.approvedOtMinutes / 60.0,
                    p.suppressedOtMinutes / 60.0, p.pendingOtMinutes / 60.0));
        }
        return payslips;
    }

    private PayslipDTO buildPayslip(String empCode, String empName, String periodLabel,
                                    double regularHours, double otHours,
                                    double suppressedOt, double pendingOt) {
        PayrollProperties.Finance finance = payrollProperties.getFinance();
        double rate = finance.getHourlyRateInr();

        double gross = (regularHours * rate) + (otHours * rate * finance.getOtMultiplier());
        double pf = Math.round(gross * finance.getPfRate());
        double esic = gross <= finance.getEsicWageCeiling() ? Math.round(gross * finance.getEsicRate()) : 0.0;
        double pt = gross > finance.getPtThreshold() ? finance.getPtDeduction() : 0.0;

        PayslipDTO dto = new PayslipDTO();
        dto.setEmpCode(empCode);
        dto.setEmpName(empName);
        dto.setPeriodCode(periodLabel);
        dto.setTotalRegularHours(Math.round(regularHours * 100.0) / 100.0);
        dto.setTotalApprovedOvertime(Math.round(otHours * 100.0) / 100.0);
        dto.setSuppressedFraudOvertime(Math.round(suppressedOt * 100.0) / 100.0);
        dto.setPendingAuditOvertime(Math.round(pendingOt * 100.0) / 100.0);
        dto.setGrossSalary(Math.round(gross * 100.0) / 100.0);
        dto.setPfDeduction(pf);
        dto.setEsicDeduction(esic);
        dto.setProfessionalTax(pt);
        dto.setNetSalary(Math.round((gross - pf - esic - pt) * 100.0) / 100.0);
        return dto;
    }
}
