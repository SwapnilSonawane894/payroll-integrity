package com.omvsab.erp.service;

import com.omvsab.erp.service.MonthlySalaryCalculator.Attendance;
import com.omvsab.erp.service.MonthlySalaryCalculator.Profile;
import com.omvsab.erp.service.MonthlySalaryCalculator.Rates;
import com.omvsab.erp.service.MonthlySalaryCalculator.Result;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class MonthlySalaryCalculatorTest {

    private static final LocalDate START = LocalDate.of(2026, 11, 1);   // a Sunday
    private static final LocalDate END = LocalDate.of(2026, 11, 30);

    private static Rates rates(String esicBasis, double monthlyPt) {
        return new Rates(0.12, 0.13, 15000, 0.0075, 0.0325, 21000, esicBasis,
                10000, monthlyPt, 1.5, 26, 8.0);
    }

    private static Result compute(Profile profile, Rates rates, BigDecimal fraction, long otMinutes) {
        return MonthlySalaryCalculator.compute(profile, rates, fraction, otMinutes);
    }

    // ---- proration ---------------------------------------------------------------------------

    @Test
    void twentySixOfThirtyPaidDaysProratesEveryComponent() {
        BigDecimal fraction = MonthlySalaryCalculator.fraction(26 * 480, 30, 8.0);
        Result r = compute(new Profile(18000, 7800, 9635, true, true), rates("BASIC", 0), fraction, 0);

        assertEquals(15600, r.basicEarned());
        assertEquals(6760, r.hraEarned());
        assertEquals(8350, r.specialEarned());       // 9635 * 26/30 = 8350.33
        assertEquals(30710, r.gross());
        assertEquals(1800, r.pf());                  // min(15600, 15000) * 12%
        assertEquals(117, r.esic());                 // 0.75% of earned basic
        assertEquals(0, r.professionalTax());
        assertEquals(28793, r.net());
        assertEquals(1950, r.employerPf());
        assertEquals(507, r.employerEsic());         // 3.25% of earned basic
    }

    @Test
    void fullMonthFractionIsExactlyOne() {
        assertEquals(0, MonthlySalaryCalculator.fraction(30 * 480, 30, 8.0).compareTo(BigDecimal.ONE));
    }

    @Test
    void halfUpRoundingAtEachComponent() {
        Result r = compute(new Profile(1001, 0, 0, false, false), rates("BASIC", 0),
                new BigDecimal("0.5"), 0);
        assertEquals(501, r.basicEarned());          // 500.5 rounds up
    }

    @Test
    void monthlyProfessionalTaxAppliesOnlyAboveThreshold() {
        BigDecimal one = BigDecimal.ONE;
        assertEquals(200, compute(new Profile(18000, 7800, 9635, true, true), rates("BASIC", 200), one, 0)
                .professionalTax());
        assertEquals(0, compute(new Profile(5000, 2000, 1000, true, true), rates("BASIC", 200), one, 0)
                .professionalTax());
    }

    @Test
    void overtimePayUsesBasicDivisorAndStaysOutOfPfAndEsicBases() {
        Result r = compute(new Profile(26000, 10000, 12000, true, true), rates("BASIC", 0), BigDecimal.ONE, 120);
        assertEquals(375, r.overtimePay());          // 2h * (26000 / (26 * 8)) * 1.5
        assertEquals(48375, r.gross());
        assertEquals(1800, r.pf());
        assertEquals(0, r.esic());                   // basic 26000 is above the ESIC ceiling
        assertEquals(0, r.employerEsic());
        assertEquals(1950, r.employerPf());
        assertEquals(46575, r.net());
    }

    @Test
    void applicabilityFlagsSwitchOffPfAndEsic() {
        Result r = compute(new Profile(12000, 6000, 6000, false, false), rates("BASIC", 0), BigDecimal.ONE, 0);
        assertEquals(0, r.pf());
        assertEquals(0, r.employerPf());
        assertEquals(0, r.esic());
        assertEquals(0, r.employerEsic());
    }

    @Test
    void esicBasisSwitchChangesEligibility() {
        Profile mid = new Profile(12000, 6000, 6000, true, true);   // basic 12000, gross 24000
        Result byBasic = compute(mid, rates("BASIC", 0), BigDecimal.ONE, 0);
        assertEquals(90, byBasic.esic());
        assertEquals(390, byBasic.employerEsic());
        Result byGross = compute(mid, rates("GROSS", 0), BigDecimal.ONE, 0);
        assertEquals(0, byGross.esic());
        assertEquals(0, byGross.employerEsic());

        Profile small = new Profile(10000, 5000, 5000, true, true); // gross 20000
        Result grossEligible = compute(small, rates("GROSS", 0), BigDecimal.ONE, 0);
        assertEquals(150, grossEligible.esic());                    // 0.75% of earned gross
        assertEquals(650, grossEligible.employerEsic());
    }

    @Test
    void fractionRejectsNonPositivePeriod() {
        assertThrows(IllegalArgumentException.class, () -> MonthlySalaryCalculator.fraction(480, 0, 8.0));
    }

    // ---- attendance --------------------------------------------------------------------------

    private static Map<LocalDate, Double> hours(double value, LocalDate from, LocalDate to) {
        Map<LocalDate, Double> map = new HashMap<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            map.put(d, value);
        }
        return map;
    }

    @Test
    void fullHalfAndZeroDaysAreCountedAgainstWorkingDays() {
        Map<LocalDate, Double> map = new HashMap<>();
        // Mon-Sat for three weeks (Nov 2-7, 9-14, 16-21): 18 full days
        map.putAll(hours(8.0, LocalDate.of(2026, 11, 2), LocalDate.of(2026, 11, 7)));
        map.putAll(hours(8.0, LocalDate.of(2026, 11, 9), LocalDate.of(2026, 11, 14)));
        map.putAll(hours(8.0, LocalDate.of(2026, 11, 16), LocalDate.of(2026, 11, 21)));
        map.put(LocalDate.of(2026, 11, 23), 5.0);    // half
        map.put(LocalDate.of(2026, 11, 24), 4.0);    // exactly the half-day minimum
        map.put(LocalDate.of(2026, 11, 25), 3.99);   // below half-day minimum
        map.put(LocalDate.of(2026, 11, 26), 7.0);    // exactly the full-day minimum

        Attendance a = MonthlySalaryCalculator.attendance(START, END, Set.of(DayOfWeek.SUNDAY), Set.of(),
                map, 7.0, 4.0);

        assertEquals(30, a.periodDays());
        assertEquals(25, a.workingDays());           // five Sundays are off
        assertEquals(20.0, a.presentDays());
        assertEquals(5.0, a.lopDays());
        assertEquals(25.0, a.paidDays());
    }

    @Test
    void zeroAttendanceLeavesOnlyOffDaysPaid() {
        Attendance a = MonthlySalaryCalculator.attendance(START, END, Set.of(DayOfWeek.SUNDAY), Set.of(),
                Map.of(), 7.0, 4.0);
        assertEquals(0.0, a.presentDays());
        assertEquals(25.0, a.lopDays());
        assertEquals(5.0, a.paidDays());
    }

    @Test
    void weeklyOffAndHolidayHoursAreIgnoredAndDaysAreNotLop() {
        Map<LocalDate, Double> everyDay = hours(8.0, START, END);   // includes Sundays and the holiday
        Attendance withHoliday = MonthlySalaryCalculator.attendance(START, END, Set.of(DayOfWeek.SUNDAY),
                Set.of(LocalDate.of(2026, 11, 11)), everyDay, 7.0, 4.0);
        assertEquals(24, withHoliday.workingDays());
        assertEquals(24.0, withHoliday.presentDays());
        assertEquals(0.0, withHoliday.lopDays());
        assertEquals(30.0, withHoliday.paidDays());

        // The same day is a working day when it is not configured as a holiday.
        Attendance withoutHoliday = MonthlySalaryCalculator.attendance(START, END, Set.of(DayOfWeek.SUNDAY),
                Set.of(), Map.of(), 7.0, 4.0);
        assertEquals(25, withoutHoliday.workingDays());
    }

    @Test
    void twoWeeklyOffDaysReduceWorkingDays() {
        Attendance a = MonthlySalaryCalculator.attendance(START, END,
                Set.of(DayOfWeek.SATURDAY, DayOfWeek.SUNDAY), Set.of(), Map.of(), 7.0, 4.0);
        assertEquals(21, a.workingDays());           // 4 Saturdays + 5 Sundays are off
    }

    @Test
    void paidMinutesRoundsHalfDays() {
        assertEquals(12240, MonthlySalaryCalculator.paidMinutes(25.5, 8.0));
        assertEquals(14400, MonthlySalaryCalculator.paidMinutes(30.0, 8.0));
    }
}
