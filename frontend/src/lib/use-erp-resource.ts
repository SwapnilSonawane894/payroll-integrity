"use client";

import useSWR from "swr";
import type { z } from "zod";
import { useAppConfig } from "@/app/providers";
import { apiGet, apiGetParsed } from "@/lib/apiClient";

/** Pass a schema from lib/schemas.ts to check the response shape; without one the behaviour is unchanged. */
export function useErpResource<T>(path: string | null, schema?: z.ZodTypeAny) {
  const { pollIntervalMs } = useAppConfig();
  return useSWR<T>(
    path,
    (url: string): Promise<T> => (schema ? (apiGetParsed(url, schema) as Promise<T>) : apiGet<T>(url)),
    {
      refreshInterval: pollIntervalMs,
      revalidateOnFocus: true,
      shouldRetryOnError: false,
    },
  );
}
