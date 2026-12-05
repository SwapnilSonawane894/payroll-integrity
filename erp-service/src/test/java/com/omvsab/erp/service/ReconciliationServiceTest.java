package com.omvsab.erp.service;

import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.GhostReconciliationDTO;
import com.omvsab.erp.model.AttEvent;
import com.omvsab.erp.model.Employee;
import com.omvsab.erp.repository.AttEventRepository;
import com.omvsab.erp.repository.EmployeeRepository;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ReconciliationServiceTest {

    private static AttEvent punch(String pin, int verify) {
        AttEvent e = mock(AttEvent.class);
        when(e.getPin()).thenReturn(pin);
        when(e.getVerify()).thenReturn(verify);
        when(e.getChannel()).thenReturn("push");
        return e;
    }

    // Four fingerprint punches and one password punch: dominant ratio is 0.80 (4 of 5).
    private GhostReconciliationDTO run(double ratioThreshold, int minPunches) {
        // Build the mocks first: creating a mock inside thenReturn(...) leaves a stubbing unfinished.
        List<AttEvent> events = List.of(
                punch("10", 1), punch("10", 1), punch("10", 1), punch("10", 1), punch("10", 2));
        AttEventRepository punches = mock(AttEventRepository.class);
        when(punches.findAll()).thenReturn(events);

        Employee alice = new Employee();
        alice.setEmpCode("10");
        alice.setFullName("Alice");
        EmployeeRepository employees = mock(EmployeeRepository.class);
        when(employees.findAll()).thenReturn(List.of(alice));

        PayrollProperties props = new PayrollProperties();
        props.getTuning().setDominanceRatioThreshold(ratioThreshold);
        props.getTuning().setMinPunchesForDominance(minPunches);
        return new ReconciliationService(punches, employees, props).executeReconciliation();
    }

    @Test
    void strictThresholdSuppressesDeviation() {
        assertTrue(run(0.90, 5).getNonBiometricPunches().isEmpty());
    }

    @Test
    void lowerThresholdFlagsDeviation() {
        assertEquals(1, run(0.75, 5).getNonBiometricPunches().size());
    }

    @Test
    void higherMinimumPunchCountSkipsEmployee() {
        assertTrue(run(0.75, 6).getNonBiometricPunches().isEmpty());
    }
}