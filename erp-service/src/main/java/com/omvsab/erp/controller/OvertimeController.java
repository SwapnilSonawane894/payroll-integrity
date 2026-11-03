package com.omvsab.erp.controller;

import com.omvsab.erp.dto.OvertimeRecordDTO;
import com.omvsab.erp.service.OvertimeService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/overtime")
public class OvertimeController {

    private final OvertimeService overtimeService;

    public OvertimeController(OvertimeService overtimeService) {
        this.overtimeService = overtimeService;
    }

    @GetMapping("/analysis")
    public List<OvertimeRecordDTO> getOvertimeAnalysis() {
        return overtimeService.calculateOvertimeAudit();
    }
}