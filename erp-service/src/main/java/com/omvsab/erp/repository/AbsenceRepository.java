package com.omvsab.erp.repository;

import com.omvsab.erp.model.Absence;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface AbsenceRepository extends JpaRepository<Absence, Long> {
    List<Absence> findAllByOrderByStartDateAscIdAsc();
    List<Absence> findByEmpCodeOrderByStartDateAscIdAsc(String empCode);

    /** Absences whose range overlaps [startInclusive, endInclusive]. */
    List<Absence> findByStartDateLessThanEqualAndEndDateGreaterThanEqual(LocalDate endInclusive,
                                                                         LocalDate startInclusive);
}
