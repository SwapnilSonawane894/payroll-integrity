package com.omvsab.erp.dto;

import java.time.LocalDateTime;

public class PunchDTO {
    private String empCode;
    private String empName;
    private LocalDateTime devTime;
    private Integer status;
    private String channel;

    public PunchDTO() {}

    public String getEmpCode() { return empCode; }
    public void setEmpCode(String empCode) { this.empCode = empCode; }
    public String getEmpName() { return empName; }
    public void setEmpName(String empName) { this.empName = empName; }
    public LocalDateTime getDevTime() { return devTime; }
    public void setDevTime(LocalDateTime devTime) { this.devTime = devTime; }
    public Integer getStatus() { return status; }
    public void setStatus(Integer status) { this.status = status; }
    public String getChannel() { return channel; }
    public void setChannel(String channel) { this.channel = channel; }
}