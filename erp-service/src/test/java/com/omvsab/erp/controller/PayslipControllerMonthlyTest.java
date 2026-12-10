package com.omvsab.erp.controller;

import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.PayslipDTO;
import com.omvsab.erp.model.Employee;
import com.omvsab.erp.model.PayrollAdjustment;
import com.omvsab.erp.model.PayrollPeriod;
import com.omvsab.erp.repository.EmployeeRepository;
import com.omvsab.erp.repository.PayrollAdjustmentRepository;
import com.omvsab.erp.repository.PayrollPeriodRepository;
import com.omvsab.erp.service.PayrollService;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PayslipControllerMonthlyTest {

    private static PayrollProperties props() {
        PayrollProperties p = new PayrollProperties();
        p.setStandardShiftHours(8.0);
        PayrollProperties.Finance f = p.getFinance();
        f.setHourlyRateInr(500);
        f.setOtMultiplier(1.5);
        f.setPtThreshold(10000);
        f.setPtDeduction(200);
        f.setPfRate(0.12);
        f.setEsicRate(0.0075);
        f.setEsicWageCeiling(21000);
        f.setPfWageCeiling(15000);
        f.setEmployerPfRate(0.13);
        f.setEmployerEsicRate(0.0325);
        f.setEsicBasis("BASIC");
        f.setMonthlyPtDeduction(0);
        f.setMonthlyOtDivisorDays(26);
        return p;
    }

    private static Employee monthly() {
        Employee e = new Employee();
        e.setEmpCode("M");
        e.setFullName("Monthly Person");
        e.setSalaryMode("MONTHLY");
        e.setBasicMonthly(18000.0);
        e.setHraMonthly(7800.0);
        e.setSpecialAllowanceMonthly(9635.0);
        e.setPfApplicable(true);
        e.setEsicApplicable(true);
        return e;
    }

    private static Employee hourly() {
        Employee e = new Employee();
        e.setEmpCode("H");
        e.setFullName("Hourly Person");
        return e;
    }

    private static PayrollPeriod period(String status) {
        PayrollPeriod p = new PayrollPeriod();
        p.setId(1L);
        p.setPeriodCode("P1");
        p.setStatus(status);
        p.setStartDate(LocalDate.of(2026, 11, 1));
        p.setEndDate(LocalDate.of(2026, 11, 30));
        return p;
    }

    private static PayslipController controller(PayrollPeriod period, PayrollService service,
                                                PayrollAdjustmentRepository adjustments) {
        PayrollPeriodRepository periods = mock(PayrollPeriodRepository.class);
        when(periods.findByPeriodCode("P1")).thenReturn(Optional.of(period));
        EmployeeRepository employees = mock(EmployeeRepository.class);
        when(employees.findAll()).thenReturn(List.of(monthly(), hourly()));
        return new PayslipController(service, periods, adjustments, employees, props());
    }

    private static PayslipDTO find(List<PayslipDTO> out, String code) {
        return out.stream().filter(x -> x.getEmpCode().equals(code)).findFirst().orElseThrow();
    }

    private static PayrollAdjustment adjustment(String code, int regularMinutes) {
        PayrollAdjustment a = new PayrollAdjustment();
        a.setEmpCode(code);
        a.setRegularDeltaMinutes(regularMinutes);
        a.setOtDeltaMinutes(0);
        return a;
    }

    private static void assertMonthly26Of30(PayslipDTO m) {
        assertEquals("MONTHLY", m.getSalaryMode());
        assertEquals(26.0, m.getPaidDays());
        assertEquals(4.0, m.getLopDays());
        assertEquals(15600.0, m.getBasicEarned());
        assertEquals(6760.0, m.getHraEarned());
        assertEquals(8350.0, m.getSpecialEarned());
        assertEquals(0.0, m.getOvertimePay());
        assertEquals(30710.0, m.getGrossSalary());
        assertEquals(1800.0, m.getPfDeduction());
        assertEquals(117.0, m.getEsicDeduction());
        assertEquals(0.0, m.getProfessionalTax());
        assertEquals(28793.0, m.getNetSalary());
        assertEquals(1950.0, m.getEmployerPf());
        assertEquals(507.0, m.getEmployerEsic());
    }

    private static void assertHourlyUnchanged(PayslipDTO h) {
        assertEquals(4000.0, h.getGrossSalary());     // 8h * 500
        assertEquals(480.0, h.getPfDeduction());      // 12%
        assertEquals(30.0, h.getEsicDeduction());     // 0.75%
        assertEquals(0.0, h.getProfessionalTax());
        assertEquals(3490.0, h.getNetSalary());
        assertNull(h.getSalaryMode());
        assertNull(h.getPaidDays());
        assertNull(h.getLopDays());
        assertNull(h.getBasicEarned());
        assertNull(h.getHraEarned());
        assertNull(h.getSpecialEarned());
        assertNull(h.getOvertimePay());
        assertNull(h.getEmployerPf());
        assertNull(h.getEmployerEsic());
    }

    @Test
    void openPeriodMonthlyAndHourly() {
        PayrollService service = mock(PayrollService.class);
        PayrollService.EmployeePayable m = new PayrollService.EmployeePayable();
        m.regularMinutes = 26 * 480;
        PayrollService.EmployeePayable h = new PayrollService.EmployeePayable();
        h.regularMinutes = 480;
        PayrollPeriod period = period("OPEN");
        when(service.calculateOpenPeriodPayable(period)).thenReturn(Map.of("M", m, "H", h));

        List<PayslipDTO> out = controller(period, service, mock(PayrollAdjustmentRepository.class))
                .generatePayslips("P1");

        assertMonthly26Of30(find(out, "M"));
        assertHourlyUnchanged(find(out, "H"));
    }

    @Test
    void closedPeriodMonthlyComesFromTheLedgerAndHourlyIsUnchanged() {
        PayrollService service = mock(PayrollService.class);
        when(service.calculateOpenPeriodPayable(any())).thenReturn(Map.of());
        PayrollAdjustmentRepository adjustments = mock(PayrollAdjustmentRepository.class);
        // Two ledger rows add up to the same 26 paid days (late data reconcile adds a delta row).
        when(adjustments.findByPayrollPeriodId(1L)).thenReturn(List.of(
                adjustment("M", 25 * 480), adjustment("M", 480), adjustment("H", 480)));

        List<PayslipDTO> out = controller(period("CLOSED"), service, adjustments).generatePayslips("P1");

        assertMonthly26Of30(find(out, "M"));
        assertHourlyUnchanged(find(out, "H"));
    }
}
