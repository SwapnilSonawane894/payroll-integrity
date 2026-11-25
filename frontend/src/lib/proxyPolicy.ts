const ALLOWED_PREFIXES = new Set([
  "me",
  "devices",
  "employees",
  "timesheets",
  "overtime",
  "audit",
  "reconciliation",
  "dashboard",
  "payroll",
]);

export function isAllowedErpMethod(method: string): boolean {
  return method === "GET" || method === "POST";
}

export function isOriginAllowed(
  origin: string | null,
  host: string | null,
  allowedOrigin: string,
): boolean {
  if (origin) return origin === allowedOrigin;
  if (!host) return false;
  try {
    return host === new URL(allowedOrigin).host;
  } catch {
    return false;
  }
}

export function isAllowedErpPath(path: string): boolean {
  const segments = path.split("/").filter(Boolean);
  if (segments.length < 2 || segments[0] !== "api") return false;
  if (
    segments.some(
      (segment) =>
        segment === "." ||
        segment === ".." ||
        segment.includes("/") ||
        segment.includes("\\") ||
        /[\u0000-\u001f]/.test(segment),
    )
  ) {
    return false;
  }
  return ALLOWED_PREFIXES.has(segments[1]);
}
