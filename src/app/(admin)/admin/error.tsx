"use client";
// src/app/(admin)/admin/error.tsx
// Polished error boundary for Admin dashboard & inventory

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, RotateCcw, ArrowLeft } from "lucide-react";

const AUTO_RECOVER_KEY = "admin_auto_recover_ts";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [isRecovering, setIsRecovering] = useState(false);

  useEffect(() => {
    console.error("Admin dashboard error caught by boundary:", error);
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
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "50vh",
        padding: "32px 16px",
        textAlign: "center",
      }}
    >
      <div
        className="card"
        style={{
          maxWidth: "400px",
          width: "100%",
          padding: "32px 24px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "16px",
          boxShadow: "0 10px 30px rgba(0, 0, 0, 0.06)",
        }}
      >
        <div
          style={{
            width: "52px",
            height: "52px",
            borderRadius: "50%",
            background: "rgba(255, 59, 48, 0.1)",
            border: "1px solid rgba(255, 59, 48, 0.2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--color-danger)",
          }}
        >
          <AlertCircle size={26} strokeWidth={2.2} />
        </div>

        <div>
          <h2
            style={{
              fontSize: "18px",
              fontWeight: 800,
              letterSpacing: "-0.02em",
              color: "var(--color-text-primary)",
              margin: 0,
            }}
          >
            {isRecovering ? "Refreshing page…" : "Unable to load dashboard"}
          </h2>
          <p
            style={{
              fontSize: "13px",
              color: "var(--color-text-muted)",
              marginTop: "6px",
              lineHeight: 1.5,
            }}
          >
            {isRecovering
              ? "Restoring your view right where you left off."
              : "The database connection is momentarily busy. Please try again."}
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center", marginTop: "8px" }}>
          <button
            type="button"
            onClick={() => {
              try {
                window.location.reload();
              } catch {
                reset();
              }
            }}
            className="btn-primary"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px 22px",
              fontSize: "13px",
              fontWeight: 700,
              borderRadius: "100px",
              cursor: "pointer",
            }}
          >
            <RotateCcw size={14} />
            <span>Try Again</span>
          </button>
          <Link
            href="/admin/inventory"
            className="btn-secondary"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px 20px",
              fontSize: "13px",
              fontWeight: 600,
              borderRadius: "100px",
            }}
          >
            <ArrowLeft size={14} />
            <span>Back to Inventory</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
