package com.omvsab.erp.service;

import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.TimesheetDTO;
import com.omvsab.erp.model.Absence;
import com.omvsab.erp.model.Employee;
import com.omvsab.erp.model.PayrollPeriod;
import com.omvsab.erp.model.enums.AbsenceType;
import com.omvsab.erp.repository.AbsenceRepository;
import com.omvsab.erp.repository.EmployeeRepository;
import com.omvsab.erp.repository.PayrollAdjustmentRepository;
import com.omvsab.erp.repository.PayrollPeriodRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * November 2026 has 30 days; Sundays are off, so 25 working days. Each full present day adds one paid day,
 * and one paid day is 480 minutes at an 8 h standard shift.
 */
class PayrollServiceAbsenceTest {

    private static final LocalDate NOV_2 = LocalDate.of(2026, 11, 2);    // Monday
    private static final LocalDate NOV_9 = LocalDate.of(2026, 11, 9);    // Monday
    private static final LocalDate NOV_20 = LocalDate.of(2026, 11, 20);  // Friday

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

    private static Absence absence(String emp, LocalDate from, LocalDate to, AbsenceType type) {
        Absence a = new Absence();
        a.setEmpCode(emp);
        a.setStartDate(from);
        a.setEndDate(to);
        a.setType(type.name());
        return a;
    }

    private static Map<String, PayrollService.EmployeePayable> payables(List<TimesheetDTO> sheets,
                                                                        List<Absence> absences) {
        TimesheetService timesheets = mock(TimesheetService.class);
        when(timesheets.generateTimesheets()).thenReturn(new ArrayList<>(sheets));
        OvertimeService overtime = mock(OvertimeService.class);
        when(overtime.calculateOvertimeAudit()).thenReturn(List.of());
        EmployeeRepository employees = mock(EmployeeRepository.class);
        when(employees.findAll()).thenReturn(List.of(employee("M", "MONTHLY"), employee("H", null)));
        AbsenceRepository absenceRepository = mock(AbsenceRepository.class);
        when(absenceRepository.findByStartDateLessThanEqualAndEndDateGreaterThanEqual(
                any(LocalDate.class), any(LocalDate.class))).thenReturn(absences);

        PayrollProperties props = new PayrollProperties();
        props.setStandardShiftHours(8.0);
        props.getAttendance().setWeeklyOffDays(List.of(DayOfWeek.SUNDAY));
        props.getAttendance().setHolidays(List.of());
        props.getAttendance().setFullDayMinHours(7.0);
        props.getAttendance().setHalfDayMinHours(4.0);
        props.getAbsence().setPaidTypes(List.of(AbsenceType.VACATION, AbsenceType.MEDICAL,
                AbsenceType.OPERATIONAL_CLOSURE));

        PayrollService service = new PayrollService(mock(PayrollPeriodRepository.class),
                mock(PayrollAdjustmentRepository.class), timesheets, overtime, employees,
                mock(TransactionTemplate.class), props, absenceRepository);

        PayrollPeriod period = new PayrollPeriod();
        period.setStartDate(LocalDate.of(2026, 11, 1));
        period.setEndDate(LocalDate.of(2026, 11, 30));
        return service.calculateOpenPeriodPayable(period);
    }

    @ParameterizedTest(name = "{0} absence Nov 2-6 gives {1} minutes")
    @CsvSource({"VACATION,5280", "MEDICAL,5280", "OPERATIONAL_CLOSURE,5280", "PERSONAL,2880"})
    void eachTypeIsPaidOrUnpaidAccordingToConfig(AbsenceType type, int expectedMinutes) {
        // One full punched day (Nov 9) gives 6 paid days = 2880 min. Five paid-absence working days add 2400.
        Map<String, PayrollService.EmployeePayable> result = payables(
                List.of(sheet("M", NOV_9, 8.0)),
                List.of(absence("M", NOV_2, NOV_2.plusDays(4), type)));

        assertEquals(expectedMinutes, result.get("M").regularMinutes);
    }

    @Test
    void paidAbsenceWithoutAnyPunchesStillProducesAPayableRow() {
        Map<String, PayrollService.EmployeePayable> result = payables(
                List.of(), List.of(absence("M", NOV_2, NOV_2.plusDays(4), AbsenceType.VACATION)));

        // present 5, lop 20, paid days 30 - 20 = 10
        assertEquals(10 * 480, result.get("M").regularMinutes);
    }

    @Test
    void unpaidAbsenceWithoutPunchesProducesNoPayableRow() {
        Map<String, PayrollService.EmployeePayable> result = payables(
                List.of(), List.of(absence("M", NOV_2, NOV_2.plusDays(4), AbsenceType.PERSONAL)));

        assertFalse(result.containsKey("M"));
    }

    @Test
    void paidAbsenceOnlyOnAWeeklyOffDayDoesNotCreateARow() {
        LocalDate sunday = LocalDate.of(2026, 11, 8);
        Map<String, PayrollService.EmployeePayable> result = payables(
                List.of(), List.of(absence("M", sunday, sunday, AbsenceType.VACATION)));

        assertFalse(result.containsKey("M"));
    }

    @Test
    void overlappingAbsencesCountEachDayOnce() {
        // VACATION Nov 2-6 and MEDICAL Nov 4-10 cover Nov 2-10: 8 working days (Nov 8 is a Sunday).
        // Plus one punched day (Nov 20): present 9, lop 16, paid days 14.
        Map<String, PayrollService.EmployeePayable> result = payables(
                List.of(sheet("M", NOV_20, 8.0)),
                List.of(absence("M", NOV_2, NOV_2.plusDays(4), AbsenceType.VACATION),
                        absence("M", NOV_2.plusDays(2), NOV_2.plusDays(8), AbsenceType.MEDICAL)));

        assertEquals(14 * 480, result.get("M").regularMinutes);
    }

    @Test
    void paidAbsenceWinsOverAnOverlappingUnpaidAbsence() {
        // VACATION Nov 2-6 overlaps PERSONAL Nov 5-9: only the paid range counts. Present 5 + 1 punched = 6.
        Map<String, PayrollService.EmployeePayable> result = payables(
                List.of(sheet("M", NOV_20, 8.0)),
                List.of(absence("M", NOV_2, NOV_2.plusDays(4), AbsenceType.VACATION),
                        absence("M", NOV_2.plusDays(3), NOV_2.plusDays(7), AbsenceType.PERSONAL)));

        assertEquals(11 * 480, result.get("M").regularMinutes);
    }

    @Test
    void absenceRunningPastThePeriodStartCountsOnlyDaysInsideThePeriod() {
        // Oct 28 - Nov 3: inside the period only Nov 1 (Sunday, already off), Nov 2 and Nov 3.
        // Present 2 + 1 punched = 3, lop 22, paid days 8.
        Map<String, PayrollService.EmployeePayable> result = payables(
                List.of(sheet("M", NOV_20, 8.0)),
                List.of(absence("M", LocalDate.of(2026, 10, 28), LocalDate.of(2026, 11, 3), AbsenceType.VACATION)));

        assertEquals(8 * 480, result.get("M").regularMinutes);
    }

    @Test
    void punchesWinOverAPaidAbsenceOnTheSameDay() {
        // VACATION Nov 2-6. Nov 3 has 5 h (half day) and Nov 4 has 2 h (below the half-day minimum):
        // the punches decide those two days. Present 1 + 0.5 + 0 + 1 + 1 = 3.5, lop 21.5, paid days 8.5.
        Map<String, PayrollService.EmployeePayable> result = payables(
                List.of(sheet("M", NOV_2.plusDays(1), 5.0), sheet("M", NOV_2.plusDays(2), 2.0)),
                List.of(absence("M", NOV_2, NOV_2.plusDays(4), AbsenceType.VACATION)));

        assertEquals(8.5 * 480, result.get("M").regularMinutes);
    }

    @Test
    void absencesOfOtherEmployeesAndHourlyEmployeesAreIgnored() {
        Map<String, PayrollService.EmployeePayable> result = payables(
                List.of(sheet("M", NOV_9, 8.0), sheet("H", NOV_9, 8.0)),
                List.of(absence("H", NOV_2, NOV_2.plusDays(4), AbsenceType.VACATION),
                        absence("X", NOV_2, NOV_2.plusDays(4), AbsenceType.VACATION)));

        assertEquals(6 * 480, result.get("M").regularMinutes);   // only the punched day
        assertEquals(480, result.get("H").regularMinutes);       // hourly: shifts only
        assertTrue(result.size() == 2);
    }
}
