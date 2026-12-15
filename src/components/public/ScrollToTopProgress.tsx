"use client";
// src/components/public/ScrollToTopProgress.tsx
// Premium Apple-style scroll-to-top button with circular scroll progress ring
// Positioned with clean clearance above mobile bottom navigation bar

<<<<<<< HEAD
import { useEffect, useRef, useState } from "react";
=======
import { useEffect, useState } from "react";
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";

interface ScrollToTopProgressProps {
  isAdmin?: boolean;
}

export default function ScrollToTopProgress({ isAdmin = false }: ScrollToTopProgressProps) {
  const pathname = usePathname();
<<<<<<< HEAD
  const [isVisible, setIsVisible] = useState(false);
  const progressCircleRef = useRef<SVGCircleElement | null>(null);
  const isVisibleRef = useRef(false);

  // SVG circular metrics
  const size = 44;
  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
=======
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a

  // Check if admin bottom nav is active on this route
  // (Hidden on item detail, edit, and restore pages)
  const hasBottomNav =
    isAdmin &&
    !(
      (pathname?.startsWith("/admin/inventory/") || pathname?.startsWith("/admin/item/")) &&
      pathname !== "/admin/inventory/new"
    );

  useEffect(() => {
<<<<<<< HEAD
    let rafId: number | null = null;

    const updateProgress = () => {
      rafId = null;
=======
    const handleScroll = () => {
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const scrollHeight =
        document.documentElement.scrollHeight -
        document.documentElement.clientHeight;

<<<<<<< HEAD
      if (scrollHeight > 0 && progressCircleRef.current) {
        const progress = Math.min(100, Math.max(0, (scrollTop / scrollHeight) * 100));
        progressCircleRef.current.style.strokeDashoffset = String(
          circumference - (progress / 100) * circumference
        );
      }

      const nextVisible = scrollTop > 180;
      if (nextVisible !== isVisibleRef.current) {
        isVisibleRef.current = nextVisible;
        setIsVisible(nextVisible);
      }
    };

    const handleScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(updateProgress);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    updateProgress();

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [circumference]);
=======
      if (scrollHeight > 0) {
        const progress = Math.min(100, Math.max(0, (scrollTop / scrollHeight) * 100));
        setScrollProgress(progress);
      }

      // Show button after scrolling down 180px
      setIsVisible(scrollTop > 180);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

<<<<<<< HEAD
=======
  // SVG circular metrics
  const size = 44;
  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (scrollProgress / 100) * circumference;

>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Scroll to top"
<<<<<<< HEAD
      title="Scroll to top"
=======
      title={`Scroll to top (${Math.round(scrollProgress)}% scrolled)`}
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
      className={`scroll-to-top-btn ${isVisible ? "visible" : ""} ${hasBottomNav ? "has-bottom-nav" : ""}`}
      style={{
        position: "fixed",
        bottom: "max(24px, env(safe-area-inset-bottom, 24px))",
        right: "20px",
        zIndex: 55,
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "50%",
        border: "none",
        background: "rgba(255, 255, 255, 0.92)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
        boxShadow: "0 4px 20px rgba(0, 0, 0, 0.12), 0 1px 4px rgba(0, 0, 0, 0.06)",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--color-text-primary)",
        padding: 0,
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? "scale(1) translateY(0)" : "scale(0.8) translateY(12px)",
        pointerEvents: isVisible ? "auto" : "none",
        transition: "opacity 240ms cubic-bezier(0.16, 1, 0.3, 1), transform 240ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 200ms ease",
        userSelect: "none",
      }}
    >
      {/* SVG Progress Ring */}
      <svg
        width={size}
        height={size}
        style={{
          position: "absolute",
          inset: 0,
          transform: "rotate(-90deg)",
        }}
      >
        {/* Background track circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="rgba(0, 0, 0, 0.07)"
          strokeWidth={strokeWidth}
        />
        {/* Dynamic progress circle */}
        <circle
<<<<<<< HEAD
          ref={progressCircleRef}
=======
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="var(--color-accent)"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
<<<<<<< HEAD
          strokeDashoffset={circumference}
=======
          strokeDashoffset={strokeDashoffset}
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
          strokeLinecap="round"
          style={{
            transition: "stroke-dashoffset 80ms linear",
          }}
        />
      </svg>

      {/* Up Arrow Icon */}
      <ArrowUp
        size={17}
        strokeWidth={2.4}
        color="var(--color-accent)"
        style={{
          position: "relative",
          zIndex: 2,
          transition: "transform 150ms cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        className="scroll-arrow-icon"
      />

      <style>{`
        .scroll-to-top-btn:hover {
          box-shadow: 0 6px 24px rgba(0, 113, 227, 0.22), 0 2px 6px rgba(0, 0, 0, 0.08) !important;
          transform: scale(1.06) !important;
        }

        .scroll-to-top-btn:hover .scroll-arrow-icon {
          transform: translateY(-2px);
        }

        .scroll-to-top-btn:active {
          transform: scale(0.92) !important;
        }

        /* Float cleanly above AdminBottomNav on mobile devices */
        @media (max-width: 767px) {
          .scroll-to-top-btn.has-bottom-nav {
            bottom: calc(88px + env(safe-area-inset-bottom, 12px)) !important;
          }
        }

        /* Natural position on desktop or pages without bottom nav */
        @media (min-width: 768px) {
          .scroll-to-top-btn.has-bottom-nav {
            bottom: max(24px, env(safe-area-inset-bottom, 24px)) !important;
          }
        }
      `}</style>
    </button>
  );
}
