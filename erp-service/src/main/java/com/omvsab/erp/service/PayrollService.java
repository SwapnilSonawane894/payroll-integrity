package com.omvsab.erp.service;

import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.OvertimeRecordDTO;
import com.omvsab.erp.dto.TimesheetDTO;
import com.omvsab.erp.model.Absence;
import com.omvsab.erp.model.Employee;
import com.omvsab.erp.model.PayrollAdjustment;
import com.omvsab.erp.model.PayrollPeriod;
import com.omvsab.erp.model.enums.AbsenceType;
import com.omvsab.erp.model.enums.ApprovalStatus;
import com.omvsab.erp.model.enums.OvertimeStatus;
import com.omvsab.erp.model.enums.PeriodStatus;
import com.omvsab.erp.repository.AbsenceRepository;
import com.omvsab.erp.repository.EmployeeRepository;
import com.omvsab.erp.repository.PayrollAdjustmentRepository;
import com.omvsab.erp.repository.PayrollPeriodRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class PayrollService {

    private final PayrollPeriodRepository periodRepository;
    private final PayrollAdjustmentRepository adjustmentRepository;
    private final TimesheetService timesheetService;
    private final OvertimeService overtimeService;
    private final EmployeeRepository employeeRepository;
    private final TransactionTemplate transactionTemplate;
    private final PayrollProperties payrollProperties;
    private final AbsenceRepository absenceRepository;

    public PayrollService(PayrollPeriodRepository periodRepository,
                          PayrollAdjustmentRepository adjustmentRepository,
                          TimesheetService timesheetService,
                          OvertimeService overtimeService,
                          EmployeeRepository employeeRepository,
                          TransactionTemplate transactionTemplate,
                          PayrollProperties payrollProperties,
                          AbsenceRepository absenceRepository) {
        this.periodRepository = periodRepository;
        this.adjustmentRepository = adjustmentRepository;
        this.timesheetService = timesheetService;
        this.overtimeService = overtimeService;
        this.employeeRepository = employeeRepository;
        this.transactionTemplate = transactionTemplate;
        this.payrollProperties = payrollProperties;
        this.absenceRepository = absenceRepository;
    }

    public static class EmployeePayable {
        public int regularMinutes = 0;
        public int approvedOtMinutes = 0;
        public int suppressedOtMinutes = 0;
        public int pendingOtMinutes = 0;
    }

    public Map<String, EmployeePayable> calculateOpenPeriodPayable(PayrollPeriod period) {
        List<TimesheetDTO> allTimesheets = timesheetService.generateTimesheets();
        List<OvertimeRecordDTO> otRecords = overtimeService.calculateOvertimeAudit();

        Map<String, Employee> employees = employeeRepository.findAll().stream()
                .collect(Collectors.toMap(Employee::getEmpCode, e -> e, (a, b) -> a));

        Map<String, OvertimeRecordDTO> otMap = otRecords.stream()
                .collect(Collectors.toMap(r -> r.getEmpCode() + ":" + r.getShiftDate(), r -> r, (e, r) -> e));

        Map<String, List<TimesheetDTO>> shiftsByEmp = allTimesheets.stream()
                .filter(ts -> employees.containsKey(ts.getEmpCode()))
                .filter(ts -> !ts.getShiftDate().isBefore(period.getStartDate()) && !ts.getShiftDate().isAfter(period.getEndDate()))
                .collect(Collectors.groupingBy(TimesheetDTO::getEmpCode));

        PayrollProperties.Attendance attendance = payrollProperties.getAttendance();
        double standardShiftHours = payrollProperties.getStandardShiftHours();
        Set<DayOfWeek> weeklyOff = new HashSet<>(attendance.getWeeklyOffDays());
        Set<LocalDate> holidays = attendance.holidayDates();

        // Days covered by a paid absence, for MONTHLY employees only. A MONTHLY employee whose paid
        // absence covers a working day is paid even with no punches in the period.
        Map<String, Set<LocalDate>> paidAbsenceDays = paidAbsenceDaysByEmployee(period, employees);
        Map<String, List<TimesheetDTO>> shiftsToPay = new HashMap<>(shiftsByEmp);
        for (Map.Entry<String, Set<LocalDate>> absent : paidAbsenceDays.entrySet()) {
            if (!shiftsToPay.containsKey(absent.getKey()) && hasWorkingDay(absent.getValue(), weeklyOff, holidays)) {
                shiftsToPay.put(absent.getKey(), List.of());
            }
        }

        Map<String, EmployeePayable> payableMap = new HashMap<>();

        for (Map.Entry<String, List<TimesheetDTO>> entry : shiftsToPay.entrySet()) {
            EmployeePayable payable = new EmployeePayable();
            Employee employee = employees.get(entry.getKey());
            boolean monthly = Employee.MONTHLY.equals(employee.getSalaryMode());
            Map<LocalDate, Double> hoursByDate = new HashMap<>();

            for (TimesheetDTO ts : entry.getValue()) {
                double shiftHours = ts.getTotalHours() != null ? ts.getTotalHours() : 0.0;

                if (shiftHours == 0.0 && ApprovalStatus.SUPERVISOR_RESOLVED.name().equals(ts.getApprovalStatus())) {
                    shiftHours = ts.getImputedHours() != null ? ts.getImputedHours() : 0.0;
                }
                if (monthly) {
                    hoursByDate.merge(ts.getShiftDate(), shiftHours, Double::sum);
                }

                OvertimeRecordDTO ot = otMap.get(entry.getKey() + ":" + ts.getShiftDate());
                if (ot != null && shiftHours > 0) {
                    payable.regularMinutes += (int) Math.round(ot.getRegularHours() * 60);
                    int otMins = (int) Math.round(ot.getOvertimeHours() * 60);

                    if (OvertimeStatus.TRUSTED_AUTO_APPROVED.name().equals(ot.getOvertimeStatus()) ||
                        ApprovalStatus.SUPERVISOR_RESOLVED.name().equals(ot.getOvertimeStatus())) {
                        payable.approvedOtMinutes += otMins;
                    } else if (OvertimeStatus.AUDIT_REQUIRED.name().equals(ot.getOvertimeStatus()) ||
                               OvertimeStatus.UNUSUAL_DURATION_NEEDS_REVIEW.name().equals(ot.getOvertimeStatus())) {
                        payable.pendingOtMinutes += otMins;
                    } else {
                        payable.suppressedOtMinutes += otMins;
                    }
                } else {
                    payable.regularMinutes += (int) Math.round(shiftHours * 60);
                }
            }

            if (monthly) {
                // MONTHLY regular time comes from paid days; OT minutes above stay as for HOURLY.
                MonthlySalaryCalculator.Attendance days = MonthlySalaryCalculator.attendance(
                        period.getStartDate(), period.getEndDate(), weeklyOff, holidays,
                        hoursByDate, paidAbsenceDays.getOrDefault(entry.getKey(), Set.of()),
                        attendance.getFullDayMinHours(), attendance.getHalfDayMinHours());
                payable.regularMinutes = MonthlySalaryCalculator.paidMinutes(days.paidDays(), standardShiftHours);
            }
            payableMap.put(entry.getKey(), payable);
        }
        return payableMap;
    }

    private Map<String, Set<LocalDate>> paidAbsenceDaysByEmployee(PayrollPeriod period,
                                                                  Map<String, Employee> employees) {
        boolean anyMonthly = employees.values().stream().anyMatch(e -> Employee.MONTHLY.equals(e.getSalaryMode()));
        Set<String> paidTypes = payrollProperties.getAbsence().getPaidTypes().stream()
                .map(AbsenceType::name).collect(Collectors.toSet());
        if (!anyMonthly || paidTypes.isEmpty()) {
            return Map.of();
        }
        Map<String, Set<LocalDate>> result = new HashMap<>();
        for (Absence absence : absenceRepository.findByStartDateLessThanEqualAndEndDateGreaterThanEqual(
                period.getEndDate(), period.getStartDate())) {
            Employee employee = employees.get(absence.getEmpCode());
            if (employee == null || !Employee.MONTHLY.equals(employee.getSalaryMode())
                    || !paidTypes.contains(absence.getType())) {
                continue;
            }
            LocalDate from = absence.getStartDate().isBefore(period.getStartDate())
                    ? period.getStartDate() : absence.getStartDate();
            LocalDate to = absence.getEndDate().isAfter(period.getEndDate())
                    ? period.getEndDate() : absence.getEndDate();
            Set<LocalDate> days = result.computeIfAbsent(absence.getEmpCode(), k -> new HashSet<>());
            for (LocalDate day = from; !day.isAfter(to); day = day.plusDays(1)) {
                days.add(day);
            }
        }
        return result;
    }

    private static boolean hasWorkingDay(Set<LocalDate> days, Set<DayOfWeek> weeklyOff, Set<LocalDate> holidays) {
        return days.stream().anyMatch(d -> !weeklyOff.contains(d.getDayOfWeek()) && !holidays.contains(d));
    }

    public PayrollPeriod createPeriod(PayrollPeriod period) {
        boolean overlaps = periodRepository.findAll().stream()
                .anyMatch(p -> !period.getStartDate().isAfter(p.getEndDate()) && !period.getEndDate().isBefore(p.getStartDate()));
        if (overlaps) {
            throw new IllegalStateException("Payroll period dates overlap with an existing period.");
        }
        period.setStatus(PeriodStatus.OPEN.name());
        return periodRepository.save(period);
    }

    public PayrollPeriod closePeriod(Long periodId) {
        PayrollPeriod period = periodRepository.findById(periodId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Period not found."));

        if (PeriodStatus.CLOSED.name().equals(period.getStatus())) {
            throw new IllegalStateException("Period is already closed.");
        }

        List<TimesheetDTO> openShifts = timesheetService.generateTimesheets().stream()
                .filter(ts -> !ts.getShiftDate().isBefore(period.getStartDate()) && !ts.getShiftDate().isAfter(period.getEndDate()))
                .filter(ts -> "IN_PROGRESS".equals(ts.getApprovalStatus()) || 
                              ApprovalStatus.PENDING_SUPERVISOR_APPROVAL.name().equals(ts.getApprovalStatus()))
                .toList();

        if (!openShifts.isEmpty()) {
            throw new IllegalStateException("Cannot close period. Unresolved PENDING or IN_PROGRESS shifts exist within the date bounds.");
        }

        // Heavy HTTP operations calculated OUTSIDE the database transaction
        List<PayrollAdjustment> generatedAdjustments = calculateLateDataAdjustmentsForPeriod(period, "INITIAL_CLOSE: Period closed");

        // Atomic commit via TransactionTemplate
        return transactionTemplate.execute(status -> {
            PayrollPeriod freshPeriod = periodRepository.findById(periodId).orElseThrow();
            if (PeriodStatus.CLOSED.name().equals(freshPeriod.getStatus())) {
                throw new IllegalStateException("Period was closed concurrently.");
            }
            freshPeriod.setStatus(PeriodStatus.CLOSED.name());
            freshPeriod.setClosedAt(LocalDateTime.now());
            PayrollPeriod saved = periodRepository.save(freshPeriod);
            adjustmentRepository.saveAll(generatedAdjustments);
            return saved;
        });
    }

    public List<PayrollAdjustment> processLateDataAdjustments() {
        List<PayrollPeriod> closedPeriods = periodRepository.findAll().stream()
                .filter(p -> PeriodStatus.CLOSED.name().equalsIgnoreCase(p.getStatus()))
                .toList();

        List<PayrollAdjustment> allAdjustments = new ArrayList<>();
        for (PayrollPeriod period : closedPeriods) {
            allAdjustments.addAll(calculateLateDataAdjustmentsForPeriod(period, "LATE_BUFFER_PUSH: Reconciled adjustments"));
        }
        
        return transactionTemplate.execute(status -> adjustmentRepository.saveAll(allAdjustments));
    }

    private List<PayrollAdjustment> calculateLateDataAdjustmentsForPeriod(PayrollPeriod period, String baselineReason) {
        Map<String, EmployeePayable> currentPayables = calculateOpenPeriodPayable(period);
        List<PayrollAdjustment> generatedAdjustments = new ArrayList<>();

        for (Map.Entry<String, EmployeePayable> entry : currentPayables.entrySet()) {
            String empCode = entry.getKey();
            EmployeePayable current = entry.getValue();

            List<PayrollAdjustment> existing = adjustmentRepository
                    .findByPayrollPeriodIdAndEmpCodeOrderByAdjustmentVersionDesc(period.getId(), empCode);

            int alreadyCreditedReg = existing.stream().mapToInt(PayrollAdjustment::getRegularDeltaMinutes).sum();
            int alreadyCreditedOt = existing.stream().mapToInt(PayrollAdjustment::getOtDeltaMinutes).sum();

            int netReg = current.regularMinutes - alreadyCreditedReg;
            int netOt = current.approvedOtMinutes - alreadyCreditedOt;

            if (netReg != 0 || netOt != 0) {
                int nextVersion = existing.isEmpty() ? 1 : existing.get(0).getAdjustmentVersion() + 1;
                PayrollAdjustment adj = new PayrollAdjustment();
                adj.setPayrollPeriodId(period.getId());
                adj.setEmpCode(empCode);
                adj.setAdjustmentVersion(nextVersion);
                adj.setRegularDeltaMinutes(netReg);
                adj.setOtDeltaMinutes(netOt);
                adj.setReason(baselineReason);
                adj.setCreatedAt(LocalDateTime.now());

                generatedAdjustments.add(adj);
            }
        }
        return generatedAdjustments;
    }

    public List<PayrollAdjustment> getAllAdjustments() {
        return adjustmentRepository.findAllByOrderByCreatedAtDesc();
    }
}
