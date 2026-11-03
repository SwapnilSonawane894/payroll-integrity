package com.omvsab.erp.dto;

import java.time.LocalDate;

public class AuditQueueItemDTO {
    private String targetType;
    private String targetId;
    private String empCode;
    private String empName;
    private LocalDate shiftDate;
    private String anomalyKind;
    private String urgency;
    private String featureSummary;
    private String featureVectorJson;
    private Double uncertaintyScore;

    public AuditQueueItemDTO() {}

    public String getTargetType() { return targetType; }
    public void setTargetType(String targetType) { this.targetType = targetType; }
    public String getTargetId() { return targetId; }
    public void setTargetId(String targetId) { this.targetId = targetId; }
    public String getEmpCode() { return empCode; }
    public void setEmpCode(String empCode) { this.empCode = empCode; }
    public String getEmpName() { return empName; }
    public void setEmpName(String empName) { this.empName = empName; }
    public LocalDate getShiftDate() { return shiftDate; }
    public void setShiftDate(LocalDate shiftDate) { this.shiftDate = shiftDate; }
    public String getAnomalyKind() { return anomalyKind; }
    public void setAnomalyKind(String anomalyKind) { this.anomalyKind = anomalyKind; }
    public String getUrgency() { return urgency; }
    public void setUrgency(String urgency) { this.urgency = urgency; }
    public String getFeatureSummary() { return featureSummary; }
    public void setFeatureSummary(String featureSummary) { this.featureSummary = featureSummary; }
    public String getFeatureVectorJson() { return featureVectorJson; }
    public void setFeatureVectorJson(String featureVectorJson) { this.featureVectorJson = featureVectorJson; }
    public Double getUncertaintyScore() { return uncertaintyScore; }
    public void setUncertaintyScore(Double uncertaintyScore) { this.uncertaintyScore = uncertaintyScore; }
}