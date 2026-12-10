package com.omvsab.erp.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.omvsab.erp.client.IntegrityClient;
import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.*;
import com.omvsab.erp.model.AuditDecision;
import com.omvsab.erp.model.Device;
import com.omvsab.erp.model.Flag;
import com.omvsab.erp.model.enums.ApprovalStatus;
import com.omvsab.erp.model.enums.OvertimeStatus;
import com.omvsab.erp.model.enums.TargetType;
import com.omvsab.erp.model.enums.UrgencyLevel;
import com.omvsab.erp.repository.AttEventRepository;
import com.omvsab.erp.repository.AuditDecisionRepository;
import com.omvsab.erp.repository.DeviceRepository;
import com.omvsab.erp.repository.FlagRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Collectors;

@Service
public class AuditService {

    private final AuditDecisionRepository auditDecisionRepository;
    private final TimesheetService timesheetService;
    private final OvertimeService overtimeService;
    private final ReconciliationService reconciliationService;
    private final DeviceRepository deviceRepository;
    private final AttEventRepository attEventRepository;
    private final FlagRepository flagRepository;
    private final IntegrityClient integrityClient;
    private final PayrollProperties payrollProperties;
    private final ObjectMapper mapper = new ObjectMapper();

    public AuditService(AuditDecisionRepository auditDecisionRepository,
                        TimesheetService timesheetService,
                        OvertimeService overtimeService,
                        ReconciliationService reconciliationService,
                        DeviceRepository deviceRepository,
                        AttEventRepository attEventRepository,
                        FlagRepository flagRepository,
                        IntegrityClient integrityClient,
                        PayrollProperties payrollProperties) {
        this.auditDecisionRepository = auditDecisionRepository;
        this.timesheetService = timesheetService;
        this.overtimeService = overtimeService;
        this.reconciliationService = reconciliationService;
        this.deviceRepository = deviceRepository;
        this.attEventRepository = attEventRepository;
        this.flagRepository = flagRepository;
        this.integrityClient = integrityClient;
        this.payrollProperties = payrollProperties;
    }

    public List<AuditQueueItemDTO> generateActiveLearningQueue() {
        List<AuditQueueItemDTO> queue = new ArrayList<>();
        PayrollProperties.Audit audit = payrollProperties.getAudit();

        List<OvertimeRecordDTO> overtimeAlerts = overtimeService.calculateOvertimeAudit();
        for (OvertimeRecordDTO ot : overtimeAlerts) {
            String targetId = ot.getEmpCode() + ":" + ot.getShiftDate();
            if (auditDecisionRepository.findFirstByTargetTypeAndTargetIdOrderByIdDesc(TargetType.OVERTIME.name(), targetId).isEmpty()) {
                AuditQueueItemDTO item = new AuditQueueItemDTO();
                item.setTargetType(TargetType.OVERTIME.name());
                item.setTargetId(targetId);
                item.setEmpCode(ot.getEmpCode());
                item.setEmpName(ot.getEmpName());
                item.setShiftDate(ot.getShiftDate());
                item.setAnomalyKind(ot.getOvertimeStatus());

                if ("COLD_START_WAITING_FOR_DATA".equals(ot.getMlBaselineModel())) {
                    double trustWeight = "RED".equals(ot.getDeviceTrustState()) ? audit.getRedTrustWeight()
                            : ("AMBER".equals(ot.getDeviceTrustState()) ? audit.getAmberTrustWeight() : audit.getGreenTrustWeight());
                    item.setUncertaintyScore(trustWeight
                            + (Math.min(ot.getOvertimeHours(), audit.getColdStartOvertimeCapHours())
                            * audit.getColdStartOvertimeWeightPerHour()));
                } else {
                    double score = ot.getMlAnomalyScore() != null ? ot.getMlAnomalyScore() : 1.0;
                    item.setUncertaintyScore(1.0 - Math.abs((score * audit.getMlUncertaintyMidpointMultiplier()) - 1.0));
                }

                item.setUrgency(item.getUncertaintyScore() > audit.getUrgencyThreshold()
                        ? UrgencyLevel.HIGH.name() : UrgencyLevel.MEDIUM.name());
                item.setFeatureSummary("OT: " + ot.getOvertimeHours() + "h | Trust: " + ot.getDeviceTrustState());

                try {
                    Map<String, Object> featureMap = new HashMap<>();
                    featureMap.put("total_hours", ot.getTotalHoursWorked());
                    featureMap.put("overtime_hours", ot.getOvertimeHours());
                    featureMap.put("trust_val", ot.getDeviceTrustState());
                    featureMap.put("sensor_flags_count", ot.getSensorFlagsCount());
                    item.setFeatureVectorJson(mapper.writeValueAsString(featureMap));
                } catch (Exception e) {
                    item.setFeatureVectorJson("{}");
                }
                queue.add(item);
            }
        }

        List<TimesheetDTO> timesheets = timesheetService.generateTimesheets();
        for (TimesheetDTO ts : timesheets) {
            if (ApprovalStatus.PENDING_SUPERVISOR_APPROVAL.name().equals(ts.getApprovalStatus())) {
                String targetId = ts.getEmpCode() + ":" + ts.getShiftDate();
                if (auditDecisionRepository.findFirstByTargetTypeAndTargetIdOrderByIdDesc(TargetType.TIMESHEET.name(), targetId).isEmpty()) {
                    AuditQueueItemDTO item = new AuditQueueItemDTO();
                    item.setTargetType(TargetType.TIMESHEET.name());
                    item.setTargetId(targetId);
                    item.setEmpCode(ts.getEmpCode());
                    item.setEmpName(ts.getEmpName());
                    item.setShiftDate(ts.getShiftDate());
                    item.setAnomalyKind(ts.getAttribution());
                    item.setUncertaintyScore(audit.getTimesheetUncertainty());
                    item.setUrgency(UrgencyLevel.MEDIUM.name());
                    item.setFeatureSummary("Imputed: " + ts.getImputedHours() + "h | Missing Out");
                    item.setFeatureVectorJson("{}");
                    queue.add(item);
                }
            }
        }

        queue.sort(Comparator.comparing(AuditQueueItemDTO::getUncertaintyScore).reversed());
        return queue;
    }

    @Transactional
    public AuditDecision recordDecision(AuditDecisionRequestDTO req) {
        if (!TargetType.OVERTIME.name().equalsIgnoreCase(req.getTargetType()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only OVERTIME decisions are accepted here; use /api/timesheets/resolve for timesheets");

        String[] parts = req.getTargetId().split(":");
        if (parts.length != 2) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid target ID");

        Map<String, Object> rawFeats = overtimeService.getRawFeatures(parts[0], parts[1]);
        if (rawFeats.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Target pending overtime not found");
        }

        AuditDecision decision = new AuditDecision();
        decision.setTargetType(req.getTargetType());
        decision.setTargetId(req.getTargetId());
        decision.setDecision(req.getDecision());
        decision.setSupervisorId(req.getSupervisorId());
        decision.setResolutionNote(req.getResolutionNote() != null ? req.getResolutionNote() : "");

        try {
            decision.setFeatureVectorJson(mapper.writeValueAsString(rawFeats));
        } catch (Exception e) {
            decision.setFeatureVectorJson("{}");
        }

        decision.setDecidedAt(LocalDateTime.now());
        AuditDecision saved = auditDecisionRepository.save(decision);

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                CompletableFuture.runAsync(integrityClient::triggerModelRetraining);
            }
        });

        return saved;
    }

    @Transactional
    public AuditDecision recordTimesheetDecision(String empCode, String shiftDate, String decision,
                                                 double approvedHours, String note, String supervisor) {
        AuditDecision d = new AuditDecision();
        d.setTargetType(TargetType.TIMESHEET.name());
        d.setTargetId(empCode + ":" + shiftDate);
        d.setDecision(decision);
        d.setSupervisorId(supervisor);
        d.setResolutionNote(note != null ? note : "");
        try {
            d.setFeatureVectorJson(mapper.writeValueAsString(Map.of("approvedHours", approvedHours)));
        } catch (Exception e) {
            throw new IllegalStateException("Could not serialize decision", e);
        }
        d.setDecidedAt(LocalDateTime.now());
        return auditDecisionRepository.save(d);
    }

    public List<AuditDecision> getAllDecisions() {
        return auditDecisionRepository.findAllByOrderByIdDesc();
    }

    public SystemIntegrityReportDTO compileSystemIntegrityReport() {
        long tStart = System.currentTimeMillis();
        SystemIntegrityReportDTO report = new SystemIntegrityReportDTO();
        report.setGeneratedAt(LocalDateTime.now());

        List<Device> devices = deviceRepository.findAll();
        boolean anyLive = devices.stream().anyMatch(d -> Boolean.TRUE.equals(integrityClient.getDeviceStatus(d.getSn()).get("live")));

        Map<String, Object> fleet = new HashMap<>();
        fleet.put("registered_devices", devices.size());
        fleet.put("device_list", devices.stream().map(Device::getSn).collect(Collectors.toList()));
        fleet.put("total_punches_ingested", attEventRepository.count());
        fleet.put("live_ingestion_active", anyLive);
        report.setHardwareFleet(fleet);

        List<Flag> allFlags = flagRepository.findAll();
        Map<String, Long> flagsBySeverity = allFlags.stream().collect(Collectors.groupingBy(f -> f.getSeverity() != null ? f.getSeverity().toLowerCase() : "info", Collectors.counting()));
        Map<String, Long> flagsByKind = allFlags.stream().collect(Collectors.groupingBy(Flag::getKind, Collectors.counting()));

        long criticalAnomalyCount = allFlags.stream().filter(f -> !"info".equalsIgnoreCase(f.getSeverity())).count();

        Map<String, Object> trustSummary = new HashMap<>();
        trustSummary.put("total_anomalies_detected", criticalAnomalyCount);
        trustSummary.put("severity_breakdown", flagsBySeverity);
        trustSummary.put("anomaly_kinds", flagsByKind);
        report.setAiTrustSummary(trustSummary);

        GhostReconciliationDTO ghostReport = reconciliationService.executeReconciliation();
        List<OvertimeRecordDTO> overtimeAlerts = overtimeService.calculateOvertimeAudit();
        List<TimesheetDTO> incompleteTimesheets = timesheetService.generateTimesheets().stream().filter(ts -> Boolean.TRUE.equals(ts.getMissingOutPunch())).collect(Collectors.toList());

        long quarantined = overtimeAlerts.stream().filter(ot -> List.of(OvertimeStatus.SUSPICIOUS_CLOCK_TAMPERING_HELD.name(), OvertimeStatus.UNUSUAL_DURATION_NEEDS_REVIEW.name(), OvertimeStatus.AUDIT_REQUIRED.name()).contains(ot.getOvertimeStatus())).count();

        Map<String, Object> payrollRisk = new HashMap<>();
        payrollRisk.put("shadow_biometric_pins", ghostReport.getShadowBiometricPins());
        payrollRisk.put("ghost_payroll_workers", ghostReport.getGhostEmployeeCodes());
        payrollRisk.put("quarantined_overtime_claims", quarantined);
        payrollRisk.put("pending_imputation_shifts", incompleteTimesheets.size());
        payrollRisk.put("reconciliation_risk_level", ghostReport.getRiskLevel());
        report.setPayrollRiskSummary(payrollRisk);

        Map<String, Object> mlStatus = integrityClient.getMlStatus();
        List<AuditDecision> decisions = auditDecisionRepository.findAll();
        Map<String, Object> alModel = new HashMap<>();
        alModel.put("supervisor_decisions_recorded", decisions.size());
        alModel.put("model_architecture", mlStatus.getOrDefault("model_architecture", "UNREACHABLE"));
        alModel.put("active_learning_trained", mlStatus.getOrDefault("active_learning_trained", false));
        report.setActiveLearningModel(alModel);

        List<String> alerts = new ArrayList<>();
        if (!ghostReport.getShadowBiometricPins().isEmpty()) alerts.add("CRITICAL: Unregistered biometric enrollees active on hardware: " + ghostReport.getShadowBiometricPins());
        if (quarantined > 0) alerts.add("HIGH: Overtime payouts quarantined due to hardware anomalies: " + quarantined + " shifts");
        report.setActiveQuarantineAlerts(alerts);

        report.setLatencyMs(System.currentTimeMillis() - tStart);
        return report;
    }
}
