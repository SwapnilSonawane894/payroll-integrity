package com.omvsab.erp.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "payroll_adjustment", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"payroll_period_id", "emp_code", "adjustment_version"})
})
public class PayrollAdjustment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "payroll_period_id", nullable = false)
    private Long payrollPeriodId;

    @Column(name = "emp_code", length = 24, nullable = false)
    private String empCode;

    @Column(name = "adjustment_version", nullable = false)
    private Integer adjustmentVersion;

    @Column(name = "regular_delta_minutes", nullable = false)
    private Integer regularDeltaMinutes;

    @Column(name = "ot_delta_minutes", nullable = false)
    private Integer otDeltaMinutes;

    @Column(name = "reason", length = 255, nullable = false)
    private String reason;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    public PayrollAdjustment() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getPayrollPeriodId() { return payrollPeriodId; }
    public void setPayrollPeriodId(Long payrollPeriodId) { this.payrollPeriodId = payrollPeriodId; }
    public String getEmpCode() { return empCode; }
    public void setEmpCode(String empCode) { this.empCode = empCode; }
    public Integer getAdjustmentVersion() { return adjustmentVersion; }
    public void setAdjustmentVersion(Integer adjustmentVersion) { this.adjustmentVersion = adjustmentVersion; }
    public Integer getRegularDeltaMinutes() { return regularDeltaMinutes; }
    public void setRegularDeltaMinutes(Integer regularDeltaMinutes) { this.regularDeltaMinutes = regularDeltaMinutes; }
    public Integer getOtDeltaMinutes() { return otDeltaMinutes; }
    public void setOtDeltaMinutes(Integer otDeltaMinutes) { this.otDeltaMinutes = otDeltaMinutes; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}