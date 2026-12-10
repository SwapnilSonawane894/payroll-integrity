export type Role = "ADMIN" | "SUPERVISOR";
export type Decision = "APPROVED" | "REJECTED";
export type TrustState = "GREEN" | "AMBER" | "RED" | (string & {});
export type OvertimeStatus =
  | "TRUSTED_AUTO_APPROVED"
  | "AUDIT_REQUIRED"
  | "SUSPICIOUS_CLOCK_TAMPERING_HELD"
  | "UNUSUAL_DURATION_NEEDS_REVIEW"
  | "SUPERVISOR_RESOLVED"
  | "REJECTED"
  | (string & {});
export type ApprovalStatus =
  | "AUTO_APPROVED"
  | "IN_PROGRESS"
  | "PENDING_SUPERVISOR_APPROVAL"
  | "SUPERVISOR_RESOLVED"
  | "REJECTED"
  | (string & {});

export interface CurrentUser {
  username: string;
  roles: Role[];
}

export interface AuthSession extends CurrentUser {
  password: string;
  [key: string]: unknown;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details: string[];
}

export type SalaryMode = "HOURLY" | "MONTHLY";
/** Backend decimals may arrive as numbers or as numeric text. */
export type NumericOrText = number | string | null;

export interface Employee {
  id: number;
  empCode: string;
  fullName: string;
  department: string;
  salaryMode?: SalaryMode | null;
  basicMonthly?: number | null;
  hraMonthly?: number | null;
  specialAllowanceMonthly?: number | null;
  pfApplicable?: boolean | null;
  esicApplicable?: boolean | null;
}

export interface EmployeeInput {
  empCode: string;
  fullName: string;
  department: string;
  salaryMode?: SalaryMode;
  basicMonthly?: number | null;
  hraMonthly?: number | null;
  specialAllowanceMonthly?: number | null;
  pfApplicable?: boolean;
  esicApplicable?: boolean;
}

export interface Device {
  id: number;
  sn: string;
  name: string;
  location: string;
}

export interface DeviceInput {
  sn: string;
  name: string;
  location: string;
}

export interface Flag {
  id: number;
  sn: string;
  ts: number;
  kind: string;
  severity: string;
  detail: string;
}

export interface Punch {
  empCode: string;
  empName: string;
  devTime: string;
  status: number;
  channel: string;
}

export interface DeviceDashboard {
  sn: string;
  device_name: string;
  device_location: string;
  total_punches: number;
  total_flags: number;
  recent_flags: Flag[];
  recent_punches: Punch[];
}

export interface SystemIntegrityReport {
  generatedAt: string;
  latencyMs: number;
  hardwareFleet: {
    registered_devices: number;
    device_list: string[];
    total_punches_ingested: number;
    live_ingestion_active: boolean;
  };
  aiTrustSummary: {
    total_anomalies_detected: number;
    severity_breakdown: Record<string, number>;
    anomaly_kinds: Record<string, number>;
  };
  payrollRiskSummary: {
    shadow_biometric_pins: string[];
    ghost_payroll_workers: string[];
    quarantined_overtime_claims: number;
    pending_imputation_shifts: number;
    reconciliation_risk_level: string;
  };
  activeLearningModel: {
    supervisor_decisions_recorded: number;
    model_architecture: string;
    active_learning_trained: boolean;
  };
  activeQuarantineAlerts: string[];
}

export interface AuditQueueItem {
  targetType: string;
  targetId: string;
  empCode: string;
  empName: string;
  shiftDate: string;
  anomalyKind: string;
  urgency: string;
  featureSummary: string;
  featureVectorJson: string;
  uncertaintyScore: number;
}

export interface OvertimeRecord {
  empCode: string;
  empName: string;
  shiftDate: string;
  totalHoursWorked: number;
  regularHours: number;
  overtimeHours: number;
  deviceTrustState: TrustState;
  sensorFlagsCount: number;
  overtimeStatus: OvertimeStatus;
  auditReason: string;
  mlAnomalyScore: number | null;
  isMlAnomalous: boolean | null;
  mlBaselineModel: string | null;
  mlExplainability: Record<string, unknown> | null;
}

export interface GhostReconciliation {
  shadowBiometricPins: string[];
  ghostEmployeeCodes: string[];
  nonBiometricPunches: Punch[];
  totalTerminalPunchesEvaluated: number;
  riskLevel: string;
}

export interface AuditDecisionInput {
  targetType: "OVERTIME";
  targetId: string;
  decision: Decision;
  resolutionNote: string;
}

export interface AuditDecision {
  id: number;
  targetType: string;
  targetId: string;
  decision: Decision;
  supervisorId: string;
  resolutionNote: string | null;
  featureVectorJson: string | null;
  decidedAt: string;
}

export interface Timesheet {
  empCode: string;
  empName: string;
  shiftDate: string;
  firstIn: string | null;
  lastOut: string | null;
  totalHours: number;
  missingOutPunch: boolean;
  imputedHours: number | null;
  attribution: string;
  approvalStatus: ApprovalStatus;
  deviceSn: string | null;
}

export interface TimesheetResolutionInput {
  empCode: string;
  shiftDate: string;
  decision: Decision;
  approvedHours: number;
  resolutionNote: string;
}

export interface TimesheetResolutionResponse {
  status: string;
  resolvedEmpCode: string;
  shiftDate: string;
  approvedHours: number;
  decision: Decision;
  supervisor: string;
  approvalStatus: ApprovalStatus;
}

export interface PayrollPeriod {
  id: number;
  periodCode: string;
  startDate: string;
  endDate: string;
  status: "OPEN" | "CLOSED" | string;
  closedAt: string | null;
}

export interface PayrollPeriodInput {
  periodCode: string;
  startDate: string;
  endDate: string;
}

export interface PayrollAdjustment {
  id: number;
  payrollPeriodId: number;
  empCode: string;
  adjustmentVersion: number;
  regularDeltaMinutes: number;
  otDeltaMinutes: number;
  reason: string;
  createdAt: string;
}

export interface Payslip {
  empCode: string;
  empName: string;
  periodCode: string;
  totalRegularHours: number;
  totalApprovedOvertime: number;
  suppressedFraudOvertime: number;
  pendingAuditOvertime: number;
  grossSalary: number;
  pfDeduction: number;
  esicDeduction: number;
  professionalTax: number;
  netSalary: number;
  salaryMode?: NumericOrText;
  paidDays?: NumericOrText;
  lopDays?: NumericOrText;
  basicEarned?: NumericOrText;
  hraEarned?: NumericOrText;
  specialEarned?: NumericOrText;
  overtimePay?: NumericOrText;
  employerPf?: NumericOrText;
  employerEsic?: NumericOrText;
}
/** Absence kinds accepted by the ERP. Which ones are paid is a server setting, not something the UI knows. */
export type AbsenceType = "VACATION" | "MEDICAL" | "PERSONAL" | "OPERATIONAL_CLOSURE";

export interface Absence {
  id: number;
  empCode: string;
  startDate: string;
  endDate: string;
  type: AbsenceType | (string & {});
  note?: string | null;
}

export interface AbsenceInput {
  empCode: string;
  startDate: string;
  endDate: string;
  type: AbsenceType;
  note?: string;
}

/** Terminal commands. The ERP queues them; the terminal picks them up on its next heartbeat. */
export type DeviceUserMode = "USER" | "ENROLL_FP";

export interface DeviceUserInput {
  empCode: string;
  mode: DeviceUserMode;
}

export interface DeviceUserResponse {
  id: number;
  status: string;
  command: string;
}

export interface DeviceCommand {
  id: number;
  cmdString: string;
  /** Any string is accepted; the four known values get a label. */
  status: "PENDING" | "SENT" | "COMPLETED" | "FAILED" | (string & {});
  /** Epoch seconds. */
  createdTs: number;
  /** Epoch seconds; null when the ERP sends no execution time. */
  executedTs: number | null;
}
