"use client";

import useSWR from "swr";
import { useAppConfig } from "@/app/providers";
import { apiGet } from "@/lib/apiClient";

export function useErpResource<T>(path: string | null) {
  const { pollIntervalMs } = useAppConfig();
  return useSWR<T>(path, (url: string) => apiGet<T>(url), {
    refreshInterval: pollIntervalMs,
    revalidateOnFocus: true,
    shouldRetryOnError: false,
  });
}
