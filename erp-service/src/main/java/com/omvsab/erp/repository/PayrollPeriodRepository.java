package com.omvsab.erp.repository;

import com.omvsab.erp.model.PayrollPeriod;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface PayrollPeriodRepository extends JpaRepository<PayrollPeriod, Long> {
    Optional<PayrollPeriod> findByPeriodCode(String periodCode);
}