package com.omvsab.erp.repository;

import com.omvsab.erp.model.Flag;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FlagRepository extends JpaRepository<Flag, Integer> {
    List<Flag> findBySnOrderByTsDesc(String sn);
    List<Flag> findBySnAndTsBetween(String sn, Double startTs, Double endTs);
}