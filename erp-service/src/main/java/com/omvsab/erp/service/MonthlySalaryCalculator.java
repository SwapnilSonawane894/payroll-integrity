package com.omvsab.erp.service;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.Set;

/**
 * Pure arithmetic for MONTHLY salary profiles (no Spring, no I/O).
 * All rupee components are rounded half-up to whole rupees.
 */
public final class MonthlySalaryCalculator {

    private static final MathContext MC = MathContext.DECIMAL64;
    private static final BigDecimal SIXTY = BigDecimal.valueOf(60);

    private MonthlySalaryCalculator() {}

    public record Profile(double basic, double hra, double special,
                          boolean pfApplicable, boolean esicApplicable) {}

    public record Rates(double pfRate, double employerPfRate, double pfWageCeiling,
                        double esicRate, double employerEsicRate, double esicWageCeiling,
                        String esicBasis,
                        double ptThreshold, double monthlyPtDeduction,
                        double otMultiplier, double otDivisorDays, double standardShiftHours) {}

    public record Attendance(int periodDays, int workingDays, double presentDays,
                             double lopDays, double paidDays) {}

    public record Result(long basicEarned, long hraEarned, long specialEarned, long overtimePay,
                         long gross, long pf, long esic, long professionalTax, long net,
                         long employerPf, long employerEsic) {}

    /** regularMinutes / (periodDays * standardShiftHours * 60). */
    public static BigDecimal fraction(long regularMinutes, int periodDays, double standardShiftHours) {
        BigDecimal denominator = BigDecimal.valueOf(periodDays)
                .multiply(BigDecimal.valueOf(standardShiftHours))
                .multiply(SIXTY);
        if (denominator.signum() <= 0) {
            throw new IllegalArgumentException("periodDays and standardShiftHours must be positive.");
        }
        return BigDecimal.valueOf(regularMinutes).divide(denominator, MC);
    }

    /** round(paidDays * standardShiftHours * 60), half-up. */
    public static int paidMinutes(double paidDays, double standardShiftHours) {
        return BigDecimal.valueOf(paidDays)
                .multiply(BigDecimal.valueOf(standardShiftHours))
                .multiply(SIXTY)
                .setScale(0, RoundingMode.HALF_UP)
                .intValueExact();
    }

    public static Attendance attendance(LocalDate start, LocalDate end,
                                        Set<DayOfWeek> weeklyOff, Set<LocalDate> holidays,
                                        Map<LocalDate, Double> hoursByDate,
                                        double fullDayMinHours, double halfDayMinHours) {
        return attendance(start, end, weeklyOff, holidays, hoursByDate, Set.of(),
                fullDayMinHours, halfDayMinHours);
    }

    /**
     * paidAbsenceDays are days covered by a paid absence. A working day in that set counts as a full
     * present day unless the employee has punches (an entry in hoursByDate) that day: punches win.
     */
    public static Attendance attendance(LocalDate start, LocalDate end,
                                        Set<DayOfWeek> weeklyOff, Set<LocalDate> holidays,
                                        Map<LocalDate, Double> hoursByDate, Set<LocalDate> paidAbsenceDays,
                                        double fullDayMinHours, double halfDayMinHours) {
        if (end.isBefore(start)) {
            throw new IllegalArgumentException("Period end is before start.");
        }
        int periodDays = (int) ChronoUnit.DAYS.between(start, end) + 1;
        int workingDays = 0;
        double present = 0.0;
        for (LocalDate day = start; !day.isAfter(end); day = day.plusDays(1)) {
            if (weeklyOff.contains(day.getDayOfWeek()) || holidays.contains(day)) {
                continue;
            }
            workingDays++;
            double hours = hoursByDate.getOrDefault(day, 0.0);
            if (!hoursByDate.containsKey(day) && paidAbsenceDays.contains(day)) {
                present += 1.0;
            } else if (hours >= fullDayMinHours) {
                present += 1.0;
            } else if (hours >= halfDayMinHours) {
                present += 0.5;
            }
        }
        double lop = Math.max(0.0, workingDays - present);
        double paid = periodDays - lop;
        return new Attendance(periodDays, workingDays, present, lop, paid);
    }

    public static Result compute(Profile profile, Rates rates, BigDecimal fraction, long approvedOtMinutes) {
        BigDecimal basicMonthly = bd(profile.basic());
        long basicEarned = round(basicMonthly.multiply(fraction));
        long hraEarned = round(bd(profile.hra()).multiply(fraction));
        long specialEarned = round(bd(profile.special()).multiply(fraction));

        BigDecimal hourlyBasic = basicMonthly.divide(
                bd(rates.otDivisorDays()).multiply(bd(rates.standardShiftHours())), MC);
        BigDecimal otHours = BigDecimal.valueOf(approvedOtMinutes).divide(SIXTY, MC);
        long overtimePay = round(otHours.multiply(hourlyBasic).multiply(bd(rates.otMultiplier())));

        long gross = basicEarned + hraEarned + specialEarned + overtimePay;

        long pf = 0;
        long employerPf = 0;
        if (profile.pfApplicable()) {
            BigDecimal pfBase = BigDecimal.valueOf(basicEarned).min(bd(rates.pfWageCeiling()));
            pf = round(bd(rates.pfRate()).multiply(pfBase));
            employerPf = round(bd(rates.employerPfRate()).multiply(pfBase));
        }

        long esic = 0;
        long employerEsic = 0;
        if (profile.esicApplicable()) {
            boolean grossBasis = "GROSS".equalsIgnoreCase(rates.esicBasis());
            BigDecimal eligibilityValue = grossBasis
                    ? bd(profile.basic()).add(bd(profile.hra())).add(bd(profile.special()))
                    : bd(profile.basic());
            if (eligibilityValue.compareTo(bd(rates.esicWageCeiling())) <= 0) {
                BigDecimal earnedBasis = BigDecimal.valueOf(
                        grossBasis ? basicEarned + hraEarned + specialEarned : basicEarned);
                esic = round(bd(rates.esicRate()).multiply(earnedBasis));
                employerEsic = round(bd(rates.employerEsicRate()).multiply(earnedBasis));
            }
        }

        long professionalTax = BigDecimal.valueOf(gross).compareTo(bd(rates.ptThreshold())) > 0
                ? round(bd(rates.monthlyPtDeduction())) : 0L;

        long net = gross - pf - esic - professionalTax;
        return new Result(basicEarned, hraEarned, specialEarned, overtimePay, gross,
                pf, esic, professionalTax, net, employerPf, employerEsic);
    }

    private static BigDecimal bd(double value) {
        return BigDecimal.valueOf(value);
    }

    private static long round(BigDecimal value) {
        return value.setScale(0, RoundingMode.HALF_UP).longValueExact();
    }
}
