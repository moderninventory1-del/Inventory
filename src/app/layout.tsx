// src/app/layout.tsx
// Root layout — applies to all routes

import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "react-hot-toast";
import SessionProviderWrapper from "@/components/SessionProviderWrapper";
import PreventZoom from "@/components/shared/PreventZoom";
import ServiceWorkerRegister from "@/components/shared/ServiceWorkerRegister";
import { OfflineSyncProvider } from "@/components/shared/OfflineSyncProvider";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#2563eb",
};

export const metadata: Metadata = {
  title: {
    default: "Modern Electronics Inventory | TV Repair & Spare Parts",
    template: "%s | Modern Electronics Inventory",
  },
  description:
    "Browse the online TV spare parts inventory of Modern Electronics, a professional electronics repair business located in Chandigarh. Find high-quality motherboard and repair components.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Modern Electronics",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
      </head>
      <body>
        <PreventZoom />
        <ServiceWorkerRegister />
        <SessionProviderWrapper>
          <OfflineSyncProvider>{children}</OfflineSyncProvider>
          <Toaster
            position="top-right"
            toastOptions={{
              style: {
                background: "linear-gradient(145deg, #ffffff 0%, #f1f5fc 100%)",
                color: "var(--color-text-primary)",
                border: "1.5px solid rgba(255, 255, 255, 0.9)",
                borderRadius: "20px",
                fontSize: "13.5px",
                fontWeight: 600,
                boxShadow:
                  "8px 10px 22px rgba(148, 163, 184, 0.28), -4px -4px 12px rgba(255, 255, 255, 0.92), inset 2px 2px 5px rgba(255, 255, 255, 0.95)",
              },
              success: {
                iconTheme: {
                  primary: "var(--color-success)",
                  secondary: "var(--color-bg-card)",
                },
              },
              error: {
                iconTheme: {
                  primary: "var(--color-danger)",
                  secondary: "var(--color-bg-card)",
                },
              },
            }}
          />
        </SessionProviderWrapper>
      </body>
    </html>
  );
}
