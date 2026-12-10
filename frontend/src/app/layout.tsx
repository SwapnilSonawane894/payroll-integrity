import type { Metadata, Viewport } from "next";
import { getPublicAppConfig } from "@/lib/config";
import { Providers } from "@/app/providers";
import "./globals.css";

// Configuration comes from the runtime environment, so never prerender at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payroll Integrity",
  description: "Attendance integrity and payroll review",
};

// viewport-fit=cover lets the mobile menu use env(safe-area-inset-bottom).
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const publicConfig = getPublicAppConfig();

  return (
    <html lang={publicConfig.locale}>
      <body>
        <Providers config={publicConfig}>{children}</Providers>
      </body>
    </html>
  );
}
