package com.omvsab.erp.config;

import com.omvsab.erp.model.enums.AbsenceType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.validation.annotation.Validated;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Configuration
@ConfigurationProperties(prefix = "payroll")
@Validated
public class PayrollProperties {

    // UTC offsets range from -12:00 to +14:00; 0 (UTC) is legitimate.
    @Min(-720) @Max(840)
    private int siteUtcOffsetMinutes;
    @Positive
    private double standardShiftHours;
    // Kept for configuration compatibility only: TimesheetService no longer uses it (shifts are
    // grouped by shiftWindowHours from their first punch).
    @Min(0) @Max(23)
    private int nightShiftCutoffHour;
    // A shift starts at its first punch and includes every later punch within this many hours of it.
    @Positive
    private double shiftWindowHours;

    @Valid private Ui ui = new Ui();
    @Valid private Audit audit = new Audit();
    @Valid private Finance finance = new Finance();
    @Valid private Tuning tuning = new Tuning();
    @Valid private Attendance attendance = new Attendance();
    @Valid private AbsencePolicy absence = new AbsencePolicy();

    public static class Ui {
        @Positive private int maxRecentPunches;
        @Positive private int maxRecentFlags;
        @PositiveOrZero private int punchMergeWindowSeconds;
        @PositiveOrZero private int missingPunchGraceHours;

        public int getMaxRecentPunches() { return maxRecentPunches; }
        public void setMaxRecentPunches(int maxRecentPunches) { this.maxRecentPunches = maxRecentPunches; }
        public int getMaxRecentFlags() { return maxRecentFlags; }
        public void setMaxRecentFlags(int maxRecentFlags) { this.maxRecentFlags = maxRecentFlags; }
        public int getPunchMergeWindowSeconds() { return punchMergeWindowSeconds; }
        public void setPunchMergeWindowSeconds(int punchMergeWindowSeconds) { this.punchMergeWindowSeconds = punchMergeWindowSeconds; }
        public int getMissingPunchGraceHours() { return missingPunchGraceHours; }
        public void setMissingPunchGraceHours(int missingPunchGraceHours) { this.missingPunchGraceHours = missingPunchGraceHours; }
    }

    public static class Audit {
        @Valid private Messages messages = new Messages();
        @Positive private double redTrustWeight;
        @Positive private double amberTrustWeight;
        @PositiveOrZero private double greenTrustWeight;
        @Positive private double coldStartOvertimeCapHours;
        @Positive private double coldStartOvertimeWeightPerHour;
        @Positive private double urgencyThreshold;
        @Positive private double mlUncertaintyMidpointMultiplier;
        @PositiveOrZero private double timesheetUncertainty;
        public Messages getMessages() { return messages; }
        public void setMessages(Messages messages) { this.messages = messages; }
        public double getRedTrustWeight() { return redTrustWeight; }
        public void setRedTrustWeight(double redTrustWeight) { this.redTrustWeight = redTrustWeight; }
        public double getAmberTrustWeight() { return amberTrustWeight; }
        public void setAmberTrustWeight(double amberTrustWeight) { this.amberTrustWeight = amberTrustWeight; }
        public double getGreenTrustWeight() { return greenTrustWeight; }
        public void setGreenTrustWeight(double greenTrustWeight) { this.greenTrustWeight = greenTrustWeight; }
        public double getColdStartOvertimeCapHours() { return coldStartOvertimeCapHours; }
        public void setColdStartOvertimeCapHours(double value) { this.coldStartOvertimeCapHours = value; }
        public double getColdStartOvertimeWeightPerHour() { return coldStartOvertimeWeightPerHour; }
        public void setColdStartOvertimeWeightPerHour(double value) { this.coldStartOvertimeWeightPerHour = value; }
        public double getUrgencyThreshold() { return urgencyThreshold; }
        public void setUrgencyThreshold(double urgencyThreshold) { this.urgencyThreshold = urgencyThreshold; }
        public double getMlUncertaintyMidpointMultiplier() { return mlUncertaintyMidpointMultiplier; }
        public void setMlUncertaintyMidpointMultiplier(double value) { this.mlUncertaintyMidpointMultiplier = value; }
        public double getTimesheetUncertainty() { return timesheetUncertainty; }
        public void setTimesheetUncertainty(double timesheetUncertainty) { this.timesheetUncertainty = timesheetUncertainty; }
        public static class Messages {
            // The Pattern rejects an unresolved ${VAR} placeholder that the binder leaves as literal text.
            @NotBlank @Pattern(regexp = "^(?!\\$\\{).*$", message = "unresolved placeholder") private String red;
            @NotBlank @Pattern(regexp = "^(?!\\$\\{).*$", message = "unresolved placeholder") private String amber;
            @NotBlank @Pattern(regexp = "^(?!\\$\\{).*$", message = "unresolved placeholder") private String green;
            public String getRed() { return red; }
            public void setRed(String red) { this.red = red; }
            public String getAmber() { return amber; }
            public void setAmber(String amber) { this.amber = amber; }
            public String getGreen() { return green; }
            public void setGreen(String green) { this.green = green; }
        }
    }

    public static class Finance {
        @Positive private double hourlyRateInr;
        @Positive private double otMultiplier;
        @PositiveOrZero private double ptThreshold;
        @PositiveOrZero private double ptDeduction;
        @PositiveOrZero @DecimalMax("1.0") private double pfRate;
        @Positive private double esicWageCeiling;
        @PositiveOrZero @DecimalMax("1.0") private double esicRate;

        // MONTHLY salary settings
        @Positive private double pfWageCeiling;
        @PositiveOrZero @DecimalMax("1.0") private double employerPfRate;
        @PositiveOrZero @DecimalMax("1.0") private double employerEsicRate;
        @NotBlank @Pattern(regexp = "^(BASIC|GROSS)$", message = "must be BASIC or GROSS") private String esicBasis;
        @PositiveOrZero private double monthlyPtDeduction;
        @Positive private double monthlyOtDivisorDays;

        public double getHourlyRateInr() { return hourlyRateInr; }
        public void setHourlyRateInr(double hourlyRateInr) { this.hourlyRateInr = hourlyRateInr; }
        public double getOtMultiplier() { return otMultiplier; }
        public void setOtMultiplier(double otMultiplier) { this.otMultiplier = otMultiplier; }
        public double getPtThreshold() { return ptThreshold; }
        public void setPtThreshold(double ptThreshold) { this.ptThreshold = ptThreshold; }
        public double getPtDeduction() { return ptDeduction; }
        public void setPtDeduction(double ptDeduction) { this.ptDeduction = ptDeduction; }
        public double getPfRate() { return pfRate; }
        public void setPfRate(double pfRate) { this.pfRate = pfRate; }
        public double getEsicWageCeiling() { return esicWageCeiling; }
        public void setEsicWageCeiling(double esicWageCeiling) { this.esicWageCeiling = esicWageCeiling; }
        public double getEsicRate() { return esicRate; }
        public void setEsicRate(double esicRate) { this.esicRate = esicRate; }
        public double getPfWageCeiling() { return pfWageCeiling; }
        public void setPfWageCeiling(double pfWageCeiling) { this.pfWageCeiling = pfWageCeiling; }
        public double getEmployerPfRate() { return employerPfRate; }
        public void setEmployerPfRate(double employerPfRate) { this.employerPfRate = employerPfRate; }
        public double getEmployerEsicRate() { return employerEsicRate; }
        public void setEmployerEsicRate(double employerEsicRate) { this.employerEsicRate = employerEsicRate; }
        public String getEsicBasis() { return esicBasis; }
        public void setEsicBasis(String esicBasis) { this.esicBasis = esicBasis; }
        public double getMonthlyPtDeduction() { return monthlyPtDeduction; }
        public void setMonthlyPtDeduction(double monthlyPtDeduction) { this.monthlyPtDeduction = monthlyPtDeduction; }
        public double getMonthlyOtDivisorDays() { return monthlyOtDivisorDays; }
        public void setMonthlyOtDivisorDays(double monthlyOtDivisorDays) { this.monthlyOtDivisorDays = monthlyOtDivisorDays; }
    }

    public static class Attendance {
        @NotNull private List<DayOfWeek> weeklyOffDays = new ArrayList<>();
        @NotNull private List<String> holidays = new ArrayList<>();
        @Positive private double fullDayMinHours;
        @Positive private double halfDayMinHours;

        public List<DayOfWeek> getWeeklyOffDays() { return weeklyOffDays; }
        public void setWeeklyOffDays(List<DayOfWeek> weeklyOffDays) { this.weeklyOffDays = weeklyOffDays; }
        public List<String> getHolidays() { return holidays; }
        public void setHolidays(List<String> holidays) { this.holidays = holidays; }
        public double getFullDayMinHours() { return fullDayMinHours; }
        public void setFullDayMinHours(double fullDayMinHours) { this.fullDayMinHours = fullDayMinHours; }
        public double getHalfDayMinHours() { return halfDayMinHours; }
        public void setHalfDayMinHours(double halfDayMinHours) { this.halfDayMinHours = halfDayMinHours; }

        /** Holidays parsed as ISO dates; blank entries are skipped. */
        public Set<LocalDate> holidayDates() {
            Set<LocalDate> dates = new LinkedHashSet<>();
            if (holidays != null) {
                for (String raw : holidays) {
                    if (raw != null && !raw.isBlank()) {
                        dates.add(LocalDate.parse(raw.trim()));
                    }
                }
            }
            return dates;
        }

        @AssertTrue(message = "holidays must be ISO dates (YYYY-MM-DD)")
        public boolean isHolidaysIso() {
            try {
                holidayDates();
                return true;
            } catch (DateTimeParseException e) {
                return false;
            }
        }

        @AssertTrue(message = "halfDayMinHours must be below fullDayMinHours")
        public boolean isHalfDayBelowFullDay() {
            return halfDayMinHours < fullDayMinHours;
        }
    }

    public static class AbsencePolicy {
        // Absence types whose working days count as present for MONTHLY paid days.
        // Placeholder policy pending the company policy and the accountant.
        @NotEmpty private List<AbsenceType> paidTypes = new ArrayList<>();

        public List<AbsenceType> getPaidTypes() { return paidTypes; }
        public void setPaidTypes(List<AbsenceType> paidTypes) { this.paidTypes = paidTypes; }
    }

    public static class Tuning {
        @Positive private int trustWindowBufferSeconds;
        @Positive private int defaultOpenShiftWindowHours;
        @PositiveOrZero private int shutdownSlackSeconds;
        @Positive @DecimalMax("1.0") private double imputationPercentile;
        @Positive private int imputationMinHistoryDays;
        @PositiveOrZero private double repeatMissPenaltyHours;
        @Positive private int minPunchesForDominance;
        @Positive @DecimalMax("1.0") private double dominanceRatioThreshold;
        @Positive private int liveHeartbeatTimeoutSeconds;
        @Positive private int maxCommandRangeDays;

        public int getTrustWindowBufferSeconds() { return trustWindowBufferSeconds; }
        public void setTrustWindowBufferSeconds(int value) { this.trustWindowBufferSeconds = value; }
        public int getDefaultOpenShiftWindowHours() { return defaultOpenShiftWindowHours; }
        public void setDefaultOpenShiftWindowHours(int value) { this.defaultOpenShiftWindowHours = value; }
        public int getShutdownSlackSeconds() { return shutdownSlackSeconds; }
        public void setShutdownSlackSeconds(int value) { this.shutdownSlackSeconds = value; }
        public double getImputationPercentile() { return imputationPercentile; }
        public void setImputationPercentile(double value) { this.imputationPercentile = value; }
        public int getImputationMinHistoryDays() { return imputationMinHistoryDays; }
        public void setImputationMinHistoryDays(int value) { this.imputationMinHistoryDays = value; }
        public double getRepeatMissPenaltyHours() { return repeatMissPenaltyHours; }
        public void setRepeatMissPenaltyHours(double value) { this.repeatMissPenaltyHours = value; }
        public int getMinPunchesForDominance() { return minPunchesForDominance; }
        public void setMinPunchesForDominance(int value) { this.minPunchesForDominance = value; }
        public double getDominanceRatioThreshold() { return dominanceRatioThreshold; }
        public void setDominanceRatioThreshold(double value) { this.dominanceRatioThreshold = value; }
        public int getLiveHeartbeatTimeoutSeconds() { return liveHeartbeatTimeoutSeconds; }
        public void setLiveHeartbeatTimeoutSeconds(int value) { this.liveHeartbeatTimeoutSeconds = value; }
        public int getMaxCommandRangeDays() { return maxCommandRangeDays; }
        public void setMaxCommandRangeDays(int value) { this.maxCommandRangeDays = value; }
    }

    public int getSiteUtcOffsetMinutes() { return siteUtcOffsetMinutes; }
    public void setSiteUtcOffsetMinutes(int siteUtcOffsetMinutes) { this.siteUtcOffsetMinutes = siteUtcOffsetMinutes; }
    public double getStandardShiftHours() { return standardShiftHours; }
    public void setStandardShiftHours(double standardShiftHours) { this.standardShiftHours = standardShiftHours; }
    public int getNightShiftCutoffHour() { return nightShiftCutoffHour; }
    public void setNightShiftCutoffHour(int nightShiftCutoffHour) { this.nightShiftCutoffHour = nightShiftCutoffHour; }
    public double getShiftWindowHours() { return shiftWindowHours; }
    public void setShiftWindowHours(double shiftWindowHours) { this.shiftWindowHours = shiftWindowHours; }
    public Ui getUi() { return ui; }
    public void setUi(Ui ui) { this.ui = ui; }
    public Audit getAudit() { return audit; }
    public void setAudit(Audit audit) { this.audit = audit; }
    public Finance getFinance() { return finance; }
    public void setFinance(Finance finance) { this.finance = finance; }
    public Tuning getTuning() { return tuning; }
    public void setTuning(Tuning tuning) { this.tuning = tuning; }
    public Attendance getAttendance() { return attendance; }
    public void setAttendance(Attendance attendance) { this.attendance = attendance; }
    public AbsencePolicy getAbsence() { return absence; }
    public void setAbsence(AbsencePolicy absence) { this.absence = absence; }
}
