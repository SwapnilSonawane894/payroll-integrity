"use client";

import {
  createContext,
  useContext,
  type ReactNode,
} from "react";
import type { PublicAppConfig } from "@/lib/config";
import { ToastProvider } from "@/components/ui/Toast";

const AppConfigContext = createContext<PublicAppConfig | null>(null);

export function Providers({
  config,
  children,
}: {
  config: PublicAppConfig;
  children: ReactNode;
}) {
  return (
    <AppConfigContext.Provider value={config}>
      <ToastProvider durationMs={config.toastDurationMs}>{children}</ToastProvider>
    </AppConfigContext.Provider>
  );
}

export function useAppConfig(): PublicAppConfig {
  const config = useContext(AppConfigContext);
  if (!config) throw new Error("App configuration provider is missing.");
  return config;
}
