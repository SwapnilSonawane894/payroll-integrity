package com.omvsab.erp.dto;

import java.util.List;

public class GhostReconciliationDTO {
    private List<String> shadowBiometricPins;
    private List<String> ghostEmployeeCodes;
    private List<PunchDTO> nonBiometricPunches;
    private Long totalTerminalPunchesEvaluated;
    private String riskLevel;

    public GhostReconciliationDTO() {}

    public List<String> getShadowBiometricPins() { return shadowBiometricPins; }
    public void setShadowBiometricPins(List<String> shadowBiometricPins) { this.shadowBiometricPins = shadowBiometricPins; }
    public List<String> getGhostEmployeeCodes() { return ghostEmployeeCodes; }
    public void setGhostEmployeeCodes(List<String> ghostEmployeeCodes) { this.ghostEmployeeCodes = ghostEmployeeCodes; }
    public List<PunchDTO> getNonBiometricPunches() { return nonBiometricPunches; }
    public void setNonBiometricPunches(List<PunchDTO> nonBiometricPunches) { this.nonBiometricPunches = nonBiometricPunches; }
    public Long getTotalTerminalPunchesEvaluated() { return totalTerminalPunchesEvaluated; }
    public void setTotalTerminalPunchesEvaluated(Long totalTerminalPunchesEvaluated) { this.totalTerminalPunchesEvaluated = totalTerminalPunchesEvaluated; }
    public String getRiskLevel() { return riskLevel; }
    public void setRiskLevel(String riskLevel) { this.riskLevel = riskLevel; }
}