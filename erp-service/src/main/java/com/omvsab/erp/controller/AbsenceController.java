package com.omvsab.erp.controller;

import com.omvsab.erp.dto.AbsenceDTO;
import com.omvsab.erp.model.Absence;
import com.omvsab.erp.model.enums.AbsenceType;
import com.omvsab.erp.repository.AbsenceRepository;
import com.omvsab.erp.repository.EmployeeRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/absences")
public class AbsenceController {
    private final AbsenceRepository absenceRepository;
    private final EmployeeRepository employeeRepository;

    public AbsenceController(AbsenceRepository absenceRepository, EmployeeRepository employeeRepository) {
        this.absenceRepository = absenceRepository;
        this.employeeRepository = employeeRepository;
    }

    @GetMapping
    public List<Absence> getAbsences(@RequestParam(required = false) String empCode) {
        if (empCode == null || empCode.isBlank()) {
            return absenceRepository.findAllByOrderByStartDateAscIdAsc();
        }
        return absenceRepository.findByEmpCodeOrderByStartDateAscIdAsc(empCode);
    }

    @PostMapping
    public Absence createAbsence(@Valid @RequestBody AbsenceDTO dto) {
        if (employeeRepository.findByEmpCode(dto.getEmpCode()).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found.");
        }
        Absence absence = new Absence();
        absence.setEmpCode(dto.getEmpCode());
        absence.setStartDate(dto.getStartDate());
        absence.setEndDate(dto.getEndDate());
        absence.setType(AbsenceType.valueOf(dto.getType()).name());
        absence.setNote(dto.getNote());
        return absenceRepository.save(absence);
    }
}
