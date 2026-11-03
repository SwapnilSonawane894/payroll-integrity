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
        return employeeRepository.findByEmpCode(dto.getEmpCode())
                .map(existing -> {
                    existing.setFullName(dto.getFullName());
                    existing.setDepartment(dto.getDepartment());
                    return employeeRepository.save(existing);
                })
                .orElseGet(() -> {
                    Employee e = new Employee();
                    e.setEmpCode(dto.getEmpCode());
                    e.setFullName(dto.getFullName());
                    e.setDepartment(dto.getDepartment());
                    return employeeRepository.save(e);
                });
    }
}