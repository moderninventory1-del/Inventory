"use client";
// src/app/global-error.tsx
// Root-level error boundary with automatic one-shot in-place reload recovery

import { useEffect, useState } from "react";

const AUTO_RECOVER_KEY = "app_auto_recover_ts";

export default function RootGlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [isRecovering, setIsRecovering] = useState(false);

  useEffect(() => {
    console.error("Root global error:", error);
    try {
      const last = Number(sessionStorage.getItem(AUTO_RECOVER_KEY) || "0");
      if (!last || Date.now() - last > 10_000) {
        sessionStorage.setItem(AUTO_RECOVER_KEY, String(Date.now()));
        setIsRecovering(true);
        window.location.reload();
      }
    } catch {}
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          background: "#fbfbfd",
          color: "#111827",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100dvh",
          padding: "24px",
        }}
      >
        <div
          style={{
            maxWidth: "400px",
            width: "100%",
            background: "#ffffff",
            border: "1px solid rgba(0, 0, 0, 0.08)",
            borderRadius: "20px",
            padding: "32px 24px",
            textAlign: "center",
            boxShadow: "0 10px 30px rgba(0, 0, 0, 0.06)",
          }}
        >
          <h2 style={{ fontSize: "18px", fontWeight: 800, margin: "0 0 8px" }}>
            {isRecovering ? "Refreshing page…" : "Something went wrong"}
          </h2>
          <p style={{ fontSize: "13px", color: "#64748b", margin: "0 0 20px", lineHeight: 1.5 }}>
            {isRecovering
              ? "Restoring your view right where you left off."
              : "A momentary error occurred. Tap below to refresh in place."}
          </p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => {
                try {
                  window.location.reload();
                } catch {
                  reset();
                }
              }}
              style={{
                padding: "10px 22px",
                borderRadius: "100px",
                border: "none",
                background: "#2563eb",
                color: "#ffffff",
                fontWeight: 700,
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              Refresh Page
            </button>
            <a
              href="/"
              style={{
                padding: "10px 20px",
                borderRadius: "100px",
                border: "1px solid rgba(0, 0, 0, 0.12)",
                background: "#ffffff",
                color: "#374151",
                fontWeight: 600,
                fontSize: "13px",
                textDecoration: "none",
              }}
            >
              Go Home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
