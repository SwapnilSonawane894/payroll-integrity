package com.omvsab.erp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.omvsab.erp.client.IntegrityClient;
import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.OvertimeScoreRequestDTO;
import com.omvsab.erp.dto.OvertimeScoreResponseDTO;
import com.omvsab.erp.model.AuditDecision;
import com.omvsab.erp.repository.AuditDecisionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:payroll-flow;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
@AutoConfigureMockMvc
class PayrollFlowIntegrationTest {

    private static final ZoneId SITE_ZONE = ZoneId.of(requiredEnv("SITE_TIMEZONE"));
    private static final ZoneOffset INDIA_OFFSET =
            ZoneOffset.ofTotalSeconds(Integer.parseInt(requiredEnv("SITE_UTC_OFFSET_MIN")) * 60);
    private static final LocalDate DAY_ONE = LocalDate.now(SITE_ZONE).minusDays(7);
    private static final LocalDate DAY_TWO = DAY_ONE.plusDays(1);
    private static final LocalDate DAY_THREE = DAY_ONE.plusDays(2);
    private static final String DEVICE_SN = authorizedTestSerial();
    private static final String EMPLOYEE_A = requiredEnv("TEST_EMPLOYEE_A");
    private static final String EMPLOYEE_B = requiredEnv("TEST_EMPLOYEE_B");
    private static final String SHADOW_PIN = requiredEnv("TEST_SHADOW_PIN");
    private static final String ADMIN_PASSWORD = requiredEnv("ADMIN_PASSWORD");
    private static final String SUPERVISOR_PASSWORD = requiredEnv("SUPERVISOR_PASSWORD");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private AuditDecisionRepository auditDecisionRepository;

    @Autowired
    private PayrollProperties payrollProperties;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @MockitoBean
    private IntegrityClient integrityClient;

    @BeforeEach
    void clearDatabaseAndSetColdStartResponse() {
        jdbcTemplate.update("DELETE FROM payroll_adjustment");
        jdbcTemplate.update("DELETE FROM audit_decision");
        jdbcTemplate.update("DELETE FROM payroll_period");
        jdbcTemplate.update("DELETE FROM att_event");
        jdbcTemplate.update("DELETE FROM flag");
        jdbcTemplate.update("DELETE FROM device");
        jdbcTemplate.update("DELETE FROM employee");

        OvertimeScoreResponseDTO coldStart = new OvertimeScoreResponseDTO();
        coldStart.setAnomalyScore(0.0);
        coldStart.setIsAnomaly(false);
        coldStart.setBaselineModel("COLD_START_WAITING_FOR_DATA");
        when(integrityClient.scoreOvertimeAnomalies(any()))
                .thenAnswer(invocation -> Collections.nCopies(
                        ((java.util.List<OvertimeScoreRequestDTO>) invocation.getArgument(0)).size(), coldStart));
    }

    @Test
    void configuredDefaultTuningMatchesThePriorBehavior() {
        assertEquals(330, payrollProperties.getSiteUtcOffsetMinutes());
        assertEquals(8.0, payrollProperties.getStandardShiftHours());
        assertEquals(500.0, payrollProperties.getFinance().getHourlyRateInr());
        assertEquals(1.5, payrollProperties.getFinance().getOtMultiplier());
        assertEquals(10000.0, payrollProperties.getFinance().getPtThreshold());
        assertEquals(200.0, payrollProperties.getFinance().getPtDeduction());
        assertEquals(0.12, payrollProperties.getFinance().getPfRate());
        assertEquals(21000.0, payrollProperties.getFinance().getEsicWageCeiling());
        assertEquals(0.0075, payrollProperties.getFinance().getEsicRate());
        assertEquals(1800, payrollProperties.getTuning().getTrustWindowBufferSeconds());
        assertEquals(12, payrollProperties.getTuning().getDefaultOpenShiftWindowHours());
        assertEquals(3600, payrollProperties.getTuning().getShutdownSlackSeconds());
        assertEquals(0.20, payrollProperties.getTuning().getImputationPercentile());
        assertEquals(5, payrollProperties.getTuning().getMinPunchesForDominance());
        assertEquals(0.80, payrollProperties.getTuning().getDominanceRatioThreshold());

        assertEquals(3, payrollProperties.getTuning().getImputationMinHistoryDays());
        assertEquals(1.0, payrollProperties.getTuning().getRepeatMissPenaltyHours());
        PayrollProperties.Audit audit = payrollProperties.getAudit();
        assertEquals(0.9, audit.getRedTrustWeight());
        assertEquals(0.7, audit.getAmberTrustWeight());
        assertEquals(0.0, audit.getGreenTrustWeight());
        assertEquals(5.0, audit.getColdStartOvertimeCapHours());
        assertEquals(0.02, audit.getColdStartOvertimeWeightPerHour());
        assertEquals(0.8, audit.getUrgencyThreshold());
        assertEquals(0.5, audit.getTimesheetUncertainty());
        assertEquals(2.0, audit.getMlUncertaintyMidpointMultiplier());
        assertFalse(audit.getMessages().getRed() == null || audit.getMessages().getRed().isBlank());
        assertFalse(audit.getMessages().getAmber() == null || audit.getMessages().getAmber().isBlank());
        assertFalse(audit.getMessages().getGreen() == null || audit.getMessages().getGreen().isBlank());
    }

    @Test
    void reproducesCleanBusinessLogicPayrollScenario() throws Exception {
        MvcResult emptyPeriods = getRequest("/api/payroll/periods", true);
        assertStatus(emptyPeriods, 200);
        assertEquals(0, json(emptyPeriods).size());
        assertStatus(getRequest("/api/payroll/periods", false), 403);

        MvcResult deviceResult = postJson("/api/devices",
                "{\"sn\":\"" + DEVICE_SN + "\",\"name\":\"Gate\",\"location\":\"HQ\"}", true);
        assertStatus(deviceResult, 200);

        assertStatus(postJson("/api/employees",
                "{\"empCode\":\"" + EMPLOYEE_A + "\",\"fullName\":\"Alice\",\"department\":\"IT\"}", true), 200);
        assertStatus(postJson("/api/employees",
                "{\"empCode\":\"" + EMPLOYEE_B + "\",\"fullName\":\"Bob\",\"department\":\"HR\"}", true), 200);

        seedEventsAndFlags();

        // 1–6: complete hours, double-tap merge, pending attribution, and live shift.
        MvcResult timesheetResult = getRequest("/api/timesheets", false);
        assertStatus(timesheetResult, 200);
        JsonNode timesheets = json(timesheetResult);

        assertEquals(12.0, record(timesheets, EMPLOYEE_A, DAY_ONE.toString()).path("totalHours").asDouble());
        assertEquals(8.0, record(timesheets, EMPLOYEE_A, DAY_TWO.toString()).path("totalHours").asDouble());
        assertEquals("PENDING_SUPERVISOR_APPROVAL",
                record(timesheets, EMPLOYEE_B, DAY_TWO.toString()).path("approvalStatus").asText());
        assertEquals("SUSPECTED_TAMPERING",
                record(timesheets, EMPLOYEE_B, DAY_TWO.toString()).path("attribution").asText());
        assertEquals(1, countStatus(timesheets, "IN_PROGRESS"));
        assertEquals(11, jdbcTemplate.queryForObject("SELECT COUNT(*) FROM att_event", Integer.class));

        // 7–8: trusted Alice overtime and tamper-held Bob overtime.
        MvcResult overtimeResult = getRequest("/api/overtime/analysis", false);
        assertStatus(overtimeResult, 200);
        JsonNode overtime = json(overtimeResult);
        JsonNode aliceOvertime = record(overtime, EMPLOYEE_A, DAY_ONE.toString());
        JsonNode bobOvertime = record(overtime, EMPLOYEE_B, DAY_THREE.toString());
        assertEquals("GREEN", aliceOvertime.path("deviceTrustState").asText());
        assertEquals("TRUSTED_AUTO_APPROVED", aliceOvertime.path("overtimeStatus").asText());
        assertEquals("RED", bobOvertime.path("deviceTrustState").asText());
        assertEquals("SUSPICIOUS_CLOCK_TAMPERING_HELD", bobOvertime.path("overtimeStatus").asText());

        // 9–13: period overlap and close guards, then resolve once only.
        String p1Start = DAY_ONE.toString();
        String p1End = DAY_ONE.plusDays(6).toString();
        MvcResult p1Result = postJson("/api/payroll/periods",
                "{\"periodCode\":\"P1\",\"startDate\":\"" + p1Start + "\",\"endDate\":\"" + p1End + "\"}", true);
        assertStatus(p1Result, 200);
        long p1Id = json(p1Result).path("id").asLong();

        String p2Start = DAY_ONE.plusDays(7).toString();
        String p2End = LocalDate.now(SITE_ZONE).plusDays(1).toString();
        MvcResult p2Result = postJson("/api/payroll/periods",
                "{\"periodCode\":\"P2\",\"startDate\":\"" + p2Start + "\",\"endDate\":\""
                        + p2End + "\"}", true);
        assertStatus(p2Result, 200);
        long p2Id = json(p2Result).path("id").asLong();

        assertStatus(postJson("/api/payroll/periods",
                "{\"periodCode\":\"P3\",\"startDate\":\"" + DAY_ONE.plusDays(4)
                        + "\",\"endDate\":\"" + DAY_ONE.plusDays(9) + "\"}", true), 409);
        assertStatus(postRequest("/api/payroll/periods/" + p2Id + "/close", true), 409);
        assertStatus(postRequest("/api/payroll/periods/" + p1Id + "/close", true), 409);

        String resolution = "{\"empCode\":\"" + EMPLOYEE_B + "\",\"shiftDate\":\"" + DAY_TWO
                + "\",\"decision\":\"APPROVED\",\"approvedHours\":2.5,\"resolutionNote\":\"manual review\"}";
        MvcResult resolutionResult = postJson("/api/timesheets/resolve", resolution, false);
        assertStatus(resolutionResult, 200);
        assertEquals(2.5, json(resolutionResult).path("approvedHours").asDouble());
        assertStatus(postJson("/api/timesheets/resolve", resolution, false), 409);

        // 14–20: close P1 and check the immutable baseline ledger.
        MvcResult closeResult = postRequest("/api/payroll/periods/" + p1Id + "/close", true);
        assertStatus(closeResult, 200);
        assertEquals("CLOSED", json(closeResult).path("status").asText());

        JsonNode adjustments = json(getRequest("/api/payroll/adjustments", true));
        assertEquals(960, adjustmentSum(adjustments, EMPLOYEE_A, "regularDeltaMinutes"));
        assertEquals(240, adjustmentSum(adjustments, EMPLOYEE_A, "otDeltaMinutes"));
        assertEquals(630, adjustmentSum(adjustments, EMPLOYEE_B, "regularDeltaMinutes"));
        assertEquals(0, adjustmentSum(adjustments, EMPLOYEE_B, "otDeltaMinutes"));
        assertEquals(0, adjustmentSum(adjustments, SHADOW_PIN, "regularDeltaMinutes"));
        assertEquals(0, json(postRequest("/api/payroll/adjustments/reconcile", true)).size());

        // 21–25: approval creates an OT credit, rejection creates its clawback.
        String overtimeTarget = EMPLOYEE_B + ":" + DAY_THREE;
        String decision = "{\"targetType\":\"OVERTIME\",\"targetId\":\"" + overtimeTarget
                + "\",\"decision\":\"APPROVED\",\"resolutionNote\":\"reviewed\"}";
        assertStatus(postJson("/api/audit/decisions", decision, false), 200);

        JsonNode approvalReconcile = json(postRequest("/api/payroll/adjustments/reconcile", true));
        assertEquals(1, approvalReconcile.size());
        assertEquals(EMPLOYEE_B, approvalReconcile.get(0).path("empCode").asText());
        assertEquals(0, approvalReconcile.get(0).path("regularDeltaMinutes").asInt());
        assertEquals(240, approvalReconcile.get(0).path("otDeltaMinutes").asInt());

        String rejection = "{\"targetType\":\"OVERTIME\",\"targetId\":\"" + overtimeTarget
                + "\",\"decision\":\"REJECTED\",\"resolutionNote\":\"rejected after review\"}";
        assertStatus(postJson("/api/audit/decisions", rejection, false), 200);

        JsonNode rejectionReconcile = json(postRequest("/api/payroll/adjustments/reconcile", true));
        assertEquals(1, rejectionReconcile.size());
        assertEquals(EMPLOYEE_B, rejectionReconcile.get(0).path("empCode").asText());
        assertEquals(0, rejectionReconcile.get(0).path("regularDeltaMinutes").asInt());
        assertEquals(-240, rejectionReconcile.get(0).path("otDeltaMinutes").asInt());
        assertEquals(0, json(postRequest("/api/payroll/adjustments/reconcile", true)).size());

        // 26–30: final ledger payslips and exclusion of the unregistered PIN.
        JsonNode payslips = json(getRequest("/api/payroll/payslips/generate/P1", true));
        assertEquals(11000.0, record(payslips, EMPLOYEE_A, null).path("grossSalary").asDouble());
        assertEquals(9397.0, record(payslips, EMPLOYEE_A, null).path("netSalary").asDouble());
        assertEquals(5250.0, record(payslips, EMPLOYEE_B, null).path("grossSalary").asDouble());
        assertEquals(4581.0, record(payslips, EMPLOYEE_B, null).path("netSalary").asDouble());
        assertEquals(0, countEmployee(payslips, SHADOW_PIN));
    }

    @Test
    void everyApiRouteEnforcesItsExistingRolePolicy() throws Exception {
        List<RoutePolicy> routes = List.of(
                new RoutePolicy("GET", "/api/devices", true),
                new RoutePolicy("POST", "/api/devices", true),
                new RoutePolicy("GET", "/api/employees", true),
                new RoutePolicy("POST", "/api/employees", true),
                new RoutePolicy("GET", "/api/payroll/periods", true),
                new RoutePolicy("POST", "/api/payroll/periods", true),
                new RoutePolicy("POST", "/api/payroll/periods/999/close", true),
                new RoutePolicy("POST", "/api/payroll/adjustments/reconcile", true),
                new RoutePolicy("GET", "/api/payroll/adjustments", true),
                new RoutePolicy("GET", "/api/payroll/payslips/generate/UNKNOWN", true),
                new RoutePolicy("GET", "/api/absences", true),
                new RoutePolicy("POST", "/api/absences", true),
                new RoutePolicy("GET", "/api/audit/queue", false),
                new RoutePolicy("POST", "/api/audit/decisions", false),
                new RoutePolicy("GET", "/api/audit/decisions", false),
                new RoutePolicy("GET", "/api/audit/system-integrity", false),
                new RoutePolicy("GET", "/api/timesheets", false),
                new RoutePolicy("POST", "/api/timesheets/resolve", false),
                new RoutePolicy("GET", "/api/overtime/analysis", false),
                new RoutePolicy("GET", "/api/dashboard/" + DEVICE_SN, false),
                new RoutePolicy("GET", "/api/reconciliation/ghost-analysis", false)
        );

        for (RoutePolicy route : routes) {
            int anonymousStatus = requestRoute(route, false, false).getResponse().getStatus();
            assertEquals(401, anonymousStatus, route.method() + " " + route.path() + " anonymous");

            int adminStatus = requestRoute(route, true, true).getResponse().getStatus();
            assertNotEquals(401, adminStatus, route.method() + " " + route.path() + " admin auth");
            assertNotEquals(403, adminStatus, route.method() + " " + route.path() + " admin role");

            int supervisorStatus = requestRoute(route, true, false).getResponse().getStatus();
            if (route.adminOnly()) {
                assertEquals(403, supervisorStatus, route.method() + " " + route.path() + " supervisor");
            } else {
                assertNotEquals(401, supervisorStatus, route.method() + " " + route.path() + " supervisor auth");
                assertNotEquals(403, supervisorStatus, route.method() + " " + route.path() + " supervisor role");
            }
        }
    }

    @Test
    void concurrentDecisionsRemainOrderedByGeneratedId() throws Exception {
        assertStatus(postJson("/api/devices",
                "{\"sn\":\"" + DEVICE_SN + "\",\"name\":\"Gate\",\"location\":\"HQ\"}", true), 200);
        assertStatus(postJson("/api/employees",
                "{\"empCode\":\"" + EMPLOYEE_A + "\",\"fullName\":\"Alice\",\"department\":\"IT\"}", true), 200);
        insertPunch(1, EMPLOYEE_A, dateTime(DAY_ONE, "08:00:00"), 0);
        insertPunch(2, EMPLOYEE_A, dateTime(DAY_ONE, "20:00:00"), 1);

        String targetId = EMPLOYEE_A + ":" + DAY_ONE;
        String approved = "{\"targetType\":\"OVERTIME\",\"targetId\":\"" + targetId
                + "\",\"decision\":\"APPROVED\",\"resolutionNote\":\"parallel approval\"}";
        String rejected = "{\"targetType\":\"OVERTIME\",\"targetId\":\"" + targetId
                + "\",\"decision\":\"REJECTED\",\"resolutionNote\":\"parallel rejection\"}";
        CompletableFuture<MvcResult> first = CompletableFuture.supplyAsync(() -> {
            try {
                return postJson("/api/audit/decisions", approved, false);
            } catch (Exception exception) {
                throw new IllegalStateException(exception);
            }
        });
        CompletableFuture<MvcResult> second = CompletableFuture.supplyAsync(() -> {
            try {
                return postJson("/api/audit/decisions", rejected, false);
            } catch (Exception exception) {
                throw new IllegalStateException(exception);
            }
        });

        assertStatus(first.join(), 200);
        assertStatus(second.join(), 200);
        List<AuditDecision> targetDecisions = auditDecisionRepository.findAllByOrderByIdDesc().stream()
                .filter(decision -> targetId.equals(decision.getTargetId()))
                .toList();
        assertEquals(2, targetDecisions.size());
        assertEquals(
                targetDecisions.stream().mapToLong(AuditDecision::getId).max().orElseThrow(),
                targetDecisions.get(0).getId());
    }

    @Test
    void timesheetHoursUseWitnessCorrectedPunchTimes() throws Exception {
        assertStatus(postJson("/api/employees",
                "{\"empCode\":\"" + EMPLOYEE_A + "\",\"fullName\":\"Alice\",\"department\":\"IT\"}", true), 200);
        insertClockCorrectedPunch(1, EMPLOYEE_A, DAY_ONE, "08:00:00", 0, 4);
        insertClockCorrectedPunch(2, EMPLOYEE_A, DAY_ONE, "17:10:00", 1, 4);

        MvcResult response = getRequest("/api/timesheets", false);
        assertStatus(response, 200);
        JsonNode sheet = record(json(response), EMPLOYEE_A, DAY_ONE.toString());
        assertEquals(9.17, sheet.path("totalHours").asDouble());
    }

    @Test
    void tenParallelPeriodCloseCallsHaveOneWinnerAndOneLedgerEntry() throws Exception {
        assertStatus(postJson("/api/devices",
                "{\"sn\":\"" + DEVICE_SN + "\",\"name\":\"Race Test\",\"location\":\"HQ\"}", true), 200);
        assertStatus(postJson("/api/employees",
                "{\"empCode\":\"" + EMPLOYEE_A + "\",\"fullName\":\"Alice\",\"department\":\"IT\"}", true), 200);
        insertPunch(1, EMPLOYEE_A, dateTime(DAY_ONE, "08:00:00"), 0);
        insertPunch(2, EMPLOYEE_A, dateTime(DAY_ONE, "16:00:00"), 1);

        MvcResult created = postJson("/api/payroll/periods",
                "{\"periodCode\":\"RACE\",\"startDate\":\"" + DAY_ONE
                        + "\",\"endDate\":\"" + DAY_ONE + "\"}", true);
        assertStatus(created, 200);
        long periodId = json(created).path("id").asLong();

        List<CompletableFuture<MvcResult>> calls = new java.util.ArrayList<>();
        for (int attempt = 0; attempt < 10; attempt++) {
            calls.add(CompletableFuture.supplyAsync(() -> {
                try {
                    return postRequest("/api/payroll/periods/" + periodId + "/close", true);
                } catch (Exception exception) {
                    throw new IllegalStateException(exception);
                }
            }));
        }
        List<Integer> statuses = calls.stream()
                .map(CompletableFuture::join)
                .map(result -> result.getResponse().getStatus())
                .toList();
        assertEquals(1, statuses.stream().filter(status -> status == 200).count(), statuses.toString());
        assertEquals(9, statuses.stream().filter(status -> status == 409).count(), statuses.toString());

        Integer ledgerRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM payroll_adjustment WHERE payroll_period_id = ?",
                Integer.class, periodId);
        Integer regularMinutes = jdbcTemplate.queryForObject(
                "SELECT SUM(regular_delta_minutes) FROM payroll_adjustment WHERE payroll_period_id = ?",
                Integer.class, periodId);
        assertEquals(1, ledgerRows);
        assertEquals(480, regularMinutes);
    }

    @Test
    void overtimeUsesRulesWhenMlIsUnavailableAndFlagsAnomalousRowsForReview() throws Exception {
        assertStatus(postJson("/api/devices",
                "{\"sn\":\"" + DEVICE_SN + "\",\"name\":\"ML Test\",\"location\":\"HQ\"}", true), 200);
        assertStatus(postJson("/api/employees",
                "{\"empCode\":\"" + EMPLOYEE_A + "\",\"fullName\":\"Alice\",\"department\":\"IT\"}", true), 200);
        insertPunch(1, EMPLOYEE_A, dateTime(DAY_ONE, "08:00:00"), 0);
        insertPunch(2, EMPLOYEE_A, dateTime(DAY_ONE, "20:00:00"), 1);

        OvertimeScoreResponseDTO anomalous = new OvertimeScoreResponseDTO();
        anomalous.setAnomalyScore(0.99);
        anomalous.setIsAnomaly(true);
        anomalous.setBaselineModel("XGBoost_ActiveLearning");
        doReturn(null).doReturn(List.of(anomalous))
                .when(integrityClient).scoreOvertimeAnomalies(any());

        MvcResult rulesOnly = getRequest("/api/overtime/analysis", false);
        assertStatus(rulesOnly, 200);
        assertEquals("TRUSTED_AUTO_APPROVED",
                record(json(rulesOnly), EMPLOYEE_A, DAY_ONE.toString())
                        .path("overtimeStatus").asText());

        MvcResult modelAnomaly = getRequest("/api/overtime/analysis", false);
        assertStatus(modelAnomaly, 200);
        assertEquals("UNUSUAL_DURATION_NEEDS_REVIEW",
                record(json(modelAnomaly), EMPLOYEE_A, DAY_ONE.toString())
                        .path("overtimeStatus").asText());
        verify(integrityClient, times(2)).scoreOvertimeAnomalies(any());
    }

    @Test
    void scalesToFiftyEmployeesAcrossThirtyOneDays() throws Exception {
        assertStatus(postJson("/api/devices",
                "{\"sn\":\"" + DEVICE_SN + "\",\"name\":\"Scale Test\",\"location\":\"HQ\"}", true), 200);

        int eventId = 1;
        LocalDate start = LocalDate.now(SITE_ZONE).minusDays(32);
        for (int employeeIndex = 0; employeeIndex < 50; employeeIndex++) {
            String empCode = "SCALE-" + String.format("%03d", employeeIndex);
            assertStatus(postJson("/api/employees",
                    "{\"empCode\":\"" + empCode + "\",\"fullName\":\"Scale User "
                            + employeeIndex + "\",\"department\":\"Load Test\"}", true), 200);
            for (int dayIndex = 0; dayIndex < 31; dayIndex++) {
                LocalDate shift = start.plusDays(dayIndex);
                eventId = insertPunch(eventId, empCode, dateTime(shift, "08:00:00"), 0);
                eventId = insertPunch(eventId, empCode, dateTime(shift, "17:00:00"), 1);
            }
        }

        LocalDate end = start.plusDays(30);
        assertStatus(postJson("/api/payroll/periods",
                "{\"periodCode\":\"SCALE_PERIOD\",\"startDate\":\"" + start
                        + "\",\"endDate\":\"" + end + "\"}", true), 200);
        long maxLatencyMs = Long.parseLong(requiredEnv("SCALE_MAX_LATENCY_MS"));

        TimedResponse timesheetsResponse = timedGet("/api/timesheets", false);
        JsonNode sheets = json(timesheetsResponse.response());
        assertEquals(50 * 31, sheets.size());
        assertEquals(9.0, sheets.get(0).path("totalHours").asDouble());

        TimedResponse overtimeResponse = timedGet("/api/overtime/analysis", false);
        assertEquals(50 * 31, json(overtimeResponse.response()).size());
        verify(integrityClient, times(1)).scoreOvertimeAnomalies(any());

        TimedResponse payslipResponse = timedGet(
                "/api/payroll/payslips/generate/SCALE_PERIOD", true);
        assertEquals(50, json(payslipResponse.response()).size());

        when(integrityClient.getDeviceStatus(any())).thenReturn(Map.of("live", false));
        when(integrityClient.getMlStatus()).thenReturn(Map.of(
                "active_learning_trained", false,
                "model_architecture", "COLD_START_WAITING_FOR_DATA"));
        TimedResponse integrityResponse = timedGet("/api/audit/system-integrity", false);
        assertEquals(200, integrityResponse.response().getResponse().getStatus());

        List<TimedResponse> measurements = List.of(
                timesheetsResponse, overtimeResponse, payslipResponse, integrityResponse);
        List<String> names = List.of("timesheets", "overtime", "payslip", "system-integrity");
        for (int index = 0; index < measurements.size(); index++) {
            TimedResponse measurement = measurements.get(index);
            assertTrue(measurement.elapsedMillis() <= maxLatencyMs,
                    names.get(index) + " exceeded configured scale limit: "
                            + measurement.elapsedMillis() + "ms > " + maxLatencyMs + "ms");
        }
        System.out.printf(
                "SCALE_METRICS employees=50 days=31 timesheets_ms=%d overtime_ms=%d payslip_ms=%d system_integrity_ms=%d%n",
                timesheetsResponse.elapsedMillis(), overtimeResponse.elapsedMillis(),
                payslipResponse.elapsedMillis(), integrityResponse.elapsedMillis());
    }

    private TimedResponse timedGet(String path, boolean admin) throws Exception {
        long startedAt = System.nanoTime();
        MvcResult response = getRequest(path, admin);
        long elapsedMillis = java.util.concurrent.TimeUnit.NANOSECONDS.toMillis(
                System.nanoTime() - startedAt);
        assertStatus(response, 200);
        return new TimedResponse(response, elapsedMillis);
    }

    private record TimedResponse(MvcResult response, long elapsedMillis) {}

    private MvcResult requestRoute(RoutePolicy route, boolean authenticated, boolean admin) throws Exception {
        var builder = "GET".equals(route.method()) ? get(route.path()) : post(route.path());
        if (authenticated) builder.with(auth(admin));
        return mockMvc.perform(builder).andReturn();
    }

    private record RoutePolicy(String method, String path, boolean adminOnly) {}

    private void seedEventsAndFlags() {
        int id = 1;
        id = insertPunch(id, EMPLOYEE_A, dateTime(DAY_ONE, "08:00:00"), 0);
        id = insertPunch(id, SHADOW_PIN, dateTime(DAY_ONE, "08:00:30"), 0);
        id = insertPunch(id, SHADOW_PIN, dateTime(DAY_ONE, "16:00:30"), 1);
        id = insertPunch(id, EMPLOYEE_A, dateTime(DAY_ONE, "20:00:00"), 1);
        id = insertPunch(id, EMPLOYEE_A, dateTime(DAY_TWO, "09:00:00"), 0);
        id = insertPunch(id, EMPLOYEE_A, dateTime(DAY_TWO, "09:00:05"), 0);
        id = insertPunch(id, EMPLOYEE_B, dateTime(DAY_TWO, "09:01:00"), 0);
        id = insertPunch(id, EMPLOYEE_A, dateTime(DAY_TWO, "17:00:00"), 1);
        id = insertPunch(id, EMPLOYEE_B, dateTime(DAY_THREE, "08:00:00"), 0);
        id = insertPunch(id, EMPLOYEE_B, dateTime(DAY_THREE, "20:00:00"), 1);

        LocalDateTime currentPunch = LocalDate.now(SITE_ZONE).atTime(8, 0);
        insertPunch(id, "10", currentPunch.toString(), 0);

        double flagEpoch = epoch(dateTime(DAY_THREE, "12:00:00"));
        jdbcTemplate.update(
                "INSERT INTO flag (id, sn, ts, kind, severity, detail) VALUES (?, ?, ?, ?, ?, ?)",
                1, DEVICE_SN, flagEpoch, "records_dropped", "high", "{\"source\":\"test fixture\"}");
    }

    private int insertPunch(int id, String pin, String localTime, int status) {
        LocalDateTime local = LocalDateTime.parse(localTime);
        double correctedEpoch = (double) local.toEpochSecond(INDIA_OFFSET);
        jdbcTemplate.update(
                "INSERT INTO att_event "
                        + "(id, sn, pin, dev_time, status, verify, recv_ts, corr_time, channel, idem) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                id, DEVICE_SN, pin, Timestamp.valueOf(local), status, 1,
                correctedEpoch, correctedEpoch, "push", "integration-" + id);
        return id + 1;
    }

    private int insertClockCorrectedPunch(int id, String pin, LocalDate shiftDate,
                                          String trueLocalTime, int status, int deviceClockOffsetHours) {
        LocalDateTime trueLocal = LocalDateTime.parse(dateTime(shiftDate, trueLocalTime));
        LocalDateTime deviceLocal = trueLocal.plusHours(deviceClockOffsetHours);
        double correctedEpoch = (double) trueLocal.toEpochSecond(INDIA_OFFSET);
        jdbcTemplate.update(
                "INSERT INTO att_event "
                        + "(id, sn, pin, dev_time, status, verify, recv_ts, corr_time, channel, idem) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                id, DEVICE_SN, pin, Timestamp.valueOf(deviceLocal), status, 1,
                correctedEpoch, correctedEpoch, "push", "clock-witness-" + id);
        return id + 1;
    }

    private static String dateTime(LocalDate day, String time) {
        return day + "T" + time;
    }

    private static double epoch(String localTime) {
        return (double) LocalDateTime.parse(localTime).toEpochSecond(INDIA_OFFSET);
    }

    private static String requiredEnv(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("Required test environment variable is missing: " + name);
        }
        return value.trim();
    }

    private static String authorizedTestSerial() {
        String serial = requiredEnv("TEST_SERIAL");
        boolean authorized = Arrays.stream(requiredEnv("AUTHORIZED_SERIALS").split(","))
                .map(String::trim)
                .anyMatch(serial::equals);
        if (!authorized) {
            throw new IllegalStateException("TEST_SERIAL must be listed in AUTHORIZED_SERIALS.");
        }
        return serial;
    }

    private MvcResult getRequest(String path, boolean admin) throws Exception {
        return mockMvc.perform(get(path).with(auth(admin))).andReturn();
    }

    private MvcResult postRequest(String path, boolean admin) throws Exception {
        return mockMvc.perform(post(path).with(auth(admin))).andReturn();
    }

    private MvcResult postJson(String path, String body, boolean admin) throws Exception {
        return mockMvc.perform(post(path)
                .with(auth(admin))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
                .andReturn();
    }

    private RequestPostProcessor auth(boolean admin) {
        return admin
                ? httpBasic("admin", ADMIN_PASSWORD)
                : httpBasic("supervisor", SUPERVISOR_PASSWORD);
    }

    private void assertStatus(MvcResult result, int expected) {
        MockHttpServletResponse response = result.getResponse();
        assertEquals(expected, response.getStatus());
    }

    private JsonNode json(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private static JsonNode record(JsonNode array, String empCode, String shiftDate) {
        for (JsonNode item : array) {
            if (empCode.equals(item.path("empCode").asText())
                    && (shiftDate == null || shiftDate.equals(item.path("shiftDate").asText()))) {
                return item;
            }
        }
        throw new AssertionError("Missing record for employee " + empCode + " and date " + shiftDate);
    }

    private static int countStatus(JsonNode records, String status) {
        int count = 0;
        for (JsonNode item : records) {
            if (status.equals(item.path("approvalStatus").asText())) count++;
        }
        return count;
    }

    private static int countEmployee(JsonNode records, String empCode) {
        int count = 0;
        for (JsonNode item : records) {
            if (empCode.equals(item.path("empCode").asText())) count++;
        }
        return count;
    }

    private static int adjustmentSum(JsonNode adjustments, String empCode, String field) {
        int total = 0;
        for (JsonNode item : adjustments) {
            if (empCode.equals(item.path("empCode").asText())) {
                total += item.path(field).asInt();
            }
        }
        return total;
    }
}
