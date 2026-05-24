"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { logEventClient } from "@/lib/analytics/log-event.client";

export function SessionTracker() {
  const tracked = useRef(false);
  const startTime = useRef<number>(0);
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    if (tracked.current) return;
    tracked.current = true;
    startTime.current = Date.now();

    // Track session start
    logEventClient("session_start", {
      landing_page: window.location.pathname,
      referrer: document.referrer || null,
      timestamp: Date.now(),
    });

    // Track time on page on unload
    const handleUnload = () => {
      const duration = Date.now() - startTime.current;
      logEventClient("time_on_page", {
        page: window.location.pathname,
        duration_ms: duration,
        duration_seconds: Math.floor(duration / 1000),
      });
    };

    window.addEventListener("beforeunload", handleUnload);

    // Periodic heartbeat every 30s for long sessions
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime.current;
      logEventClient("page_view", {
        page: window.location.pathname,
        elapsed_ms: elapsed,
      });
    }, 30000);

    return () => {
      window.removeEventListener("beforeunload", handleUnload);
      clearInterval(interval);
    };
  }, [pathname]);

  return null;
}
