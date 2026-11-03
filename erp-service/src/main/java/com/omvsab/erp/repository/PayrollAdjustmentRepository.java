package com.omvsab.erp.repository;

import com.omvsab.erp.model.PayrollAdjustment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PayrollAdjustmentRepository extends JpaRepository<PayrollAdjustment, Long> {
    List<PayrollAdjustment> findByPayrollPeriodIdAndEmpCodeOrderByAdjustmentVersionDesc(Long periodId, String empCode);
    List<PayrollAdjustment> findByPayrollPeriodId(Long periodId);
    List<PayrollAdjustment> findAllByOrderByCreatedAtDesc();
}