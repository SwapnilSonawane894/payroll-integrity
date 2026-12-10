package com.omvsab.erp.dto;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class EmployeeDtoValidationTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    private static EmployeeDTO base() {
        EmployeeDTO dto = new EmployeeDTO();
        dto.setEmpCode("10");
        dto.setFullName("Alice");
        dto.setDepartment("IT");
        return dto;
    }

    @Test
    void hourlyDefaultNeedsNoSalaryProfile() {
        assertTrue(validator.validate(base()).isEmpty());
        EmployeeDTO hourly = base();
        hourly.setSalaryMode("HOURLY");
        assertTrue(validator.validate(hourly).isEmpty());
    }

    @Test
    void monthlyRequiresPositiveBasic() {
        EmployeeDTO dto = base();
        dto.setSalaryMode("MONTHLY");
        assertEquals(1, validator.validate(dto).size());          // basic missing
        dto.setBasicMonthly(0.0);
        assertEquals(1, validator.validate(dto).size());          // basic must be > 0
        dto.setBasicMonthly(18000.0);
        dto.setHraMonthly(7800.0);
        dto.setSpecialAllowanceMonthly(9635.0);
        assertTrue(validator.validate(dto).isEmpty());
    }

    @Test
    void monthlyRejectsNegativeAllowances() {
        EmployeeDTO dto = base();
        dto.setSalaryMode("MONTHLY");
        dto.setBasicMonthly(18000.0);
        dto.setHraMonthly(-1.0);
        assertTrue(validator.validate(dto).size() >= 1);
        dto.setHraMonthly(0.0);
        dto.setSpecialAllowanceMonthly(-5.0);
        assertTrue(validator.validate(dto).size() >= 1);
    }

    @Test
    void unknownSalaryModeIsRejected() {
        EmployeeDTO dto = base();
        dto.setSalaryMode("WEEKLY");
        assertEquals(1, validator.validate(dto).size());
    }
}
