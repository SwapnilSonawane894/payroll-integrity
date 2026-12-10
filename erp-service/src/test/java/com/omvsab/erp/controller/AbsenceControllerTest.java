package com.omvsab.erp.controller;

import com.omvsab.erp.dto.AbsenceDTO;
import com.omvsab.erp.model.Absence;
import com.omvsab.erp.model.Employee;
import com.omvsab.erp.repository.AbsenceRepository;
import com.omvsab.erp.repository.EmployeeRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AbsenceControllerTest {

    private final AbsenceRepository absences = mock(AbsenceRepository.class);
    private final EmployeeRepository employees = mock(EmployeeRepository.class);
    private final AbsenceController controller = new AbsenceController(absences, employees);

    private static AbsenceDTO dto(String empCode, String type) {
        AbsenceDTO dto = new AbsenceDTO();
        dto.setEmpCode(empCode);
        dto.setStartDate(LocalDate.of(2026, 11, 2));
        dto.setEndDate(LocalDate.of(2026, 11, 6));
        dto.setType(type);
        dto.setNote("annual leave");
        return dto;
    }

    @Test
    void createSavesAnAbsenceForAnExistingEmployee() {
        when(employees.findByEmpCode("10")).thenReturn(Optional.of(new Employee()));
        when(absences.save(any(Absence.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Absence saved = controller.createAbsence(dto("10", "VACATION"));

        assertEquals("10", saved.getEmpCode());
        assertEquals(LocalDate.of(2026, 11, 2), saved.getStartDate());
        assertEquals(LocalDate.of(2026, 11, 6), saved.getEndDate());
        assertEquals("VACATION", saved.getType());
        assertEquals("annual leave", saved.getNote());
    }

    @Test
    void unknownEmployeeIsRejectedWithNotFoundAndNothingIsSaved() {
        when(employees.findByEmpCode("999")).thenReturn(Optional.empty());

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> controller.createAbsence(dto("999", "MEDICAL")));

        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
        verify(absences, never()).save(any(Absence.class));
    }

    @Test
    void listReturnsEveryAbsenceOrOnlyTheRequestedEmployees() {
        Absence a = new Absence();
        when(absences.findAllByOrderByStartDateAscIdAsc()).thenReturn(List.of(a, a));
        when(absences.findByEmpCodeOrderByStartDateAscIdAsc("10")).thenReturn(List.of(a));

        assertEquals(2, controller.getAbsences(null).size());
        assertEquals(2, controller.getAbsences("  ").size());
        assertEquals(1, controller.getAbsences("10").size());
    }
}
