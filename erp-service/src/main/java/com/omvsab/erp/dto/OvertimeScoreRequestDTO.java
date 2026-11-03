package com.omvsab.erp.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public class OvertimeScoreRequestDTO {
    @JsonProperty("sn")
    private String sn;

    @JsonProperty("emp_code")
    private String empCode;

    @JsonProperty("shift_date")
    private String shiftDate;

    @JsonProperty("total_hours")
    private Double totalHours;

    @JsonProperty("overtime_hours")
    private Double overtimeHours;

    @JsonProperty("device_trust_state")
    private String deviceTrustState;

    @JsonProperty("sensor_flags_count")
    private Integer sensorFlagsCount;

    public OvertimeScoreRequestDTO() {}

    public OvertimeScoreRequestDTO(String sn, String empCode, String shiftDate,
                                  Double totalHours, Double overtimeHours,
                                  String deviceTrustState, Integer sensorFlagsCount) {
        this.sn = sn;
        this.empCode = empCode;
        this.shiftDate = shiftDate;
        this.totalHours = totalHours;
        this.overtimeHours = overtimeHours;
        this.deviceTrustState = deviceTrustState;
        this.sensorFlagsCount = sensorFlagsCount;
    }

    public String getSn() { return sn; }
    public String getEmpCode() { return empCode; }
    public String getShiftDate() { return shiftDate; }
    public Double getTotalHours() { return totalHours; }
    public Double getOvertimeHours() { return overtimeHours; }
    public String getDeviceTrustState() { return deviceTrustState; }
    public Integer getSensorFlagsCount() { return sensorFlagsCount; }
}