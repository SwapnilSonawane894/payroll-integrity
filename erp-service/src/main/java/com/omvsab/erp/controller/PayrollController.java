package com.omvsab.erp.controller;

import com.omvsab.erp.dto.PayrollPeriodDTO;
import com.omvsab.erp.model.PayrollAdjustment;
import com.omvsab.erp.model.PayrollPeriod;
import com.omvsab.erp.service.PayrollService;
import com.omvsab.erp.repository.PayrollPeriodRepository;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;

@RestController
@RequestMapping("/api/payroll")
public class PayrollController {
    private final PayrollService payrollService;
    private final PayrollPeriodRepository periodRepository;

    public PayrollController(PayrollService payrollService, PayrollPeriodRepository periodRepository) {
        this.payrollService = payrollService;
        this.periodRepository = periodRepository;
    }

    @GetMapping("/periods")
    public List<PayrollPeriod> getPeriods() {
        return periodRepository.findAll(Sort.by(Sort.Direction.ASC, "startDate"));
    }

    @PostMapping("/periods")
    public PayrollPeriod createPeriod(@Valid @RequestBody PayrollPeriodDTO dto) {
        LocalDate start;
        LocalDate end;
        try {
            start = LocalDate.parse(dto.getStartDate());
            end = LocalDate.parse(dto.getEndDate());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("Invalid date format. Must be YYYY-MM-DD.");
        }
        
        if (start.isAfter(end)) {
            throw new IllegalArgumentException("Start date cannot be after end date.");
        }
        
        return periodRepository.findByPeriodCode(dto.getPeriodCode())
                .map(existing -> {
                    if (!existing.getStartDate().equals(start) || !existing.getEndDate().equals(end)) {
                        throw new IllegalStateException("Period exists with different dates.");
                    }
                    return existing;
                })
                .orElseGet(() -> {
                    PayrollPeriod p = new PayrollPeriod();
                    p.setPeriodCode(dto.getPeriodCode());
                    p.setStartDate(start);
                    p.setEndDate(end);
                    return payrollService.createPeriod(p);
                });
    }

    @PostMapping("/periods/{id}/close")
    public PayrollPeriod closePeriod(@PathVariable Long id) {
        if (!periodRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Period not found.");
        }
        return payrollService.closePeriod(id);
    }

    @PostMapping("/adjustments/reconcile")
    public List<PayrollAdjustment> reconcileLateData() {
        return payrollService.processLateDataAdjustments();
    }

    @GetMapping("/adjustments")
    public List<PayrollAdjustment> getAdjustments() {
        return payrollService.getAllAdjustments();
    }
}