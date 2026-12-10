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
import java.util.Comparator;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Window-based shift grouping: a shift starts at its first punch and spans SHIFT_WINDOW_HOURS. */
class TimesheetShiftGroupingTest {

    private static final ZoneOffset OFFSET = ZoneOffset.ofTotalSeconds(330 * 60);
    private static final LocalDate DAY_1 = LocalDate.of(2020, 3, 2);

    private static LocalDateTime at(LocalDate day, String time) {
        return LocalDateTime.of(day, java.time.LocalTime.parse(time));
    }

    private static AttEvent punch(LocalDateTime local) {
        AttEvent e = mock(AttEvent.class);
        when(e.getPin()).thenReturn("1");
        when(e.getSn()).thenReturn("SN");
        when(e.getCorrTime()).thenReturn((double) local.toEpochSecond(OFFSET));
        return e;
    }

    private static List<TimesheetDTO> sheets(LocalDateTime... punches) {
        PayrollProperties props = new PayrollProperties();
        props.setSiteUtcOffsetMinutes(330);
        props.setStandardShiftHours(8.0);
        props.setNightShiftCutoffHour(4);          // configured but unused by grouping
        props.setShiftWindowHours(14.0);
        props.getUi().setPunchMergeWindowSeconds(60);
        props.getUi().setMissingPunchGraceHours(2);
        props.getTuning().setTrustWindowBufferSeconds(1800);
        props.getTuning().setShutdownSlackSeconds(3600);
        props.getTuning().setImputationPercentile(0.20);
        props.getTuning().setImputationMinHistoryDays(3);
        props.getTuning().setRepeatMissPenaltyHours(1.0);

        List<AttEvent> events = new ArrayList<>();
        for (LocalDateTime punch : punches) {
            events.add(punch(punch));
        }
        AttEventRepository attEvents = mock(AttEventRepository.class);
        when(attEvents.findAll()).thenReturn(events);

        List<TimesheetDTO> result = new TimesheetService(attEvents, mock(EmployeeRepository.class),
                mock(FlagRepository.class), mock(AuditDecisionRepository.class), props).generateTimesheets();
        List<TimesheetDTO> ordered = new ArrayList<>(result);
        ordered.sort(Comparator.comparing(TimesheetDTO::getFirstIn));
        return ordered;
    }

    @Test
    void nightShiftAcrossMidnightIsOneShiftDatedOnTheFirstPunchDay() {
        List<TimesheetDTO> out = sheets(at(DAY_1, "20:05:00"), at(DAY_1.plusDays(1), "06:02:00"));

        assertEquals(1, out.size());
        TimesheetDTO shift = out.get(0);
        assertEquals(DAY_1, shift.getShiftDate());
        assertEquals(at(DAY_1, "20:05:00"), shift.getFirstIn());
        assertEquals(at(DAY_1.plusDays(1), "06:02:00"), shift.getLastOut());
        assertEquals(9.95, shift.getTotalHours());
        assertEquals(false, shift.getMissingOutPunch());
    }

    @Test
    void morningEntryAtFiveFiftyIsNotMergedWithThePreviousNightShift() {
        LocalDate day3 = DAY_1.plusDays(2);
        List<TimesheetDTO> out = sheets(
                at(DAY_1, "20:05:00"), at(DAY_1.plusDays(1), "06:02:00"),   // night shift
                at(day3, "05:50:00"), at(day3, "13:50:00"));                // morning shift

        assertEquals(2, out.size());
        assertEquals(DAY_1, out.get(0).getShiftDate());
        assertEquals(9.95, out.get(0).getTotalHours());
        assertEquals(day3, out.get(1).getShiftDate());           // dated on its own day, not the day before
        assertEquals(at(day3, "05:50:00"), out.get(1).getFirstIn());
        assertEquals(8.0, out.get(1).getTotalHours());
    }

    @Test
    void twoShiftsTwentyFourHoursApartStayTwoShifts() {
        List<TimesheetDTO> out = sheets(
                at(DAY_1, "08:00:00"), at(DAY_1, "16:00:00"),
                at(DAY_1.plusDays(1), "08:00:00"), at(DAY_1.plusDays(1), "16:00:00"));

        assertEquals(2, out.size());
        assertEquals(DAY_1, out.get(0).getShiftDate());
        assertEquals(DAY_1.plusDays(1), out.get(1).getShiftDate());
        assertEquals(8.0, out.get(0).getTotalHours());
        assertEquals(8.0, out.get(1).getTotalHours());
    }

    @Test
    void windowIsMeasuredFromTheFirstPunchAndIncludesItsEdge() {
        List<TimesheetDTO> exactlyFourteenHours = sheets(at(DAY_1, "08:00:00"), at(DAY_1, "22:00:00"));
        assertEquals(1, exactlyFourteenHours.size());
        assertEquals(14.0, exactlyFourteenHours.get(0).getTotalHours());

        List<TimesheetDTO> oneMinuteLater = sheets(at(DAY_1, "08:00:00"), at(DAY_1, "22:01:00"));
        assertEquals(2, oneMinuteLater.size());
        assertTrue(oneMinuteLater.stream().allMatch(s -> Boolean.TRUE.equals(s.getMissingOutPunch())));
    }

    @Test
    void existingScenariosAreUnchanged() {
        // Alice-style 08:00 to 20:00 shift
        List<TimesheetDTO> twelveHours = sheets(at(DAY_1, "08:00:00"), at(DAY_1, "20:00:00"));
        assertEquals(1, twelveHours.size());
        assertEquals(12.0, twelveHours.get(0).getTotalHours());

        // Double tap within the merge window is one punch, so 09:00 to 17:00 stays 8 h
        List<TimesheetDTO> doubleTap = sheets(at(DAY_1, "09:00:00"), at(DAY_1, "09:00:05"), at(DAY_1, "17:00:00"));
        assertEquals(1, doubleTap.size());
        assertEquals(8.0, doubleTap.get(0).getTotalHours());

        // A single punch that is still inside the grace window stays IN_PROGRESS
        List<TimesheetDTO> live = sheets(LocalDateTime.now(OFFSET).minusHours(1));
        assertEquals(1, live.size());
        assertEquals("IN_PROGRESS", live.get(0).getApprovalStatus());
        assertEquals(true, live.get(0).getMissingOutPunch());
    }

    @Test
    void singlePunchWithNoLaterPunchInTheWindowKeepsTheMissingOutPath() {
        List<TimesheetDTO> out = sheets(at(DAY_1, "09:01:00"), at(DAY_1.plusDays(1), "08:00:00"),
                at(DAY_1.plusDays(1), "20:00:00"));

        assertEquals(2, out.size());
        assertEquals(true, out.get(0).getMissingOutPunch());
        assertEquals("PENDING_SUPERVISOR_APPROVAL", out.get(0).getApprovalStatus());
        assertEquals(12.0, out.get(1).getTotalHours());
    }
}
