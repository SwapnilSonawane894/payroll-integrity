package com.omvsab.erp.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public class AbsenceDTO {
    @NotBlank(message = "Employee code is required") @Size(max = 24) private String empCode;
    @NotNull(message = "startDate is required (YYYY-MM-DD)") private LocalDate startDate;
    @NotNull(message = "endDate is required (YYYY-MM-DD)") private LocalDate endDate;
    @NotBlank(message = "type is required")
    @Pattern(regexp = "^(VACATION|MEDICAL|PERSONAL|OPERATIONAL_CLOSURE)$",
            message = "type must be VACATION, MEDICAL, PERSONAL or OPERATIONAL_CLOSURE")
    private String type;
    @Size(max = 255, message = "note can be at most 255 characters") private String note;

    public String getEmpCode() { return empCode; } public void setEmpCode(String empCode) { this.empCode = empCode; }
    public LocalDate getStartDate() { return startDate; } public void setStartDate(LocalDate startDate) { this.startDate = startDate; }
    public LocalDate getEndDate() { return endDate; } public void setEndDate(LocalDate endDate) { this.endDate = endDate; }
    public String getType() { return type; } public void setType(String type) { this.type = type; }
    public String getNote() { return note; } public void setNote(String note) { this.note = note; }

    @JsonIgnore
    @AssertTrue(message = "endDate must not be before startDate")
    public boolean isDateRangeValid() {
        return startDate == null || endDate == null || !endDate.isBefore(startDate);
    }
}
