package com.omvsab.erp.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class PayrollPeriodDTO {
    @NotBlank(message = "Period code is required")
    @Size(max=32)
    private String periodCode;

    @NotBlank(message = "Start date is required")
    @Pattern(regexp = "^\\d{4}-\\d{2}-\\d{2}$", message = "Format must be YYYY-MM-DD") 
    private String startDate;

    @NotBlank(message = "End date is required")
    @Pattern(regexp = "^\\d{4}-\\d{2}-\\d{2}$", message = "Format must be YYYY-MM-DD") 
    private String endDate;

    public String getPeriodCode() { return periodCode; } public void setPeriodCode(String periodCode) { this.periodCode = periodCode; }
    public String getStartDate() { return startDate; } public void setStartDate(String startDate) { this.startDate = startDate; }
    public String getEndDate() { return endDate; } public void setEndDate(String endDate) { this.endDate = endDate; }
}