package com.omvsab.erp.dto;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AbsenceDtoValidationTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    private static AbsenceDTO valid() {
        AbsenceDTO dto = new AbsenceDTO();
        dto.setEmpCode("10");
        dto.setStartDate(LocalDate.of(2026, 11, 2));
        dto.setEndDate(LocalDate.of(2026, 11, 6));
        dto.setType("VACATION");
        return dto;
    }

    @ParameterizedTest
    @ValueSource(strings = {"VACATION", "MEDICAL", "PERSONAL", "OPERATIONAL_CLOSURE"})
    void everySupportedTypeIsAccepted(String type) {
        AbsenceDTO dto = valid();
        dto.setType(type);
        assertTrue(validator.validate(dto).isEmpty());
    }

    @Test
    void aSingleDayRangeIsAccepted() {
        AbsenceDTO dto = valid();
        dto.setEndDate(dto.getStartDate());
        assertTrue(validator.validate(dto).isEmpty());
    }

    @Test
    void endBeforeStartIsRejected() {
        AbsenceDTO dto = valid();
        dto.setEndDate(dto.getStartDate().minusDays(1));
        assertEquals(1, validator.validate(dto).size());
    }

    @Test
    void unknownTypeAndMissingFieldsAreRejected() {
        AbsenceDTO unknown = valid();
        unknown.setType("HOLIDAY");
        assertEquals(1, validator.validate(unknown).size());

        assertTrue(validator.validate(new AbsenceDTO()).size() >= 4);   // code, both dates, type
    }

    @Test
    void aTooLongNoteIsRejected() {
        AbsenceDTO dto = valid();
        dto.setNote("x".repeat(256));
        assertEquals(1, validator.validate(dto).size());
    }
}
