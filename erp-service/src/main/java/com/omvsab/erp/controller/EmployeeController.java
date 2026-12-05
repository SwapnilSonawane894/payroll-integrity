package com.omvsab.erp.controller;

import com.omvsab.erp.dto.EmployeeDTO;
import com.omvsab.erp.model.Employee;
import com.omvsab.erp.repository.EmployeeRepository;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/employees")
public class EmployeeController {
    private final EmployeeRepository employeeRepository;
    public EmployeeController(EmployeeRepository employeeRepository) { this.employeeRepository = employeeRepository; }

    @GetMapping
    public List<Employee> getAllEmployees() { return employeeRepository.findAll(); }

    @PostMapping
    public Employee createEmployee(@Valid @RequestBody EmployeeDTO dto) {
        Employee e = employeeRepository.findByEmpCode(dto.getEmpCode()).orElseGet(Employee::new);
        e.setEmpCode(dto.getEmpCode());
        e.setFullName(dto.getFullName());
        e.setDepartment(dto.getDepartment());
        applySalaryProfile(e, dto);
        return employeeRepository.save(e);
    }

    private static void applySalaryProfile(Employee e, EmployeeDTO dto) {
        boolean monthly = Employee.MONTHLY.equals(dto.getSalaryMode());
        e.setSalaryMode(monthly ? Employee.MONTHLY : Employee.HOURLY);
        e.setBasicMonthly(dto.getBasicMonthly());
        e.setHraMonthly(monthly && dto.getHraMonthly() == null ? Double.valueOf(0.0) : dto.getHraMonthly());
        e.setSpecialAllowanceMonthly(monthly && dto.getSpecialAllowanceMonthly() == null
                ? Double.valueOf(0.0) : dto.getSpecialAllowanceMonthly());
        e.setPfApplicable(dto.getPfApplicable() == null ? Boolean.TRUE : dto.getPfApplicable());
        e.setEsicApplicable(dto.getEsicApplicable() == null ? Boolean.TRUE : dto.getEsicApplicable());
    }
}
