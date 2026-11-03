package com.omvsab.erp.dto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class EmployeeDTO {
    @NotBlank(message = "Employee code is required") @Size(max=24) private String empCode;
    @NotBlank(message = "Full name is required") @Size(max=100) private String fullName;
    @NotBlank(message = "Department is required") @Size(max=50) private String department;
    
    public String getEmpCode() { return empCode; } public void setEmpCode(String empCode) { this.empCode = empCode; }
    public String getFullName() { return fullName; } public void setFullName(String fullName) { this.fullName = fullName; }
    public String getDepartment() { return department; } public void setDepartment(String department) { this.department = department; }
}