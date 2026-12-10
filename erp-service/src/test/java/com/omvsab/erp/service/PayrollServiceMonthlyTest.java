package com.omvsab.erp.service;

import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.OvertimeRecordDTO;
import com.omvsab.erp.dto.TimesheetDTO;
import com.omvsab.erp.model.Employee;
import com.omvsab.erp.model.PayrollPeriod;
import com.omvsab.erp.repository.EmployeeRepository;
import com.omvsab.erp.repository.PayrollAdjustmentRepository;
import com.omvsab.erp.repository.PayrollPeriodRepository;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PayrollServiceMonthlyTest {

    private static TimesheetDTO sheet(String emp, LocalDate day, double hours) {
        TimesheetDTO t = new TimesheetDTO();
        t.setEmpCode(emp);
        t.setShiftDate(day);
        t.setTotalHours(hours);
        t.setApprovalStatus("AUTO_APPROVED");
        t.setImputedHours(0.0);
        return t;
    }

    private static Employee employee(String code, String mode) {
        Employee e = new Employee();
        e.setEmpCode(code);
        e.setFullName(code);
        e.setSalaryMode(mode);
        return e;
    }

    @Test
    void monthlyRegularMinutesComeFromPaidDaysWhileHourlyIsUnchanged() {
        LocalDate nov2 = LocalDate.of(2026, 11, 2);   // Monday
        TimesheetService timesheets = mock(TimesheetService.class);
        when(timesheets.generateTimesheets()).thenReturn(List.of(
                sheet("M", nov2, 10.0),                   // full day, 2h overtime
                sheet("M", nov2.plusDays(1), 5.0),        // half day
                sheet("M", nov2.plusDays(2), 2.0),        // below the half-day minimum
                sheet("H", nov2, 8.0)));

        OvertimeRecordDTO ot = new OvertimeRecordDTO();
        ot.setEmpCode("M");
        ot.setShiftDate(nov2);
        ot.setRegularHours(8.0);
        ot.setOvertimeHours(2.0);
        ot.setOvertimeStatus("TRUSTED_AUTO_APPROVED");
        OvertimeService overtime = mock(OvertimeService.class);
        when(overtime.calculateOvertimeAudit()).thenReturn(List.of(ot));

        EmployeeRepository employees = mock(EmployeeRepository.class);
        when(employees.findAll()).thenReturn(List.of(employee("M", "MONTHLY"), employee("H", null)));

        PayrollProperties props = new PayrollProperties();
        props.setStandardShiftHours(8.0);
        props.getAttendance().setWeeklyOffDays(List.of(DayOfWeek.SUNDAY));
        props.getAttendance().setHolidays(List.of());
        props.getAttendance().setFullDayMinHours(7.0);
        props.getAttendance().setHalfDayMinHours(4.0);

        PayrollService service = new PayrollService(mock(PayrollPeriodRepository.class),
                mock(PayrollAdjustmentRepository.class), timesheets, overtime, employees,
                mock(TransactionTemplate.class), props,
                mock(com.omvsab.erp.repository.AbsenceRepository.class));

        PayrollPeriod period = new PayrollPeriod();
        period.setStartDate(LocalDate.of(2026, 11, 1));
        period.setEndDate(LocalDate.of(2026, 11, 30));

        Map<String, PayrollService.EmployeePayable> payables = service.calculateOpenPeriodPayable(period);

        // 25 working days, present 1 + 0.5 + 0 = 1.5, lop 23.5, paid 30 - 23.5 = 6.5 days
        assertEquals(3120, payables.get("M").regularMinutes);
        assertEquals(120, payables.get("M").approvedOtMinutes);
        // HOURLY keeps the existing per-shift logic
        assertEquals(480, payables.get("H").regularMinutes);
        assertEquals(0, payables.get("H").approvedOtMinutes);
    }
}
