package com.omvsab.erp.service;

import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.TimesheetDTO;
import com.omvsab.erp.model.AttEvent;
import com.omvsab.erp.repository.AttEventRepository;
import com.omvsab.erp.repository.AuditDecisionRepository;
import com.omvsab.erp.repository.EmployeeRepository;
import com.omvsab.erp.repository.FlagRepository;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class TimesheetServiceTest {

    private static final ZoneOffset OFFSET = ZoneOffset.ofTotalSeconds(330 * 60);
    private static final LocalDate DAY_1 = LocalDate.of(2020, 3, 2);

    private static AttEvent punch(LocalDate day, String time) {
        AttEvent e = mock(AttEvent.class);
        LocalDateTime local = LocalDateTime.of(day, java.time.LocalTime.parse(time));
        when(e.getPin()).thenReturn("1");
        when(e.getSn()).thenReturn("SN");
        when(e.getCorrTime()).thenReturn((double) local.toEpochSecond(OFFSET));
        return e;
    }

    private static List<AttEvent> missingOut(LocalDate day) {
        return List.of(punch(day, "09:00:00"));
    }

    private static List<AttEvent> complete(LocalDate day) {
        return List.of(punch(day, "09:00:00"), punch(day, "17:00:00"));
    }

    private TimesheetService serviceFor(List<AttEvent> events, double repeatMissStep) {
        PayrollProperties props = new PayrollProperties();
        props.setSiteUtcOffsetMinutes(330);
        props.setStandardShiftHours(8.0);
        props.setNightShiftCutoffHour(4);
        props.setShiftWindowHours(14.0);
        props.getUi().setPunchMergeWindowSeconds(60);
        props.getUi().setMissingPunchGraceHours(2);
        props.getTuning().setTrustWindowBufferSeconds(1800);
        props.getTuning().setShutdownSlackSeconds(3600);
        props.getTuning().setImputationPercentile(0.20);
        props.getTuning().setImputationMinHistoryDays(3);
        props.getTuning().setRepeatMissPenaltyHours(repeatMissStep);

        AttEventRepository attEvents = mock(AttEventRepository.class);
        when(attEvents.findAll()).thenReturn(new ArrayList<>(events));
        // Unmocked repositories return empty lists / Optional.empty: no flags, no supervisor decisions.
        return new TimesheetService(attEvents, mock(EmployeeRepository.class), mock(FlagRepository.class),
                mock(AuditDecisionRepository.class), props);
    }

    private static double imputed(List<TimesheetDTO> sheets, LocalDate day) {
        return sheets.stream().filter(s -> s.getShiftDate().equals(day)).findFirst().orElseThrow()
                .getImputedHours();
    }

    @Test
    void twoConsecutiveUnexplainedMissesImputeBaseMinusOneThenMinusTwo() {
        List<AttEvent> events = new ArrayList<>();
        events.addAll(missingOut(DAY_1));
        events.addAll(missingOut(DAY_1.plusDays(1)));

        List<TimesheetDTO> sheets = serviceFor(events, 1.0).generateTimesheets();

        // Fewer than 3 completed shifts, so base is the standard 8.0 hours.
        assertEquals(7.0, imputed(sheets, DAY_1));
        assertEquals(6.0, imputed(sheets, DAY_1.plusDays(1)));
    }

    @Test
    void completedShiftLowersPenaltyByOneStep() {
        List<AttEvent> events = new ArrayList<>();
        events.addAll(missingOut(DAY_1));                 // penalty 1 -> 7.0
        events.addAll(missingOut(DAY_1.plusDays(1)));     // penalty 2 -> 6.0
        events.addAll(complete(DAY_1.plusDays(2)));       // penalty back to 1
        events.addAll(missingOut(DAY_1.plusDays(3)));     // penalty 2 -> 6.0 (not 5.0)

        List<TimesheetDTO> sheets = serviceFor(events, 1.0).generateTimesheets();

        assertEquals(7.0, imputed(sheets, DAY_1));
        assertEquals(6.0, imputed(sheets, DAY_1.plusDays(1)));
        assertEquals(6.0, imputed(sheets, DAY_1.plusDays(3)));
    }

    @Test
    void penaltyNeverGoesBelowZero() {
        List<AttEvent> events = new ArrayList<>();
        events.addAll(missingOut(DAY_1));                 // penalty 1
        events.addAll(complete(DAY_1.plusDays(1)));       // 0
        events.addAll(complete(DAY_1.plusDays(2)));       // floor stays 0
        events.addAll(complete(DAY_1.plusDays(3)));       // floor stays 0
        events.addAll(missingOut(DAY_1.plusDays(4)));     // penalty 1 -> base 8.0 - 1 = 7.0

        List<TimesheetDTO> sheets = serviceFor(events, 1.0).generateTimesheets();

        assertEquals(7.0, imputed(sheets, DAY_1.plusDays(4)));
    }
}
