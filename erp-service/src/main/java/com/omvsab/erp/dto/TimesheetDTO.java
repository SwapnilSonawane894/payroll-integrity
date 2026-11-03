package com.omvsab.erp.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

public class TimesheetDTO {
    private String empCode;
    private String empName;
    private LocalDate shiftDate;
    private LocalDateTime firstIn;
    private LocalDateTime lastOut;
    private Double totalHours;
    private Boolean missingOutPunch;
    private Double imputedHours;
    private String attribution;
    private String approvalStatus;
    private String deviceSn;

    public TimesheetDTO() {}

    public String getEmpCode() { return empCode; }
    public void setEmpCode(String empCode) { this.empCode = empCode; }
    public String getEmpName() { return empName; }
    public void setEmpName(String empName) { this.empName = empName; }
    public LocalDate getShiftDate() { return shiftDate; }
    public void setShiftDate(LocalDate shiftDate) { this.shiftDate = shiftDate; }
    public LocalDateTime getFirstIn() { return firstIn; }
    public void setFirstIn(LocalDateTime firstIn) { this.firstIn = firstIn; }
    public LocalDateTime getLastOut() { return lastOut; }
    public void setLastOut(LocalDateTime lastOut) { this.lastOut = lastOut; }
    public Double getTotalHours() { return totalHours; }
    public void setTotalHours(Double totalHours) { this.totalHours = totalHours; }
    public Boolean getMissingOutPunch() { return missingOutPunch; }
    public void setMissingOutPunch(Boolean missingOutPunch) { this.missingOutPunch = missingOutPunch; }
    public Double getImputedHours() { return imputedHours; }
    public void setImputedHours(Double imputedHours) { this.imputedHours = imputedHours; }
    public String getAttribution() { return attribution; }
    public void setAttribution(String attribution) { this.attribution = attribution; }
    public String getApprovalStatus() { return approvalStatus; }
    public void setApprovalStatus(String approvalStatus) { this.approvalStatus = approvalStatus; }
    public String getDeviceSn() { return deviceSn; }
    public void setDeviceSn(String deviceSn) { this.deviceSn = deviceSn; }
}