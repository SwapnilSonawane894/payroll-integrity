package com.omvsab.erp.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class EmployeeDTO {
    @NotBlank(message = "Employee code is required") @Size(max=24) private String empCode;
    @NotBlank(message = "Full name is required") @Size(max=100) private String fullName;
    @NotBlank(message = "Department is required") @Size(max=50) private String department;

    @Pattern(regexp = "^(HOURLY|MONTHLY)$", message = "salaryMode must be HOURLY or MONTHLY")
    private String salaryMode;
    @DecimalMin(value = "0.0", message = "basicMonthly cannot be negative") private Double basicMonthly;
    @DecimalMin(value = "0.0", message = "hraMonthly cannot be negative") private Double hraMonthly;
    @DecimalMin(value = "0.0", message = "specialAllowanceMonthly cannot be negative") private Double specialAllowanceMonthly;
    private Boolean pfApplicable;
    private Boolean esicApplicable;

    public String getEmpCode() { return empCode; } public void setEmpCode(String empCode) { this.empCode = empCode; }
    public String getFullName() { return fullName; } public void setFullName(String fullName) { this.fullName = fullName; }
    public String getDepartment() { return department; } public void setDepartment(String department) { this.department = department; }

    public String getSalaryMode() { return salaryMode; } public void setSalaryMode(String salaryMode) { this.salaryMode = salaryMode; }
    public Double getBasicMonthly() { return basicMonthly; } public void setBasicMonthly(Double basicMonthly) { this.basicMonthly = basicMonthly; }
    public Double getHraMonthly() { return hraMonthly; } public void setHraMonthly(Double hraMonthly) { this.hraMonthly = hraMonthly; }
    public Double getSpecialAllowanceMonthly() { return specialAllowanceMonthly; } public void setSpecialAllowanceMonthly(Double specialAllowanceMonthly) { this.specialAllowanceMonthly = specialAllowanceMonthly; }
    public Boolean getPfApplicable() { return pfApplicable; } public void setPfApplicable(Boolean pfApplicable) { this.pfApplicable = pfApplicable; }
    public Boolean getEsicApplicable() { return esicApplicable; } public void setEsicApplicable(Boolean esicApplicable) { this.esicApplicable = esicApplicable; }

    /** MONTHLY needs basic > 0; hra and special may be omitted (treated as 0) but never negative. */
    @JsonIgnore
    @AssertTrue(message = "MONTHLY requires basicMonthly > 0 (hraMonthly and specialAllowanceMonthly must be >= 0)")
    public boolean isMonthlyProfileValid() {
        if (!"MONTHLY".equals(salaryMode)) {
            return true;
        }
        return basicMonthly != null && basicMonthly > 0
                && (hraMonthly == null || hraMonthly >= 0)
                && (specialAllowanceMonthly == null || specialAllowanceMonthly >= 0);
    }
}
