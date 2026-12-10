import "server-only";

export interface PublicAppConfig {
  locale: string;
  currency: string;
  timeZone: string;
  pollIntervalMs: number;
  /** Minimum gap between session "touch" pings. Optional so tests can omit it. */
  sessionTouchIntervalMs?: number;
  /** How long success toasts stay visible. Optional so tests can omit it. */
  toastDurationMs?: number;
}

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Required configuration is missing: ${name}`);
  return value;
}

function positiveInteger(name: string): number {
  const value = Number(required(name));
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }
  return value;
}

function httpUrl(name: string): URL {
  const url = new URL(required(name));
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`${name} must use HTTP or HTTPS.`);
  }
  return url;
}

export function getServerConfig() {
  const sessionSecret = required("SESSION_SECRET");
  if (sessionSecret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters.");
  }

  const erpBaseUrl = httpUrl("ERP_BASE_URL");
  const siteOrigin = httpUrl("SITE_ORIGIN");
  const sessionIdleTimeoutMs = positiveInteger("SESSION_IDLE_TIMEOUT_MS");
  const sessionAbsoluteTimeoutMs = positiveInteger("SESSION_ABSOLUTE_TIMEOUT_MS");
  if (sessionIdleTimeoutMs > sessionAbsoluteTimeoutMs) {
    throw new Error("SESSION_IDLE_TIMEOUT_MS must not exceed SESSION_ABSOLUTE_TIMEOUT_MS.");
  }

  return {
    erpBaseUrl: erpBaseUrl.toString().replace(/\/+$/, ""),
    sessionSecret,
    requestTimeoutMs: positiveInteger("ERP_REQUEST_TIMEOUT_MS"),
    siteOrigin: siteOrigin.origin,
    sessionIdleTimeoutMs,
    sessionAbsoluteTimeoutMs,
  };
}

export function getLoginThrottleConfig() {
  return {
    maxAttempts: positiveInteger("LOGIN_MAX_ATTEMPTS"),
    windowMs: positiveInteger("LOGIN_WINDOW_MS"),
    lockoutMs: positiveInteger("LOGIN_LOCKOUT_MS"),
  };
}

export function getPublicAppConfig(): PublicAppConfig {
  const locale = required("APP_LOCALE");
  const currency = required("APP_CURRENCY");
  const timeZone = required("SITE_TIMEZONE");
  try {
    new Intl.DateTimeFormat(locale, { timeZone });
    new Intl.NumberFormat(locale, { style: "currency", currency });
  } catch {
    throw new Error("APP_LOCALE, APP_CURRENCY, or SITE_TIMEZONE is invalid.");
  }
  return {
    locale,
    currency,
    timeZone,
    pollIntervalMs: positiveInteger("UI_POLL_INTERVAL_MS"),
    // Touch at most four times per idle window so an active user never idles out.
    sessionTouchIntervalMs: Math.floor(positiveInteger("SESSION_IDLE_TIMEOUT_MS") / 4),

    toastDurationMs: positiveInteger("UI_TOAST_DURATION_MS"),
  };
}
