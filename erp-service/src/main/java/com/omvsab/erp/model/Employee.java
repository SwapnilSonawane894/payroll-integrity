package com.omvsab.erp.model;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;

@Entity
@Table(name = "employee")
public class Employee {

    public static final String HOURLY = "HOURLY";
    public static final String MONTHLY = "MONTHLY";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // The empCode maps directly to the biometric 'pin' in AttEvent
    @Column(name = "emp_code", length = 24, unique = true, nullable = false)
    private String empCode;

    @Column(name = "full_name", length = 100, nullable = false)
    private String fullName;

    @Column(name = "department", length = 50)
    private String department;

    // Nullable columns so existing rows load; null is read as HOURLY / true.
    @Column(name = "salary_mode", length = 16)
    private String salaryMode;

    @Column(name = "basic_monthly")
    private Double basicMonthly;

    @Column(name = "hra_monthly")
    private Double hraMonthly;

    @Column(name = "special_allowance_monthly")
    private Double specialAllowanceMonthly;

    @Column(name = "pf_applicable")
    private Boolean pfApplicable;

    @Column(name = "esic_applicable")
    private Boolean esicApplicable;

    public Employee() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getEmpCode() { return empCode; }
    public void setEmpCode(String empCode) { this.empCode = empCode; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }

    public String getSalaryMode() { return salaryMode == null ? HOURLY : salaryMode; }
    public void setSalaryMode(String salaryMode) { this.salaryMode = salaryMode; }
    public Double getBasicMonthly() { return basicMonthly; }
    public void setBasicMonthly(Double basicMonthly) { this.basicMonthly = basicMonthly; }
    public Double getHraMonthly() { return hraMonthly; }
    public void setHraMonthly(Double hraMonthly) { this.hraMonthly = hraMonthly; }
    public Double getSpecialAllowanceMonthly() { return specialAllowanceMonthly; }
    public void setSpecialAllowanceMonthly(Double specialAllowanceMonthly) { this.specialAllowanceMonthly = specialAllowanceMonthly; }
    public Boolean getPfApplicable() { return pfApplicable == null ? Boolean.TRUE : pfApplicable; }
    public void setPfApplicable(Boolean pfApplicable) { this.pfApplicable = pfApplicable; }
    public Boolean getEsicApplicable() { return esicApplicable == null ? Boolean.TRUE : esicApplicable; }
    public void setEsicApplicable(Boolean esicApplicable) { this.esicApplicable = esicApplicable; }
}
