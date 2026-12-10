import type { Payslip } from "@/lib/types";
import { formatCurrency, formatHours } from "@/lib/utils";
import { formatMoneyLoose, formatNumberLoose } from "@/features/shared/format";

/** Scrolls sideways inside .table-wrap. Fields the ERP leaves out or sends as null show "—". */
export function PayslipTable({ slips, locale, currency }: { slips: Payslip[]; locale: string; currency: string }) {
  return <div className="table-wrap"><table><thead><tr><th>Employee</th><th>Regular</th><th>Approved OT</th><th>Suppressed OT</th><th>Pending OT</th><th>Paid days</th><th>LOP days</th><th>Basic</th><th>HRA</th><th>Special</th><th>Overtime pay</th><th>Gross</th><th>PF</th><th>ESIC</th><th>Employer PF</th><th>Employer ESIC</th><th>Professional tax</th><th>Net</th></tr></thead><tbody>{slips.map((slip) => <tr key={`${slip.periodCode}-${slip.empCode}`}>
    <td>{slip.empName}<div className="mono muted">{slip.empCode}</div></td>
    <td>{formatHours(slip.totalRegularHours, locale)} h</td>
    <td>{formatHours(slip.totalApprovedOvertime, locale)} h</td>
    <td>{formatHours(slip.suppressedFraudOvertime, locale)} h</td>
    <td>{formatHours(slip.pendingAuditOvertime, locale)} h</td>
    <td>{formatNumberLoose(slip.paidDays, locale)}</td>
    <td>{formatNumberLoose(slip.lopDays, locale)}</td>
    <td>{formatMoneyLoose(slip.basicEarned, locale, currency)}</td>
    <td>{formatMoneyLoose(slip.hraEarned, locale, currency)}</td>
    <td>{formatMoneyLoose(slip.specialEarned, locale, currency)}</td>
    <td>{formatMoneyLoose(slip.overtimePay, locale, currency)}</td>
    <td>{formatCurrency(slip.grossSalary, locale, currency)}</td>
    <td>{formatCurrency(slip.pfDeduction, locale, currency)}</td>
    <td>{formatCurrency(slip.esicDeduction, locale, currency)}</td>
    <td>{formatMoneyLoose(slip.employerPf, locale, currency)}</td>
    <td>{formatMoneyLoose(slip.employerEsic, locale, currency)}</td>
    <td>{formatCurrency(slip.professionalTax, locale, currency)}</td>
    <td><strong>{formatCurrency(slip.netSalary, locale, currency)}</strong></td>
  </tr>)}</tbody></table></div>;
}
