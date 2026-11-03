package com.omvsab.erp.dto;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public class SystemIntegrityReportDTO {
    private LocalDateTime generatedAt;
    private Long latencyMs;
    private Map<String, Object> hardwareFleet;
    private Map<String, Object> aiTrustSummary;
    private Map<String, Object> payrollRiskSummary;
    private Map<String, Object> activeLearningModel;
    private List<String> activeQuarantineAlerts;

    public SystemIntegrityReportDTO() {}

    public LocalDateTime getGeneratedAt() { return generatedAt; }
    public void setGeneratedAt(LocalDateTime generatedAt) { this.generatedAt = generatedAt; }
    public Long getLatencyMs() { return latencyMs; }
    public void setLatencyMs(Long latencyMs) { this.latencyMs = latencyMs; }
    public Map<String, Object> getHardwareFleet() { return hardwareFleet; }
    public void setHardwareFleet(Map<String, Object> hardwareFleet) { this.hardwareFleet = hardwareFleet; }
    public Map<String, Object> getAiTrustSummary() { return aiTrustSummary; }
    public void setAiTrustSummary(Map<String, Object> aiTrustSummary) { this.aiTrustSummary = aiTrustSummary; }
    public Map<String, Object> getPayrollRiskSummary() { return payrollRiskSummary; }
    public void setPayrollRiskSummary(Map<String, Object> payrollRiskSummary) { this.payrollRiskSummary = payrollRiskSummary; }
    public Map<String, Object> getActiveLearningModel() { return activeLearningModel; }
    public void setActiveLearningModel(Map<String, Object> activeLearningModel) { this.activeLearningModel = activeLearningModel; }
    public List<String> getActiveQuarantineAlerts() { return activeQuarantineAlerts; }
    public void setActiveQuarantineAlerts(List<String> activeQuarantineAlerts) { this.activeQuarantineAlerts = activeQuarantineAlerts; }
}