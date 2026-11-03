package com.omvsab.erp.dto;

import java.time.LocalDate;
import java.util.Map;

public class OvertimeRecordDTO {
    private String empCode;
    private String empName;
    private LocalDate shiftDate;
    private Double totalHoursWorked;
    private Double regularHours;
    private Double overtimeHours;
    private String deviceTrustState;
    private Integer sensorFlagsCount;
    private String overtimeStatus;
    private String auditReason;

    private Double mlAnomalyScore;
    private Boolean isMlAnomalous;
    private String mlBaselineModel;
    private Map<String, Object> mlExplainability;

    public OvertimeRecordDTO() {}

    public String getEmpCode() { return empCode; }
    public void setEmpCode(String empCode) { this.empCode = empCode; }
    public String getEmpName() { return empName; }
    public void setEmpName(String empName) { this.empName = empName; }
    public LocalDate getShiftDate() { return shiftDate; }
    public void setShiftDate(LocalDate shiftDate) { this.shiftDate = shiftDate; }
    public Double getTotalHoursWorked() { return totalHoursWorked; }
    public void setTotalHoursWorked(Double totalHoursWorked) { this.totalHoursWorked = totalHoursWorked; }
    public Double getRegularHours() { return regularHours; }
    public void setRegularHours(Double regularHours) { this.regularHours = regularHours; }
    public Double getOvertimeHours() { return overtimeHours; }
    public void setOvertimeHours(Double overtimeHours) { this.overtimeHours = overtimeHours; }
    public String getDeviceTrustState() { return deviceTrustState; }
    public void setDeviceTrustState(String deviceTrustState) { this.deviceTrustState = deviceTrustState; }
    public Integer getSensorFlagsCount() { return sensorFlagsCount; }
    public void setSensorFlagsCount(Integer sensorFlagsCount) { this.sensorFlagsCount = sensorFlagsCount; }
    public String getOvertimeStatus() { return overtimeStatus; }
    public void setOvertimeStatus(String overtimeStatus) { this.overtimeStatus = overtimeStatus; }
    public String getAuditReason() { return auditReason; }
    public void setAuditReason(String auditReason) { this.auditReason = auditReason; }
    public Double getMlAnomalyScore() { return mlAnomalyScore; }
    public void setMlAnomalyScore(Double mlAnomalyScore) { this.mlAnomalyScore = mlAnomalyScore; }
    public Boolean getIsMlAnomalous() { return isMlAnomalous; }
    public void setIsMlAnomalous(Boolean isMlAnomalous) { this.isMlAnomalous = isMlAnomalous; }
    public String getMlBaselineModel() { return mlBaselineModel; }
    public void setMlBaselineModel(String mlBaselineModel) { this.mlBaselineModel = mlBaselineModel; }
    public Map<String, Object> getMlExplainability() { return mlExplainability; }
    public void setMlExplainability(Map<String, Object> mlExplainability) { this.mlExplainability = mlExplainability; }
}