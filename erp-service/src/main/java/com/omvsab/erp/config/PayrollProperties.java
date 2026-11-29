package com.omvsab.erp.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.validation.annotation.Validated;

@Configuration
@ConfigurationProperties(prefix = "payroll")
@Validated
public class PayrollProperties {

    // UTC offsets range from -12:00 to +14:00; 0 (UTC) is legitimate.
    @Min(-720) @Max(840)
    private int siteUtcOffsetMinutes;
    @Positive
    private double standardShiftHours;
    @Min(0) @Max(23)
    private int nightShiftCutoffHour;

    @Valid private Ui ui = new Ui();
    @Valid private Audit audit = new Audit();
    @Valid private Finance finance = new Finance();
    @Valid private Tuning tuning = new Tuning();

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
            @NotBlank private String red;
            @NotBlank private String amber;
            @NotBlank private String green;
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
    public Ui getUi() { return ui; }
    public void setUi(Ui ui) { this.ui = ui; }
    public Audit getAudit() { return audit; }
    public void setAudit(Audit audit) { this.audit = audit; }
    public Finance getFinance() { return finance; }
    public void setFinance(Finance finance) { this.finance = finance; }
    public Tuning getTuning() { return tuning; }
    public void setTuning(Tuning tuning) { this.tuning = tuning; }
}
