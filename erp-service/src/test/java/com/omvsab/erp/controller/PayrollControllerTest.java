package com.omvsab.erp.controller;

import com.omvsab.erp.model.PayrollPeriod;
import com.omvsab.erp.repository.PayrollPeriodRepository;
import com.omvsab.erp.service.PayrollService;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class PayrollControllerTest {

    @Test
    void listsPeriodsByStartDateWithoutChangingPayrollState() {
        PayrollService payrollService = mock(PayrollService.class);
        PayrollPeriodRepository periodRepository = mock(PayrollPeriodRepository.class);
        PayrollPeriod period = new PayrollPeriod();
        period.setPeriodCode("P1");
        when(periodRepository.findAll(any(Sort.class))).thenReturn(List.of(period));

        PayrollController controller = new PayrollController(payrollService, periodRepository);

        assertEquals(List.of(period), controller.getPeriods());
        verify(periodRepository).findAll(Sort.by(Sort.Direction.ASC, "startDate"));
        verifyNoInteractions(payrollService);
    }
}
