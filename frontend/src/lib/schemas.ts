import { z } from "zod";
import type {
  Absence, AuditDecision, AuditQueueItem, Device, DeviceCommand, DeviceDashboard, DeviceUserResponse, Employee, Flag, GhostReconciliation,
  OvertimeRecord, PayrollAdjustment, PayrollPeriod, Payslip, Punch, SystemIntegrityReport, Timesheet,
} from "@/lib/types";

/*
 * Response contracts for the ERP endpoints, derived from lib/types.ts and the Java DTOs
 * (TimesheetDTO, OvertimeRecordDTO, AuditQueueItemDTO, PayslipDTO, PunchDTO, GhostReconciliationDTO,
 * SystemIntegrityReportDTO). Every object is passthrough: extra fields from the ERP are kept, never an error.
 *
 * Nullable fields are the ones the UI already treats as optional (firstIn, lastOut, imputedHours, deviceSn,
 * resolutionNote, featureVectorJson, closedAt and the ml* fields). A missing key is read as null.
 * Everything else is required: a wrong type or a missing key raises CONTRACT_MISMATCH.
 */

const nullableString = z.string().nullable().default(null);
const nullableNumber = z.number().nullable().default(null);
const nullableBoolean = z.boolean().nullable().default(null);
const looseValue = z.union([z.number(), z.string()]).nullable().optional();

export const employeeSchema = z.object({
  id: z.number(), empCode: z.string(), fullName: z.string(), department: z.string(),
  // Salary profile: absent in older responses, null when not set.
  salaryMode: z.enum(["HOURLY", "MONTHLY"]).nullable().optional(),
  basicMonthly: z.number().nullable().optional(),
  hraMonthly: z.number().nullable().optional(),
  specialAllowanceMonthly: z.number().nullable().optional(),
  pfApplicable: z.boolean().nullable().optional(),
  esicApplicable: z.boolean().nullable().optional(),
}).passthrough();

export const deviceSchema = z.object({
  id: z.number(), sn: z.string(), name: z.string(), location: z.string(),
}).passthrough();

export const flagSchema = z.object({
  id: z.number(), sn: z.string(), ts: z.number(), kind: z.string(), severity: z.string(), detail: z.string(),
}).passthrough();

export const punchSchema = z.object({
  empCode: z.string(), empName: z.string(), devTime: z.string(), status: z.number(), channel: z.string(),
}).passthrough();

export const deviceDashboardSchema = z.object({
  sn: z.string(),
  device_name: z.string(),
  device_location: z.string(),
  total_punches: z.number(),
  total_flags: z.number(),
  recent_flags: z.array(flagSchema),
  recent_punches: z.array(punchSchema),
}).passthrough();

export const systemIntegrityReportSchema = z.object({
  generatedAt: z.string(),
  latencyMs: z.number(),
  hardwareFleet: z.object({
    registered_devices: z.number(),
    device_list: z.array(z.string()),
    total_punches_ingested: z.number(),
    live_ingestion_active: z.boolean(),
  }).passthrough(),
  aiTrustSummary: z.object({
    total_anomalies_detected: z.number(),
    severity_breakdown: z.record(z.string(), z.number()),
    anomaly_kinds: z.record(z.string(), z.number()),
  }).passthrough(),
  payrollRiskSummary: z.object({
    shadow_biometric_pins: z.array(z.string()),
    ghost_payroll_workers: z.array(z.string()),
    quarantined_overtime_claims: z.number(),
    pending_imputation_shifts: z.number(),
    reconciliation_risk_level: z.string(),
  }).passthrough(),
  activeLearningModel: z.object({
    supervisor_decisions_recorded: z.number(),
    model_architecture: z.string(),
    active_learning_trained: z.boolean(),
  }).passthrough(),
  activeQuarantineAlerts: z.array(z.string()),
}).passthrough();

export const auditQueueItemSchema = z.object({
  targetType: z.string(),
  targetId: z.string(),
  empCode: z.string(),
  empName: z.string(),
  shiftDate: z.string(),
  anomalyKind: z.string(),
  urgency: z.string(),
  featureSummary: z.string(),
  featureVectorJson: z.string(),
  uncertaintyScore: z.number(),
}).passthrough();

export const overtimeRecordSchema = z.object({
  empCode: z.string(),
  empName: z.string(),
  shiftDate: z.string(),
  totalHoursWorked: z.number(),
  regularHours: z.number(),
  overtimeHours: z.number(),
  deviceTrustState: z.string(),
  sensorFlagsCount: z.number(),
  overtimeStatus: z.string(),
  auditReason: z.string(),
  mlAnomalyScore: nullableNumber,
  isMlAnomalous: nullableBoolean,
  mlBaselineModel: nullableString,
  mlExplainability: z.record(z.string(), z.unknown()).nullable().default(null),
}).passthrough();

export const ghostReconciliationSchema = z.object({
  shadowBiometricPins: z.array(z.string()),
  ghostEmployeeCodes: z.array(z.string()),
  nonBiometricPunches: z.array(punchSchema),
  totalTerminalPunchesEvaluated: z.number(),
  riskLevel: z.string(),
}).passthrough();

export const auditDecisionSchema = z.object({
  id: z.number(),
  targetType: z.string(),
  targetId: z.string(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  supervisorId: z.string(),
  resolutionNote: nullableString,
  featureVectorJson: nullableString,
  decidedAt: z.string(),
}).passthrough();

export const timesheetSchema = z.object({
  empCode: z.string(),
  empName: z.string(),
  shiftDate: z.string(),
  firstIn: nullableString,
  lastOut: nullableString,
  totalHours: z.number(),
  missingOutPunch: z.boolean(),
  imputedHours: nullableNumber,
  attribution: z.string(),
  approvalStatus: z.string(),
  deviceSn: nullableString,
}).passthrough();

export const payrollPeriodSchema = z.object({
  id: z.number(),
  periodCode: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  status: z.string(),
  closedAt: nullableString,
}).passthrough();

export const payrollAdjustmentSchema = z.object({
  id: z.number(),
  payrollPeriodId: z.number(),
  empCode: z.string(),
  adjustmentVersion: z.number(),
  regularDeltaMinutes: z.number(),
  otDeltaMinutes: z.number(),
  reason: z.string(),
  createdAt: z.string(),
}).passthrough();

export const payslipSchema = z.object({
  empCode: z.string(),
  empName: z.string(),
  periodCode: z.string(),
  totalRegularHours: z.number(),
  totalApprovedOvertime: z.number(),
  suppressedFraudOvertime: z.number(),
  pendingAuditOvertime: z.number(),
  grossSalary: z.number(),
  pfDeduction: z.number(),
  esicDeduction: z.number(),
  professionalTax: z.number(),
  netSalary: z.number(),
  // Salary profile fields: absent in older responses; the backend may send numbers or numeric text.
  salaryMode: looseValue,
  paidDays: looseValue,
  lopDays: looseValue,
  basicEarned: looseValue,
  hraEarned: looseValue,
  specialEarned: looseValue,
  overtimePay: looseValue,
  employerPf: looseValue,
  employerEsic: looseValue,
}).passthrough();

export const employeeListSchema = z.array(employeeSchema);
export const deviceListSchema = z.array(deviceSchema);
export const auditQueueListSchema = z.array(auditQueueItemSchema);
export const overtimeRecordListSchema = z.array(overtimeRecordSchema);
export const auditDecisionListSchema = z.array(auditDecisionSchema);
export const timesheetListSchema = z.array(timesheetSchema);
export const payrollPeriodListSchema = z.array(payrollPeriodSchema);
export const payrollAdjustmentListSchema = z.array(payrollAdjustmentSchema);
export const payslipListSchema = z.array(payslipSchema);
export const absenceSchema = z.object({
  id: z.number(),
  empCode: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  type: z.string(),
  note: z.string().nullable().optional(),
}).passthrough();
export const absenceListSchema = z.array(absenceSchema);
export const deviceUserResponseSchema = z.object({
  id: z.number(), status: z.string(), command: z.string(),
}).passthrough();
export const deviceCommandSchema = z.object({
  id: z.number(),
  cmdString: z.string(),
  status: z.string(),
  createdTs: z.number(),
  executedTs: nullableNumber,
}).passthrough();
export const deviceCommandListSchema = z.array(deviceCommandSchema);

/** Compile-time guard: each schema's output must stay assignable to the matching type in lib/types.ts. */
type Assignable<Actual extends Expected, Expected> = Actual;
export type ContractChecks = [
  Assignable<z.output<typeof employeeSchema>, Employee>,
  Assignable<z.output<typeof deviceSchema>, Device>,
  Assignable<z.output<typeof flagSchema>, Flag>,
  Assignable<z.output<typeof punchSchema>, Punch>,
  Assignable<z.output<typeof deviceDashboardSchema>, DeviceDashboard>,
  Assignable<z.output<typeof systemIntegrityReportSchema>, SystemIntegrityReport>,
  Assignable<z.output<typeof auditQueueItemSchema>, AuditQueueItem>,
  Assignable<z.output<typeof overtimeRecordSchema>, OvertimeRecord>,
  Assignable<z.output<typeof ghostReconciliationSchema>, GhostReconciliation>,
  Assignable<z.output<typeof auditDecisionSchema>, AuditDecision>,
  Assignable<z.output<typeof timesheetSchema>, Timesheet>,
  Assignable<z.output<typeof payrollPeriodSchema>, PayrollPeriod>,
  Assignable<z.output<typeof payrollAdjustmentSchema>, PayrollAdjustment>,
  Assignable<z.output<typeof payslipSchema>, Payslip>,
];
export type AbsenceContractCheck = Assignable<z.output<typeof absenceSchema>, Absence>;
export type TerminalContractChecks = [
  Assignable<z.output<typeof deviceUserResponseSchema>, DeviceUserResponse>,
  Assignable<z.output<typeof deviceCommandSchema>, DeviceCommand>,
];
