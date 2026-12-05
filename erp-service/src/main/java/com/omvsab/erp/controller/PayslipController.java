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
import com.omvsab.erp.service.MonthlySalaryCalculator;
import com.omvsab.erp.service.PayrollService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.temporal.ChronoUnit;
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

        Map<String, Employee> employees = employeeRepository.findAll().stream()
                .collect(Collectors.toMap(Employee::getEmpCode, e -> e));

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
                Employee employee = employees.get(empCode);
                if (employee == null) continue;

                int totalRegMins = entry.getValue().stream().mapToInt(PayrollAdjustment::getRegularDeltaMinutes).sum();
                int totalOtMins = entry.getValue().stream().mapToInt(PayrollAdjustment::getOtDeltaMinutes).sum();

                PayrollService.EmployeePayable stats = displayStats.getOrDefault(empCode, new PayrollService.EmployeePayable());

                if (Employee.MONTHLY.equals(employee.getSalaryMode())) {
                    payslips.add(buildMonthlyPayslip(employee, periodCode + " (LEDGER)", period,
                            totalRegMins, totalOtMins, stats.suppressedOtMinutes, stats.pendingOtMinutes));
                } else {
                    payslips.add(buildPayslip(empCode, employee.getFullName(), periodCode + " (LEDGER)",
                            totalRegMins / 60.0, totalOtMins / 60.0,
                            stats.suppressedOtMinutes / 60.0, stats.pendingOtMinutes / 60.0));
                }
            }
            return payslips;
        }

        // OPEN periods calculate entirely from live timesheet states
        Map<String, PayrollService.EmployeePayable> openPayables = payrollService.calculateOpenPeriodPayable(period);
        for (Map.Entry<String, PayrollService.EmployeePayable> entry : openPayables.entrySet()) {
            String empCode = entry.getKey();
            Employee employee = employees.get(empCode);
            if (employee == null) continue;

            PayrollService.EmployeePayable p = entry.getValue();
            if (Employee.MONTHLY.equals(employee.getSalaryMode())) {
                payslips.add(buildMonthlyPayslip(employee, periodCode, period,
                        p.regularMinutes, p.approvedOtMinutes, p.suppressedOtMinutes, p.pendingOtMinutes));
            } else {
                payslips.add(buildPayslip(empCode, employee.getFullName(), periodCode,
                        p.regularMinutes / 60.0, p.approvedOtMinutes / 60.0,
                        p.suppressedOtMinutes / 60.0, p.pendingOtMinutes / 60.0));
            }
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

    /**
     * Same derivation for OPEN and CLOSED periods: the fraction comes from the regular minutes
     * (live payable or ledger sum), so a closed payslip never re-reads attendance.
     */
    private PayslipDTO buildMonthlyPayslip(Employee employee, String periodLabel, PayrollPeriod period,
                                           int regularMinutes, int approvedOtMinutes,
                                           int suppressedOtMinutes, int pendingOtMinutes) {
        double standardShiftHours = payrollProperties.getStandardShiftHours();
        int periodDays = (int) ChronoUnit.DAYS.between(period.getStartDate(), period.getEndDate()) + 1;

        BigDecimal fraction = MonthlySalaryCalculator.fraction(regularMinutes, periodDays, standardShiftHours);
        MonthlySalaryCalculator.Result r = MonthlySalaryCalculator.compute(
                profileOf(employee), ratesOf(payrollProperties), fraction, approvedOtMinutes);

        double paidDays = round2(regularMinutes / (standardShiftHours * 60.0));
        double lopDays = round2(Math.max(0.0, periodDays - paidDays));

        PayslipDTO dto = new PayslipDTO();
        dto.setEmpCode(employee.getEmpCode());
        dto.setEmpName(employee.getFullName());
        dto.setPeriodCode(periodLabel);
        dto.setTotalRegularHours(round2(regularMinutes / 60.0));
        dto.setTotalApprovedOvertime(round2(approvedOtMinutes / 60.0));
        dto.setSuppressedFraudOvertime(round2(suppressedOtMinutes / 60.0));
        dto.setPendingAuditOvertime(round2(pendingOtMinutes / 60.0));
        dto.setGrossSalary((double) r.gross());
        dto.setPfDeduction((double) r.pf());
        dto.setEsicDeduction((double) r.esic());
        dto.setProfessionalTax((double) r.professionalTax());
        dto.setNetSalary((double) r.net());
        dto.setSalaryMode(Employee.MONTHLY);
        dto.setPaidDays(paidDays);
        dto.setLopDays(lopDays);
        dto.setBasicEarned((double) r.basicEarned());
        dto.setHraEarned((double) r.hraEarned());
        dto.setSpecialEarned((double) r.specialEarned());
        dto.setOvertimePay((double) r.overtimePay());
        dto.setEmployerPf((double) r.employerPf());
        dto.setEmployerEsic((double) r.employerEsic());
        return dto;
    }

    private static MonthlySalaryCalculator.Profile profileOf(Employee e) {
        return new MonthlySalaryCalculator.Profile(
                nz(e.getBasicMonthly()), nz(e.getHraMonthly()), nz(e.getSpecialAllowanceMonthly()),
                Boolean.TRUE.equals(e.getPfApplicable()), Boolean.TRUE.equals(e.getEsicApplicable()));
    }

    private static MonthlySalaryCalculator.Rates ratesOf(PayrollProperties props) {
        PayrollProperties.Finance f = props.getFinance();
        return new MonthlySalaryCalculator.Rates(
                f.getPfRate(), f.getEmployerPfRate(), f.getPfWageCeiling(),
                f.getEsicRate(), f.getEmployerEsicRate(), f.getEsicWageCeiling(), f.getEsicBasis(),
                f.getPtThreshold(), f.getMonthlyPtDeduction(),
                f.getOtMultiplier(), f.getMonthlyOtDivisorDays(), props.getStandardShiftHours());
    }

    private static double nz(Double value) {
        return value == null ? 0.0 : value;
    }

    private static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
