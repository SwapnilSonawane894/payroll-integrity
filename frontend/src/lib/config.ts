import "server-only";

export interface PublicAppConfig {
  locale: string;
  currency: string;
  timeZone: string;
  pollIntervalMs: number;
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

export function getServerConfig() {
  const sessionSecret = required("SESSION_SECRET");
  if (sessionSecret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters.");
  }

  const erpBaseUrl = new URL(required("ERP_BASE_URL"));
  if (erpBaseUrl.protocol !== "http:" && erpBaseUrl.protocol !== "https:") {
    throw new Error("ERP_BASE_URL must use HTTP or HTTPS.");
  }

  const siteOriginUrl = new URL(required("SITE_ORIGIN"));
  if (siteOriginUrl.protocol !== "http:" && siteOriginUrl.protocol !== "https:") {
    throw new Error("SITE_ORIGIN must use HTTP or HTTPS.");
  }

  return {
    erpBaseUrl: erpBaseUrl.toString().replace(/\/+$/, ""),
    sessionSecret,
    requestTimeoutMs: positiveInteger("ERP_REQUEST_TIMEOUT_MS"),
    siteOrigin: siteOriginUrl.origin,
  };
}

export interface LoginConfig {
  maxAttempts: number;
  windowSeconds: number;
}

export function getLoginConfig(): LoginConfig {
  return {
    maxAttempts: positiveInteger("LOGIN_MAX_ATTEMPTS"),
    windowSeconds: positiveInteger("LOGIN_WINDOW_SECONDS"),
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
  };
}

export interface SessionTimeoutConfig {
  idleTimeoutSeconds: number;
  absoluteTimeoutSeconds: number;
}

export function getSessionTimeoutConfig(): SessionTimeoutConfig {
  return {
    idleTimeoutSeconds: positiveInteger("SESSION_IDLE_TIMEOUT_SECONDS"),
    absoluteTimeoutSeconds: positiveInteger("SESSION_ABSOLUTE_TIMEOUT_SECONDS"),
  };
}
