package com.omvsab.erp.service;

import com.omvsab.erp.client.IntegrityClient;
import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.OvertimeRecordDTO;
import com.omvsab.erp.dto.OvertimeScoreRequestDTO;
import com.omvsab.erp.dto.OvertimeScoreResponseDTO;
import com.omvsab.erp.dto.TimesheetDTO;
import com.omvsab.erp.model.AuditDecision;
import com.omvsab.erp.model.Flag;
import com.omvsab.erp.model.enums.ApprovalStatus;
import com.omvsab.erp.model.enums.DecisionType;
import com.omvsab.erp.model.enums.OvertimeStatus;
import com.omvsab.erp.model.enums.TargetType;
import com.omvsab.erp.model.enums.TrustState;
import com.omvsab.erp.repository.AuditDecisionRepository;
import com.omvsab.erp.repository.DeviceRepository;
import com.omvsab.erp.repository.FlagRepository;
import org.springframework.stereotype.Service;

import java.time.ZoneOffset;
import java.util.*;

@Service
public class OvertimeService {

    private final TimesheetService timesheetService;
    private final FlagRepository flagRepository;
    private final DeviceRepository deviceRepository;
    private final AuditDecisionRepository auditDecisionRepository;
    private final PayrollProperties payrollProperties;
    private final IntegrityClient integrityClient;

    public OvertimeService(TimesheetService timesheetService,
                           FlagRepository flagRepository,
                           DeviceRepository deviceRepository,
                           AuditDecisionRepository auditDecisionRepository,
                           PayrollProperties payrollProperties,
                           IntegrityClient integrityClient) {
        this.timesheetService = timesheetService;
        this.flagRepository = flagRepository;
        this.deviceRepository = deviceRepository;
        this.auditDecisionRepository = auditDecisionRepository;
        this.payrollProperties = payrollProperties;
        this.integrityClient = integrityClient;
    }

    private record FlagWindow(TrustState trust, int sensorFlagsCount) {}

    /** Looks up device flags around a shift and derives the trust state and non-info flag count. */
    private FlagWindow evaluateFlagWindow(TimesheetDTO ts, String deviceSn) {
        ZoneOffset siteOffset = ZoneOffset.ofTotalSeconds(payrollProperties.getSiteUtcOffsetMinutes() * 60);
        double buffer = payrollProperties.getTuning().getTrustWindowBufferSeconds();
        double openShiftWindowSeconds = payrollProperties.getTuning().getDefaultOpenShiftWindowHours() * 3600.0;

        double startEpoch = (double) ts.getFirstIn().toEpochSecond(siteOffset);
        double endEpoch = ts.getLastOut() != null
                ? (double) ts.getLastOut().toEpochSecond(siteOffset)
                : startEpoch + openShiftWindowSeconds;

        List<Flag> shiftFlags = flagRepository.findBySnAndTsBetween(deviceSn, startEpoch - buffer, endEpoch + buffer);
        int sensorFlagsCount = (int) shiftFlags.stream().filter(f -> !"info".equalsIgnoreCase(f.getSeverity())).count();
        return new FlagWindow(evaluateDeviceTrust(shiftFlags), sensorFlagsCount);
    }

    public Map<String, Object> getRawFeatures(String empCode, String shiftDate) {
        List<TimesheetDTO> timesheets = timesheetService.generateTimesheets();
        TimesheetDTO ts = timesheets.stream()
                .filter(t -> t.getEmpCode().equals(empCode) && t.getShiftDate().toString().equals(shiftDate))
                .findFirst().orElse(null);

        if (ts == null || ts.getTotalHours() == null || ts.getTotalHours() <= payrollProperties.getStandardShiftHours()) {
            return Collections.emptyMap();
        }

        double total = ts.getTotalHours();
        double overtime = Math.round((total - payrollProperties.getStandardShiftHours()) * 100.0) / 100.0;
        String deviceSn = ts.getDeviceSn() != null ? ts.getDeviceSn() : "UNKNOWN_DEVICE";

        FlagWindow window = evaluateFlagWindow(ts, deviceSn);

        Map<String, Object> features = new HashMap<>();
        features.put("total_hours", total);
        features.put("overtime_hours", overtime);
        features.put("trust_val", window.trust().name());
        features.put("sensor_flags_count", window.sensorFlagsCount());
        return features;
    }

    public List<OvertimeRecordDTO> calculateOvertimeAudit() {
        List<TimesheetDTO> timesheets = timesheetService.generateTimesheets();
        List<OvertimeRecordDTO> overtimeReports = new ArrayList<>();
        double standardHours = payrollProperties.getStandardShiftHours();

        // Rows that still need a status decided from trust rules / ML score (no supervisor decision yet).
        List<OvertimeRecordDTO> pendingDtos = new ArrayList<>();
        List<TrustState> pendingTrust = new ArrayList<>();
        List<OvertimeScoreRequestDTO> scoreRequests = new ArrayList<>();

        // Pass 1: build records and collect score requests.
        for (TimesheetDTO ts : timesheets) {
            double total = ts.getTotalHours() != null ? ts.getTotalHours() : 0.0;
            if (total <= standardHours) {
                continue;
            }
            String deviceSn = ts.getDeviceSn() != null ? ts.getDeviceSn() : "UNKNOWN_DEVICE";
            double overtime = Math.round((total - standardHours) * 100.0) / 100.0;

            FlagWindow window = evaluateFlagWindow(ts, deviceSn);

            OvertimeRecordDTO dto = new OvertimeRecordDTO();
            dto.setEmpCode(ts.getEmpCode());
            dto.setEmpName(ts.getEmpName());
            dto.setShiftDate(ts.getShiftDate());
            dto.setTotalHoursWorked(total);
            dto.setRegularHours(standardHours);
            dto.setOvertimeHours(overtime);
            dto.setDeviceTrustState(window.trust().name());
            dto.setSensorFlagsCount(window.sensorFlagsCount());

            Optional<AuditDecision> decisionOpt = auditDecisionRepository.findFirstByTargetTypeAndTargetIdOrderByIdDesc(
                    TargetType.OVERTIME.name(), ts.getEmpCode() + ":" + ts.getShiftDate());

            if (decisionOpt.isPresent()) {
                AuditDecision dec = decisionOpt.get();
                if (DecisionType.APPROVED.name().equalsIgnoreCase(dec.getDecision())) {
                    dto.setOvertimeStatus(ApprovalStatus.SUPERVISOR_RESOLVED.name());
                    dto.setAuditReason("Supervisor manually approved this overtime.");
                } else if (DecisionType.REJECTED.name().equalsIgnoreCase(dec.getDecision())) {
                    dto.setOvertimeStatus(ApprovalStatus.REJECTED.name());
                    dto.setAuditReason("Supervisor rejected this overtime: " + dec.getResolutionNote());
                    dto.setOvertimeHours(0.0);
                } else {
                    dto.setOvertimeStatus(OvertimeStatus.AUDIT_REQUIRED.name());
                    dto.setAuditReason("Unknown decision state, re-audit required.");
                }
            } else {
                pendingDtos.add(dto);
                pendingTrust.add(window.trust());
                scoreRequests.add(new OvertimeScoreRequestDTO(
                        deviceSn, ts.getEmpCode(), ts.getShiftDate().toString(),
                        total, overtime, window.trust().name(), window.sensorFlagsCount()));
            }
            overtimeReports.add(dto);
        }

        // Pass 2: one batch call (only when something needs scoring); any failure means "ML unavailable".
        List<OvertimeScoreResponseDTO> responses = null;
        if (!scoreRequests.isEmpty()) {
            try {
                responses = integrityClient.scoreOvertimeAnomalies(scoreRequests);
            } catch (RuntimeException e) {
                responses = null;
            }
        }

        for (int i = 0; i < pendingDtos.size(); i++) {
            OvertimeRecordDTO dto = pendingDtos.get(i);
            TrustState trustState = pendingTrust.get(i);
            OvertimeScoreResponseDTO mlResponse =
                    (responses != null && i < responses.size()) ? responses.get(i) : null;

            if (mlResponse != null) {
                dto.setMlAnomalyScore(mlResponse.getAnomalyScore());
                dto.setIsMlAnomalous(mlResponse.getIsAnomaly());
                dto.setMlBaselineModel(mlResponse.getBaselineModel());
                dto.setMlExplainability(mlResponse.getExplainability());
            }

            if (trustState == TrustState.RED) {
                dto.setOvertimeStatus(OvertimeStatus.SUSPICIOUS_CLOCK_TAMPERING_HELD.name());
                dto.setAuditReason(payrollProperties.getAudit().getMessages().getRed());
            } else if (mlResponse != null && Boolean.TRUE.equals(mlResponse.getIsAnomaly())) {
                dto.setOvertimeStatus(OvertimeStatus.UNUSUAL_DURATION_NEEDS_REVIEW.name());
                dto.setAuditReason("Unusual shift duration profile detected by Machine Learning. Needs supervisor review.");
            } else if (trustState == TrustState.AMBER) {
                dto.setOvertimeStatus(OvertimeStatus.AUDIT_REQUIRED.name());
                dto.setAuditReason(payrollProperties.getAudit().getMessages().getAmber());
            } else {
                dto.setOvertimeStatus(OvertimeStatus.TRUSTED_AUTO_APPROVED.name());
                dto.setAuditReason(payrollProperties.getAudit().getMessages().getGreen());
            }
        }
        return overtimeReports;
    }

    private TrustState evaluateDeviceTrust(List<Flag> flags) {
        if (flags.stream().anyMatch(f -> "high".equalsIgnoreCase(f.getSeverity()))) return TrustState.RED;
        if (flags.stream().anyMatch(f -> "medium".equalsIgnoreCase(f.getSeverity()))) return TrustState.AMBER;
        return TrustState.GREEN;
    }
}
