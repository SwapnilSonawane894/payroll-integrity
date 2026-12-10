package com.omvsab.erp.service;

import com.omvsab.erp.service.MonthlySalaryCalculator.Attendance;
import org.junit.jupiter.api.Test;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;

class MonthlySalaryCalculatorAbsenceTest {

    private static final LocalDate START = LocalDate.of(2026, 11, 1);   // a Sunday
    private static final LocalDate END = LocalDate.of(2026, 11, 30);

    private static Set<LocalDate> days(LocalDate from, LocalDate to) {
        Set<LocalDate> set = new HashSet<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            set.add(d);
        }
        return set;
    }

    @Test
    void paidAbsenceDaysCountAsFullPresentDaysWithoutPunches() {
        Attendance a = MonthlySalaryCalculator.attendance(START, END, Set.of(DayOfWeek.SUNDAY), Set.of(),
                Map.of(), days(LocalDate.of(2026, 11, 2), LocalDate.of(2026, 11, 6)), 7.0, 4.0);

        assertEquals(25, a.workingDays());
        assertEquals(5.0, a.presentDays());
        assertEquals(20.0, a.lopDays());
        assertEquals(10.0, a.paidDays());
    }

    @Test
    void punchesWinEvenWhenTheyScoreLowerThanTheAbsence() {
        Map<LocalDate, Double> hours = Map.of(
                LocalDate.of(2026, 11, 3), 5.0,    // half day
                LocalDate.of(2026, 11, 4), 2.0);   // below half-day minimum, still "punched"
        Attendance a = MonthlySalaryCalculator.attendance(START, END, Set.of(DayOfWeek.SUNDAY), Set.of(),
                hours, days(LocalDate.of(2026, 11, 2), LocalDate.of(2026, 11, 6)), 7.0, 4.0);

        assertEquals(3.5, a.presentDays());
        assertEquals(8.5, a.paidDays());
    }

    @Test
    void weeklyOffDaysAndHolidaysInsideAnAbsenceAreNotCountedTwice() {
        // Absence Nov 1-9 covers Sundays 1 and 8 and the Nov 4 holiday: 6 working days remain (2,3,5,6,7,9).
        Attendance a = MonthlySalaryCalculator.attendance(START, END, Set.of(DayOfWeek.SUNDAY),
                Set.of(LocalDate.of(2026, 11, 4)), Map.of(),
                days(LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 9)), 7.0, 4.0);

        assertEquals(24, a.workingDays());
        assertEquals(6.0, a.presentDays());
        assertEquals(18.0, a.lopDays());
        assertEquals(12.0, a.paidDays());
    }

    @Test
    void emptyAbsenceSetBehavesLikeTheOriginalCalculation() {
        Attendance without = MonthlySalaryCalculator.attendance(START, END, Set.of(DayOfWeek.SUNDAY), Set.of(),
                Map.of(), 7.0, 4.0);
        Attendance withEmpty = MonthlySalaryCalculator.attendance(START, END, Set.of(DayOfWeek.SUNDAY), Set.of(),
                Map.of(), Set.of(), 7.0, 4.0);

        assertEquals(without, withEmpty);
    }
}
