/** Lightweight analytics hook — swap for PostHog / Vercel Analytics later. */

export function logEvent(
  name: string,
  payload?: Record<string, string | number | boolean | undefined>,
) {
  if (process.env.NODE_ENV === "development") {
    console.info("[analytics]", name, payload ?? {});
  }
}
