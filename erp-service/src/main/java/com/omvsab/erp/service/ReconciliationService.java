package com.omvsab.erp.service;

import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.GhostReconciliationDTO;
import com.omvsab.erp.dto.PunchDTO;
import com.omvsab.erp.model.AttEvent;
import com.omvsab.erp.model.Employee;
import com.omvsab.erp.model.enums.RiskLevel;
import com.omvsab.erp.repository.AttEventRepository;
import com.omvsab.erp.repository.EmployeeRepository;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class ReconciliationService {

    private final AttEventRepository attEventRepository;
    private final EmployeeRepository employeeRepository;
    private final PayrollProperties payrollProperties;

    public ReconciliationService(AttEventRepository attEventRepository,
                                 EmployeeRepository employeeRepository,
                                 PayrollProperties payrollProperties) {
        this.attEventRepository = attEventRepository;
        this.employeeRepository = employeeRepository;
        this.payrollProperties = payrollProperties;
    }

    public GhostReconciliationDTO executeReconciliation() {
        int minPunchesForDominance = payrollProperties.getTuning().getMinPunchesForDominance();
        double dominanceRatioThreshold = payrollProperties.getTuning().getDominanceRatioThreshold();

        List<AttEvent> allPunches = attEventRepository.findAll();
        List<Employee> allEmployees = employeeRepository.findAll();

        Set<String> terminalPins = allPunches.stream()
                .map(AttEvent::getPin)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Set<String> officialEmpCodes = allEmployees.stream()
                .map(Employee::getEmpCode)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<String, String> empNameMap = allEmployees.stream()
                .collect(Collectors.toMap(Employee::getEmpCode, Employee::getFullName, (a, b) -> a));

        List<String> shadowPins = terminalPins.stream()
                .filter(pin -> !officialEmpCodes.contains(pin))
                .sorted()
                .collect(Collectors.toList());

        List<String> ghostWorkers = officialEmpCodes.stream()
                .filter(code -> !terminalPins.contains(code))
                .map(code -> code + " (" + empNameMap.get(code) + ")")
                .sorted()
                .collect(Collectors.toList());

        List<PunchDTO> anomalousOverrides = new ArrayList<>();
        Map<String, List<AttEvent>> punchesByEmp = allPunches.stream()
                .filter(p -> p.getPin() != null && p.getVerify() != null)
                .collect(Collectors.groupingBy(AttEvent::getPin));

        for (Map.Entry<String, List<AttEvent>> entry : punchesByEmp.entrySet()) {
            List<AttEvent> empPunches = entry.getValue();

            if (empPunches.size() < minPunchesForDominance) {
                continue;
            }

            Map<Integer, Long> modeCounts = empPunches.stream()
                    .collect(Collectors.groupingBy(AttEvent::getVerify, Collectors.counting()));

            int dominantMode = modeCounts.entrySet().stream()
                    .max(Map.Entry.comparingByValue())
                    .map(Map.Entry::getKey).orElse(1);

            double dominantRatio = (double) modeCounts.get(dominantMode) / empPunches.size();

            if (dominantRatio >= dominanceRatioThreshold) {
                for (AttEvent p : empPunches) {
                    if (p.getVerify() != dominantMode) {
                        PunchDTO dto = new PunchDTO();
                        dto.setEmpCode(p.getPin());
                        dto.setEmpName(empNameMap.getOrDefault(p.getPin(), "Unknown User"));
                        dto.setDevTime(p.getDevTime());
                        dto.setStatus(p.getStatus());
                        dto.setChannel(p.getChannel() + " (MODE_DEVIATION)");
                        anomalousOverrides.add(dto);
                    }
                }
            }
        }

        GhostReconciliationDTO report = new GhostReconciliationDTO();
        report.setShadowBiometricPins(shadowPins);
        report.setGhostEmployeeCodes(ghostWorkers);
        report.setNonBiometricPunches(anomalousOverrides);
        report.setTotalTerminalPunchesEvaluated((long) allPunches.size());

        if (!shadowPins.isEmpty() || !anomalousOverrides.isEmpty()) {
            report.setRiskLevel(RiskLevel.HIGH_RISK.name());
        } else if (!ghostWorkers.isEmpty()) {
            report.setRiskLevel(RiskLevel.MEDIUM_RISK.name());
        } else {
            report.setRiskLevel(RiskLevel.LOW_RISK.name());
        }

        return report;
    }
}
