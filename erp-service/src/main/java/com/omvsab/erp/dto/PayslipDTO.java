package com.omvsab.erp.dto;

public class PayslipDTO {
    private String empCode;
    private String empName;
    private String periodCode;
    private Double totalRegularHours;
    private Double totalApprovedOvertime;
    private Double suppressedFraudOvertime;
    private Double pendingAuditOvertime;
    
    private Double grossSalary;
    private Double pfDeduction;
    private Double esicDeduction;
    private Double professionalTax;
    private Double netSalary;

    public PayslipDTO() {}

    public String getEmpCode() { return empCode; }
    public void setEmpCode(String empCode) { this.empCode = empCode; }
    public String getEmpName() { return empName; }
    public void setEmpName(String empName) { this.empName = empName; }
    public String getPeriodCode() { return periodCode; }
    public void setPeriodCode(String periodCode) { this.periodCode = periodCode; }
    public Double getTotalRegularHours() { return totalRegularHours; }
    public void setTotalRegularHours(Double totalRegularHours) { this.totalRegularHours = totalRegularHours; }
    public Double getTotalApprovedOvertime() { return totalApprovedOvertime; }
    public void setTotalApprovedOvertime(Double totalApprovedOvertime) { this.totalApprovedOvertime = totalApprovedOvertime; }
    public Double getSuppressedFraudOvertime() { return suppressedFraudOvertime; }
    public void setSuppressedFraudOvertime(Double suppressedFraudOvertime) { this.suppressedFraudOvertime = suppressedFraudOvertime; }
    public Double getPendingAuditOvertime() { return pendingAuditOvertime; }
    public void setPendingAuditOvertime(Double pendingAuditOvertime) { this.pendingAuditOvertime = pendingAuditOvertime; }
    public Double getGrossSalary() { return grossSalary; }
    public void setGrossSalary(Double grossSalary) { this.grossSalary = grossSalary; }
    public Double getPfDeduction() { return pfDeduction; }
    public void setPfDeduction(Double pfDeduction) { this.pfDeduction = pfDeduction; }
    public Double getEsicDeduction() { return esicDeduction; }
    public void setEsicDeduction(Double esicDeduction) { this.esicDeduction = esicDeduction; }
    public Double getProfessionalTax() { return professionalTax; }
    public void setProfessionalTax(Double professionalTax) { this.professionalTax = professionalTax; }
    public Double getNetSalary() { return netSalary; }
    public void setNetSalary(Double netSalary) { this.netSalary = netSalary; }
}