package com.omvsab.erp.repository;

import com.omvsab.erp.model.AttEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AttEventRepository extends JpaRepository<AttEvent, Integer> {
    List<AttEvent> findBySnOrderByDevTimeDesc(String sn);
}