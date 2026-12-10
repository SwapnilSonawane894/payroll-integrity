import { describe, expect, it } from "vitest";
import type { z } from "zod";
import {
  auditDecisionSchema, auditQueueItemSchema, deviceDashboardSchema, deviceSchema, employeeSchema,
  ghostReconciliationSchema, overtimeRecordSchema, payrollAdjustmentSchema, payrollPeriodSchema, payslipSchema,
  systemIntegrityReportSchema, timesheetListSchema, timesheetSchema,
} from "@/lib/schemas";

function without(source: object, keys: string[]): Record<string, unknown> {
  return Object.fromEntries(Object.entries(source).filter(([key]) => !keys.includes(key)));
}

const punch = { empCode: "E1", empName: "Asha", devTime: "2026-10-24T09:00:00", status: 0, channel: "FACE" };

const timesheet = {
  empCode: "E1", empName: "Asha", shiftDate: "2026-10-24", firstIn: "2026-10-24T09:00:00", lastOut: null,
  totalHours: 8, missingOutPunch: true, imputedHours: 4, attribution: "SUSPECTED_TAMPERING",
  approvalStatus: "PENDING_SUPERVISOR_APPROVAL", deviceSn: "TERM-01",
};

const overtime = {
  empCode: "E1", empName: "Asha", shiftDate: "2026-10-24", totalHoursWorked: 11, regularHours: 8, overtimeHours: 3,
  deviceTrustState: "AMBER", sensorFlagsCount: 2, overtimeStatus: "AUDIT_REQUIRED", auditReason: "Clock drift",
  mlAnomalyScore: 0.7, isMlAnomalous: true, mlBaselineModel: "isolation-forest", mlExplainability: { top_feature: "gap" },
};

const cases: Array<{ name: string; schema: z.ZodTypeAny; valid: unknown; invalid: unknown }> = [
  { name: "employee", schema: employeeSchema, valid: { id: 1, empCode: "E1", fullName: "Asha Rao", department: "Ops" }, invalid: { id: "1", empCode: "E1", fullName: "Asha Rao", department: "Ops" } },
  { name: "device", schema: deviceSchema, valid: { id: 1, sn: "TERM-01", name: "Gate", location: "Plant" }, invalid: { id: 1, sn: "TERM-01", name: "Gate" } },
  { name: "timesheet", schema: timesheetSchema, valid: timesheet, invalid: { ...timesheet, totalHours: "8" } },
  { name: "overtime record", schema: overtimeRecordSchema, valid: overtime, invalid: { ...overtime, overtimeHours: null } },
  {
    name: "audit queue item", schema: auditQueueItemSchema,
    valid: { targetType: "OVERTIME", targetId: "E1:2026-10-24", empCode: "E1", empName: "Asha", shiftDate: "2026-10-24", anomalyKind: "CLOCK", urgency: "HIGH", featureSummary: "gap", featureVectorJson: "{}", uncertaintyScore: 0.4 },
    invalid: { targetType: "OVERTIME", targetId: "E1:2026-10-24" },
  },
  {
    name: "audit decision", schema: auditDecisionSchema,
    valid: { id: 5, targetType: "OVERTIME", targetId: "E1:2026-10-24", decision: "APPROVED", supervisorId: "sup", resolutionNote: null, featureVectorJson: null, decidedAt: "2026-10-25T10:00:00" },
    invalid: { id: 5, targetType: "OVERTIME", targetId: "E1:2026-10-24", decision: "PENDING", supervisorId: "sup", decidedAt: "2026-10-25T10:00:00" },
  },
  {
    name: "payroll period", schema: payrollPeriodSchema,
    valid: { id: 1, periodCode: "2026-10", startDate: "2026-10-01", endDate: "2026-10-31", status: "OPEN", closedAt: null },
    invalid: { id: 1, periodCode: "2026-10", startDate: "2026-10-01", endDate: 20261031, status: "OPEN", closedAt: null },
  },
  {
    name: "payroll adjustment", schema: payrollAdjustmentSchema,
    valid: { id: 2, payrollPeriodId: 1, empCode: "E1", adjustmentVersion: 1, regularDeltaMinutes: -30, otDeltaMinutes: 45, reason: "Resolved", createdAt: "2026-11-01T08:00:00" },
    invalid: { id: 2, payrollPeriodId: 1, empCode: "E1", adjustmentVersion: 1, regularDeltaMinutes: "30", otDeltaMinutes: 45, reason: "Resolved", createdAt: "2026-11-01T08:00:00" },
  },
  {
    name: "payslip", schema: payslipSchema,
    valid: { empCode: "E1", empName: "Asha", periodCode: "2026-10", totalRegularHours: 160, totalApprovedOvertime: 4, suppressedFraudOvertime: 0, pendingAuditOvertime: 1, grossSalary: 1000, pfDeduction: 100, esicDeduction: 10, professionalTax: 5, netSalary: 885 },
    invalid: { empCode: "E1", empName: "Asha", periodCode: "2026-10", totalRegularHours: 160, netSalary: 885 },
  },
  {
    name: "system integrity report", schema: systemIntegrityReportSchema,
    valid: {
      generatedAt: "2026-10-25T10:00:00", latencyMs: 120,
      hardwareFleet: { registered_devices: 1, device_list: ["TERM-01"], total_punches_ingested: 10, live_ingestion_active: true },
      aiTrustSummary: { total_anomalies_detected: 2, severity_breakdown: { high: 1, low: 1 }, anomaly_kinds: { CLOCK: 2 } },
      payrollRiskSummary: { shadow_biometric_pins: [], ghost_payroll_workers: [], quarantined_overtime_claims: 0, pending_imputation_shifts: 1, reconciliation_risk_level: "LOW" },
      activeLearningModel: { supervisor_decisions_recorded: 3, model_architecture: "xgboost", active_learning_trained: false },
      activeQuarantineAlerts: [],
    },
    invalid: { generatedAt: "2026-10-25T10:00:00", latencyMs: 120, hardwareFleet: { registered_devices: "1" } },
  },
  {
    name: "device dashboard", schema: deviceDashboardSchema,
    valid: { sn: "TERM-01", device_name: "Gate", device_location: "Plant", total_punches: 5, total_flags: 1, recent_flags: [{ id: 1, sn: "TERM-01", ts: 1700000000, kind: "CLOCK_JUMP", severity: "high", detail: "{}" }], recent_punches: [punch] },
    invalid: { sn: "TERM-01", device_name: "Gate", device_location: "Plant", total_punches: 5, total_flags: 1, recent_flags: [{ id: "1" }], recent_punches: [] },
  },
  {
    name: "ghost reconciliation", schema: ghostReconciliationSchema,
    valid: { shadowBiometricPins: ["9"], ghostEmployeeCodes: [], nonBiometricPunches: [punch], totalTerminalPunchesEvaluated: 40, riskLevel: "MEDIUM" },
    invalid: { shadowBiometricPins: "9", ghostEmployeeCodes: [], nonBiometricPunches: [], totalTerminalPunchesEvaluated: 40, riskLevel: "MEDIUM" },
  },
];

describe("contract schemas", () => {
  for (const { name, schema, valid, invalid } of cases) {
    it(`${name}: accepts a valid payload and keeps unknown fields`, () => {
      const result = schema.safeParse({ ...(valid as object), extraField: "kept" });
      expect(result.success).toBe(true);
      expect(result.success && result.data).toMatchObject({ extraField: "kept" });
    });

    it(`${name}: rejects an invalid payload`, () => {
      expect(schema.safeParse(invalid).success).toBe(false);
    });
  }

  it("reads missing nullable fields as null (timesheet)", () => {
    const result = timesheetSchema.safeParse(without(timesheet, ["firstIn", "lastOut", "imputedHours", "deviceSn"]));
    expect(result.success && result.data).toMatchObject({ firstIn: null, lastOut: null, imputedHours: null, deviceSn: null });
  });

  it("reads missing ml fields as null (overtime record)", () => {
    const result = overtimeRecordSchema.safeParse(without(overtime, ["mlAnomalyScore", "isMlAnomalous", "mlBaselineModel", "mlExplainability"]));
    expect(result.success && result.data).toMatchObject({ mlAnomalyScore: null, isMlAnomalous: null, mlBaselineModel: null, mlExplainability: null });
  });

  it("validates every row of a list", () => {
    expect(timesheetListSchema.safeParse([timesheet, { ...timesheet, totalHours: "x" }]).success).toBe(false);
    expect(timesheetListSchema.safeParse([timesheet, timesheet]).success).toBe(true);
    expect(timesheetListSchema.safeParse([]).success).toBe(true);
  });
});
