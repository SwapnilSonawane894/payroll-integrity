package com.omvsab.erp.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public class TimesheetResolutionRequestDTO {

    @NotBlank(message = "Employee code is mandatory")
    private String empCode;

    @NotBlank(message = "Shift date is mandatory")
    @Pattern(regexp = "^\\d{4}-\\d{2}-\\d{2}$", message = "Format must be YYYY-MM-DD")
    private String shiftDate;

    @NotBlank(message = "Decision is mandatory")
    @Pattern(regexp = "^(APPROVED|REJECTED)$", message = "Decision must be exactly APPROVED or REJECTED")
    private String decision;

    @NotNull(message = "Approved hours must be provided (0 for REJECTED)")
    @Min(value = 0, message = "Hours cannot be negative")
    @Max(value = 24, message = "Hours cannot exceed 24")
    private Double approvedHours;

    private String resolutionNote;

    public TimesheetResolutionRequestDTO() {}

    public String getEmpCode() { return empCode; }
    public void setEmpCode(String empCode) { this.empCode = empCode; }
    public String getShiftDate() { return shiftDate; }
    public void setShiftDate(String shiftDate) { this.shiftDate = shiftDate; }
    public String getDecision() { return decision; }
    public void setDecision(String decision) { this.decision = decision; }
    public Double getApprovedHours() { return approvedHours; }
    public void setApprovedHours(Double approvedHours) { this.approvedHours = approvedHours; }
    public String getResolutionNote() { return resolutionNote; }
    public void setResolutionNote(String resolutionNote) { this.resolutionNote = resolutionNote; }
}