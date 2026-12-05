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

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PayslipControllerTest {

    // Non-default values: pf 10%, esic 1% under a 7000 ceiling.
    private PayslipController controller(PayrollPeriod period, PayrollService payrollService,
                                         PayrollAdjustmentRepository adjustments) {
        PayrollProperties props = new PayrollProperties();
        props.getFinance().setHourlyRateInr(500);
        props.getFinance().setOtMultiplier(1.5);
        props.getFinance().setPtThreshold(10000);
        props.getFinance().setPtDeduction(200);
        props.getFinance().setPfRate(0.10);
        props.getFinance().setEsicRate(0.01);
        props.getFinance().setEsicWageCeiling(7000);

        PayrollPeriodRepository periods = mock(PayrollPeriodRepository.class);
        when(periods.findByPeriodCode("P1")).thenReturn(Optional.of(period));
        EmployeeRepository employees = mock(EmployeeRepository.class);
        when(employees.findAll()).thenReturn(List.of(emp("A"), emp("B")));
        return new PayslipController(payrollService, periods, adjustments, employees, props);
    }

    private static Employee emp(String code) {
        Employee e = new Employee();
        e.setEmpCode(code);
        e.setFullName(code);
        return e;
    }

    private static PayrollPeriod period(String status) {
        PayrollPeriod p = new PayrollPeriod();
        p.setId(1L);
        p.setPeriodCode("P1");
        p.setStatus(status);
        return p;
    }

    private static PayrollAdjustment adjustment(String code, int regularMinutes) {
        PayrollAdjustment a = new PayrollAdjustment();
        a.setEmpCode(code);
        a.setRegularDeltaMinutes(regularMinutes);
        a.setOtDeltaMinutes(0);
        return a;
    }

    private static void assertConfigApplied(List<PayslipDTO> out) {
        PayslipDTO a = out.stream().filter(x -> x.getEmpCode().equals("A")).findFirst().orElseThrow();
        PayslipDTO b = out.stream().filter(x -> x.getEmpCode().equals("B")).findFirst().orElseThrow();
        // A: 16h -> 8000 gross, above the 7000 ceiling so no ESIC
        assertEquals(8000.0, a.getGrossSalary());
        assertEquals(800.0, a.getPfDeduction());
        assertEquals(0.0, a.getEsicDeduction());
        assertEquals(0.0, a.getProfessionalTax());
        assertEquals(7200.0, a.getNetSalary());
        // B: 8h -> 4000 gross, ESIC 1%
        assertEquals(4000.0, b.getGrossSalary());
        assertEquals(400.0, b.getPfDeduction());
        assertEquals(40.0, b.getEsicDeduction());
        assertEquals(3560.0, b.getNetSalary());
    }

    @Test
    void openPeriodUsesConfiguredRates() {
        PayrollService payrollService = mock(PayrollService.class);
        PayrollService.EmployeePayable a = new PayrollService.EmployeePayable();
        a.regularMinutes = 960;
        PayrollService.EmployeePayable b = new PayrollService.EmployeePayable();
        b.regularMinutes = 480;
        PayrollPeriod period = period("OPEN");
        when(payrollService.calculateOpenPeriodPayable(period)).thenReturn(Map.of("A", a, "B", b));

        List<PayslipDTO> out = controller(period, payrollService, mock(PayrollAdjustmentRepository.class))
                .generatePayslips("P1");
        assertConfigApplied(out);
    }

    @Test
    void closedPeriodUsesConfiguredRates() {
        PayrollService payrollService = mock(PayrollService.class);
        when(payrollService.calculateOpenPeriodPayable(any())).thenReturn(Map.of());
        PayrollAdjustmentRepository adjustments = mock(PayrollAdjustmentRepository.class);
        when(adjustments.findByPayrollPeriodId(1L)).thenReturn(List.of(adjustment("A", 960), adjustment("B", 480)));

        List<PayslipDTO> out = controller(period("CLOSED"), payrollService, adjustments).generatePayslips("P1");
        assertConfigApplied(out);
    }
}
