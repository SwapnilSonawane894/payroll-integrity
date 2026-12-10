package com.omvsab.erp.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.TimesheetDTO;
import com.omvsab.erp.model.AttEvent;
import com.omvsab.erp.model.AuditDecision;
import com.omvsab.erp.model.Employee;
import com.omvsab.erp.model.Flag;
import com.omvsab.erp.model.enums.ApprovalStatus;
import com.omvsab.erp.model.enums.AttributionType;
import com.omvsab.erp.model.enums.DecisionType;
import com.omvsab.erp.model.enums.TargetType;
import com.omvsab.erp.repository.AttEventRepository;
import com.omvsab.erp.repository.AuditDecisionRepository;
import com.omvsab.erp.repository.EmployeeRepository;
import com.omvsab.erp.repository.FlagRepository;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class TimesheetService {

    private final AttEventRepository attEventRepository;
    private final EmployeeRepository employeeRepository;
    private final FlagRepository flagRepository;
    private final AuditDecisionRepository auditDecisionRepository;
    private final PayrollProperties payrollProperties;
    private final ObjectMapper mapper = new ObjectMapper();

    public TimesheetService(AttEventRepository attEventRepository,
            EmployeeRepository employeeRepository,
            FlagRepository flagRepository,
            AuditDecisionRepository auditDecisionRepository,
            PayrollProperties payrollProperties) {
        this.attEventRepository = attEventRepository;
        this.employeeRepository = employeeRepository;
        this.flagRepository = flagRepository;
        this.auditDecisionRepository = auditDecisionRepository;
        this.payrollProperties = payrollProperties;
    }

    private LocalDateTime getWitnessCorrectedTime(AttEvent event) {
        ZoneOffset siteOffset = ZoneOffset.ofTotalSeconds(payrollProperties.getSiteUtcOffsetMinutes() * 60);
        if (event.getCorrTime() != null) {
            return LocalDateTime.ofEpochSecond(event.getCorrTime().longValue(), 0, siteOffset);
        }
        return LocalDateTime.ofEpochSecond(event.getRecvTs().longValue(), 0, siteOffset);
    }

    private double getRobustHistoricalImputation(List<Double> durations) {
        PayrollProperties.Tuning tuning = payrollProperties.getTuning();
        if (durations.size() < tuning.getImputationMinHistoryDays())
            return payrollProperties.getStandardShiftHours();
        List<Double> sorted = new ArrayList<>(durations);
        Collections.sort(sorted);
        int index = (int) Math.max(0, Math.ceil(tuning.getImputationPercentile() * sorted.size()) - 1);
        return sorted.get(index);
    }

    public List<TimesheetDTO> generateTimesheets() {
        List<AttEvent> events = attEventRepository.findAll();
        Map<String, String> empMap = employeeRepository.findAll().stream()
                .collect(Collectors.toMap(Employee::getEmpCode, Employee::getFullName, (a, b) -> a));

        Map<String, List<AttEvent>> eventsByEmp = events.stream()
                .collect(Collectors.groupingBy(AttEvent::getPin));

        List<TimesheetDTO> timesheets = new ArrayList<>();
        // NIGHT_SHIFT_CUTOFF_HOUR is still configured but no longer used here: shifts are grouped by
        // a window that starts at each shift's first punch (SHIFT_WINDOW_HOURS).
        Duration shiftWindow = Duration.ofSeconds(Math.round(payrollProperties.getShiftWindowHours() * 3600.0));
        int mergeWindow = payrollProperties.getUi().getPunchMergeWindowSeconds();
        double repeatMissStep = payrollProperties.getTuning().getRepeatMissPenaltyHours();
        ZoneOffset siteOffset = ZoneOffset.ofTotalSeconds(payrollProperties.getSiteUtcOffsetMinutes() * 60);

        for (Map.Entry<String, List<AttEvent>> entry : eventsByEmp.entrySet()) {
            String empCode = entry.getKey();
            List<AttEvent> rawEmpEvents = entry.getValue();
            rawEmpEvents.sort(Comparator.comparing(this::getWitnessCorrectedTime));

            List<AttEvent> empEvents = new ArrayList<>();
            for (AttEvent ev : rawEmpEvents) {
                if (empEvents.isEmpty()) {
                    empEvents.add(ev);
                } else {
                    AttEvent last = empEvents.get(empEvents.size() - 1);
                    long diff = Duration.between(getWitnessCorrectedTime(last), getWitnessCorrectedTime(ev))
                            .getSeconds();
                    if (diff > mergeWindow) {
                        empEvents.add(ev);
                    }
                }
            }

            // empEvents is already sorted by witness-corrected time. A shift starts at the first
            // unassigned punch and takes every later punch within shiftWindow of that first punch.
            List<List<AttEvent>> shifts = new ArrayList<>();
            int shiftStartIndex = 0;
            while (shiftStartIndex < empEvents.size()) {
                LocalDateTime windowEnd = getWitnessCorrectedTime(empEvents.get(shiftStartIndex)).plus(shiftWindow);
                int shiftEndIndex = shiftStartIndex + 1;
                while (shiftEndIndex < empEvents.size()
                        && !getWitnessCorrectedTime(empEvents.get(shiftEndIndex)).isAfter(windowEnd)) {
                    shiftEndIndex++;
                }
                shifts.add(new ArrayList<>(empEvents.subList(shiftStartIndex, shiftEndIndex)));
                shiftStartIndex = shiftEndIndex;
            }

            List<Double> historicalShiftDurations = new ArrayList<>();
            double repeatMissPenalty = 0.0;

            for (List<AttEvent> dayEvents : shifts) {
                LocalDateTime firstIn = getWitnessCorrectedTime(dayEvents.get(0));
                LocalDate shiftDate = firstIn.toLocalDate();
                LocalDateTime lastOut = dayEvents.size() > 1
                        ? getWitnessCorrectedTime(dayEvents.get(dayEvents.size() - 1))
                        : null;
                String deviceSn = dayEvents.get(0).getSn();

                TimesheetDTO dto = new TimesheetDTO();
                dto.setEmpCode(empCode);
                dto.setEmpName(empMap.getOrDefault(empCode, "Unknown User"));
                dto.setShiftDate(shiftDate);
                dto.setFirstIn(firstIn);
                dto.setLastOut(lastOut);
                dto.setDeviceSn(deviceSn);

                if (lastOut != null) {
                    double hours = Math.round((Duration.between(firstIn, lastOut).toMinutes() / 60.0) * 100.0) / 100.0;
                    dto.setTotalHours(hours);
                    dto.setMissingOutPunch(false);
                    dto.setImputedHours(0.0);
                    dto.setAttribution(AttributionType.COMPLETE.name());
                    dto.setApprovalStatus(ApprovalStatus.AUTO_APPROVED.name());

                    historicalShiftDurations.add(hours);
                    repeatMissPenalty = Math.max(0.0, repeatMissPenalty - repeatMissStep);
                } else {
                    dto.setTotalHours(0.0);
                    dto.setMissingOutPunch(true);

                    LocalDateTime expectedOut = firstIn.plusHours((long) payrollProperties.getStandardShiftHours());
                    LocalDateTime graceEnd = expectedOut
                            .plusHours(payrollProperties.getUi().getMissingPunchGraceHours());
                    LocalDateTime nowLocal = LocalDateTime.now(siteOffset);

                    // IN_PROGRESS scope protection with local site time
                    if (nowLocal.isBefore(graceEnd)) {
                        dto.setApprovalStatus("IN_PROGRESS");
                        dto.setAttribution("AWAITING_PUNCH_OR_LATE_DATA");
                        dto.setImputedHours(0.0);
                        timesheets.add(dto);
                        continue;
                    }

                    Optional<AuditDecision> decisionOpt = auditDecisionRepository
                            .findFirstByTargetTypeAndTargetIdOrderByIdDesc(
                                    TargetType.TIMESHEET.name(), empCode + ":" + shiftDate);

                    if (decisionOpt.isPresent()) {
                        AuditDecision dec = decisionOpt.get();
                        if (DecisionType.APPROVED.name().equals(dec.getDecision())) {
                            try {
                                Map<String, Object> feats = mapper.readValue(dec.getFeatureVectorJson(), Map.class);
                                dto.setImputedHours(feats.containsKey("approvedHours")
                                        ? Double.parseDouble(feats.get("approvedHours").toString())
                                        : 0.0);
                                dto.setApprovalStatus(ApprovalStatus.SUPERVISOR_RESOLVED.name());
                                dto.setAttribution("HUMAN_AUTHORIZED_IMPUTATION");
                            } catch (Exception e) {
                                dto.setImputedHours(0.0);
                                dto.setApprovalStatus(ApprovalStatus.REJECTED.name());
                                dto.setAttribution("JSON_PARSE_FAILURE_REJECTED");
                            }
                        } else {
                            dto.setImputedHours(0.0);
                            dto.setApprovalStatus(ApprovalStatus.REJECTED.name());
                            dto.setAttribution("HUMAN_REJECTED_IMPUTATION");
                        }
                    } else {
                        double base = getRobustHistoricalImputation(historicalShiftDurations);
                        AttributionType attr = classifyMissingPunch(deviceSn, firstIn, base);
                        dto.setAttribution(attr.name());
                        switch (attr) {
                            case TERMINAL_OFFLINE -> dto.setImputedHours(Math.round(base * 100.0) / 100.0);
                            case SUSPECTED_TAMPERING -> dto.setImputedHours(0.0);
                            default -> {
                                repeatMissPenalty += repeatMissStep;
                                dto.setImputedHours(
                                        Math.max(0.0, Math.round((base - repeatMissPenalty) * 100.0) / 100.0));
                            }
                        }
                        dto.setApprovalStatus(ApprovalStatus.PENDING_SUPERVISOR_APPROVAL.name());
                    }
                }
                timesheets.add(dto);
            }
        }
        timesheets.sort(Comparator.comparing(TimesheetDTO::getShiftDate).reversed());
        return timesheets;
    }

    private static final Set<String> TAMPER_KINDS = Set.of("records_dropped", "entry_exit_records_cleared",
            "device_data_cleared");

    private AttributionType classifyMissingPunch(String sn, LocalDateTime firstIn, double avgHours) {
        ZoneOffset off = ZoneOffset.ofTotalSeconds(payrollProperties.getSiteUtcOffsetMinutes() * 60);
        long trustBuffer = payrollProperties.getTuning().getTrustWindowBufferSeconds();
        long shutdownSlack = payrollProperties.getTuning().getShutdownSlackSeconds();
        long start = firstIn.toEpochSecond(off);
        long expectedOut = start + (long) (avgHours * 3600);
        long lookAhead = payrollProperties.getUi().getMissingPunchGraceHours() * 3600L;
        boolean offline = false;
        for (Flag f : flagRepository.findBySnAndTsBetween(sn, (double) (start - trustBuffer),
                (double) (expectedOut + lookAhead))) {
            if (TAMPER_KINDS.contains(f.getKind()))
                return AttributionType.SUSPECTED_TAMPERING;
            if ("device_shutdown".equals(f.getKind())) {
                try {
                    Map<String, Object> d = mapper.readValue(f.getDetail(), Map.class);
                    long t = LocalDateTime.parse(String.valueOf(d.get("dev_time")).replace(' ', 'T'))
                            .toEpochSecond(off);
                    if (t >= start && t <= expectedOut + shutdownSlack)
                        offline = true;
                } catch (Exception ignored) {
                }
            }
        }
        return offline ? AttributionType.TERMINAL_OFFLINE : AttributionType.UNEXPLAINED_NEGLECT;
    }

}
