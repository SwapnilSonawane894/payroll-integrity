import type { Metadata } from "next";
import { getPublicAppConfig, getServerConfig } from "@/lib/config";
import { Providers } from "@/app/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Payroll Integrity",
  description: "Attendance integrity and payroll review",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const serverConfig = getServerConfig();
  const publicConfig = getPublicAppConfig();
  void serverConfig;

  return (
    <html lang={publicConfig.locale}>
      <body>
        <Providers config={publicConfig}>{children}</Providers>
      </body>
    </html>
  );
}
