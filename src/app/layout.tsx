import type { Metadata, Viewport } from "next";
import "./globals.css";
import { GuestStateProvider } from "@/components/client-state";
import { Shell } from "@/components/shell";

export const metadata: Metadata = {
  title: { default: "AEIA · AI Ecosystem Intelligence Atlas", template: "%s · AEIA" },
  description: "Learn the entire AI value chain — from materials and energy to semiconductors, computation, models, agents, applications and society.",
  applicationName: "AEIA by Applied Insight",
};
export const viewport: Viewport = { themeColor: "#0b1b33", width: "device-width", initialScale: 1 };

/** Prerendered pages are rebuilt at most this often (seconds), so a new database import reaches them without a rebuild. */
export const revalidate = 300;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <GuestStateProvider>
          <Shell>{children}</Shell>
        </GuestStateProvider>
      </body>
    </html>
  );
}
