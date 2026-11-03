package com.omvsab.erp.repository;

import com.omvsab.erp.model.AuditDecision;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface AuditDecisionRepository extends JpaRepository<AuditDecision, Long> {
    Optional<AuditDecision> findFirstByTargetTypeAndTargetIdOrderByIdDesc(String targetType, String targetId);
    List<AuditDecision> findAllByOrderByIdDesc();
}