import "server-only";

import { getServerConfig } from "@/lib/config";

export function basicAuthorization(username: string, password: string): string {
  return `Basic ${Buffer.from(`${username}:${password}`, "utf8").toString("base64")}`;
}

export async function fetchErpAsUser(
  path: string,
  username: string,
  password: string,
  init: Omit<RequestInit, "headers" | "signal" | "cache"> = {},
): Promise<Response> {
  const { erpBaseUrl, requestTimeoutMs } = getServerConfig();
  return fetch(new URL(path, erpBaseUrl), {
    ...init,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      Authorization: basicAuthorization(username, password),
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    signal: AbortSignal.timeout(requestTimeoutMs),
  });
}
