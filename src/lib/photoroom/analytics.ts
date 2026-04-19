import type { PhotoroomEvent } from "@/lib/photoroom/types";

/**
 * Photoroom Mode A analytics — never throws, never awaits.
 */
export function trackPhotoroom(
  event: PhotoroomEvent,
  properties: Record<string, unknown>,
): void {
  try {
    const payload = { event, ...properties };
    if (process.env.NODE_ENV === "development") {
      // eslint-disable-next-line no-console
      console.log("[Photoroom analytics]", payload);
      return;
    }
    const w = typeof window !== "undefined" ? window : undefined;
    const analytics = w && "analytics" in w ? (w as { analytics?: { track?: (e: string, p: unknown) => void } }).analytics : undefined;
    if (analytics?.track) {
      analytics.track(event, properties);
    } else {
      // eslint-disable-next-line no-console
      console.warn("[Photoroom analytics] no window.analytics.track", payload);
    }
  } catch {
    /* never throw */
  }
}
