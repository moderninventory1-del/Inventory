"use client";
// src/components/shared/BackButton.tsx
// Native browser history back button to guarantee exact scroll and state restoration identical to mobile navigation

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

interface BackButtonProps {
  fallbackHref: string;
  label: string;
  className?: string;
  title?: string;
  style?: React.CSSProperties;
}

export default function BackButton({
  fallbackHref,
  label,
  className,
  title,
  style,
}: BackButtonProps) {
  const router = useRouter();

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (typeof window !== "undefined") {
<<<<<<< HEAD
      let hasSameOriginReferrer = true;
      try {
        if (document.referrer) {
          hasSameOriginReferrer =
            new URL(document.referrer).origin === window.location.origin;
        }
      } catch {
        hasSameOriginReferrer = false;
      }

      // Trigger native browser history traversal only if we have internal history
      if (window.history.length > 1 && hasSameOriginReferrer) {
        window.history.back();
        return;
      }
      // Fallback if accessed via direct URL or external link
=======
      // Trigger native browser history traversal (identical to mobile hardware/swipe back button)
      if (window.history.length > 1) {
        window.history.back();
        return;
      }
      // Fallback if accessed via direct URL
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
      router.push(fallbackHref);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={className}
      title={title || label}
      style={{
        cursor: "pointer",
        font: "inherit",
        ...style,
      }}
    >
      <ArrowLeft size={16} strokeWidth={2.4} />
      <span>{label}</span>
    </button>
  );
}
