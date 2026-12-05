package com.omvsab.erp.service;

import com.omvsab.erp.client.IntegrityClient;
import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.OvertimeRecordDTO;
import com.omvsab.erp.dto.OvertimeScoreResponseDTO;
import com.omvsab.erp.dto.TimesheetDTO;
import com.omvsab.erp.model.Flag;
import com.omvsab.erp.repository.AuditDecisionRepository;
import com.omvsab.erp.repository.DeviceRepository;
import com.omvsab.erp.repository.FlagRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.*;

class OvertimeServiceTest {

    private TimesheetService timesheets;
    private FlagRepository flags;
    private AuditDecisionRepository decisions;
    private IntegrityClient client;
    private OvertimeService service;

    @BeforeEach
    void setUp() {
        timesheets = mock(TimesheetService.class);
        flags = mock(FlagRepository.class);
        decisions = mock(AuditDecisionRepository.class);
        client = mock(IntegrityClient.class);

        PayrollProperties props = new PayrollProperties();
        props.setSiteUtcOffsetMinutes(330);
        props.setStandardShiftHours(8.0);
        props.getTuning().setTrustWindowBufferSeconds(1800);
        props.getTuning().setDefaultOpenShiftWindowHours(12);
        props.getAudit().getMessages().setRed("red");
        props.getAudit().getMessages().setAmber("amber");
        props.getAudit().getMessages().setGreen("green");

        service = new OvertimeService(timesheets, flags, mock(DeviceRepository.class), decisions, props, client);
        when(timesheets.generateTimesheets()).thenReturn(List.of(shift("1"), shift("2")));
    }

    private static TimesheetDTO shift(String emp) {
        TimesheetDTO t = new TimesheetDTO();
        t.setEmpCode(emp);
        t.setEmpName(emp);
        t.setShiftDate(LocalDate.of(2026, 10, 1));
        t.setFirstIn(LocalDateTime.of(2026, 10, 1, 8, 0));
        t.setLastOut(LocalDateTime.of(2026, 10, 1, 18, 0));
        t.setTotalHours(10.0);
        t.setDeviceSn("SN");
        return t;
    }

    @Test
    void scoresAllRowsInExactlyOneBatchCall() {
        OvertimeScoreResponseDTO ok = new OvertimeScoreResponseDTO();
        ok.setIsAnomaly(false);
        when(client.scoreOvertimeAnomalies(any())).thenReturn(List.of(ok, ok));

        assertEquals(2, service.calculateOvertimeAudit().size());

        verify(client, times(1)).scoreOvertimeAnomalies(argThat(list -> list.size() == 2));
        verify(client, never()).scoreOvertimeAnomaly(any());
    }

    @Test
    void nullResponseFallsBackToRules() {
        when(client.scoreOvertimeAnomalies(any())).thenReturn(null);
        for (OvertimeRecordDTO r : service.calculateOvertimeAudit()) {
            assertEquals("TRUSTED_AUTO_APPROVED", r.getOvertimeStatus());
        }
        verify(client, times(1)).scoreOvertimeAnomalies(any());
    }

    @Test
    void shortListFallsBackForMissingRows() {
        OvertimeScoreResponseDTO anomalous = new OvertimeScoreResponseDTO();
        anomalous.setIsAnomaly(true);
        when(client.scoreOvertimeAnomalies(any())).thenReturn(List.of(anomalous));

        List<OvertimeRecordDTO> out = service.calculateOvertimeAudit();
        assertEquals("UNUSUAL_DURATION_NEEDS_REVIEW", out.get(0).getOvertimeStatus());
        assertEquals("TRUSTED_AUTO_APPROVED", out.get(1).getOvertimeStatus());
    }

    @Test
    void nullItemFallsBackForThatRow() {
        OvertimeScoreResponseDTO ok = new OvertimeScoreResponseDTO();
        ok.setIsAnomaly(false);
        when(client.scoreOvertimeAnomalies(any())).thenReturn(java.util.Arrays.asList(null, ok));

        List<OvertimeRecordDTO> out = service.calculateOvertimeAudit();
        assertEquals("TRUSTED_AUTO_APPROVED", out.get(0).getOvertimeStatus());
        assertEquals("TRUSTED_AUTO_APPROVED", out.get(1).getOvertimeStatus());
    }

    @Test
    void redTrustStillHeldWhenClientThrows() {
        Flag high = mock(Flag.class);
        when(high.getSeverity()).thenReturn("high");
        when(flags.findBySnAndTsBetween(any(), any(), any())).thenReturn(List.of(high));
        when(client.scoreOvertimeAnomalies(any())).thenThrow(new RuntimeException("down"));

        for (OvertimeRecordDTO r : service.calculateOvertimeAudit()) {
            assertEquals("SUSPICIOUS_CLOCK_TAMPERING_HELD", r.getOvertimeStatus());
        }
    }

    @Test
    void noScoringCallWhenNothingNeedsScoring() {
        when(timesheets.generateTimesheets()).thenReturn(List.of());
        service.calculateOvertimeAudit();
        verifyNoInteractions(client);
    }
}
