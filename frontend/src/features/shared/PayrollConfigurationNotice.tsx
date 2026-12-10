const payrollNotice = "PF, ESIC, Professional Tax and the hourly rate are configuration placeholders pending accountant review.";

export function PayrollConfigurationNotice({ extra }: { extra?: string }) {
  return <div className="banner"><strong>Configuration notice:</strong> {payrollNotice}{extra && <> {extra}</>}</div>;
}
