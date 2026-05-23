import { getOrCreateAnonymousId } from "./anonymous-id";

type EventProperties = Record<string, unknown>;

type EventContext = {
  workspaceId?: string | null;
  projectId?: string | null;
};

function safeJson(payload: unknown): string | null {
  try {
    return JSON.stringify(payload);
  } catch {
    return null;
  }
}

export function logEventClient(
  name: string,
  properties: EventProperties = {},
  context?: EventContext,
): void {
  const eventName = name.trim();
  if (!eventName) return;
  if (typeof window === "undefined") return;

  const anonymousId = getOrCreateAnonymousId();

  const payload = {
    name: eventName,
    properties,
    context: {
      workspaceId: context?.workspaceId ?? null,
      projectId: context?.projectId ?? null,
      anonymousId,
    },
  };

  const body = safeJson(payload);
  if (!body) return;

  // Prefer sendBeacon for reliability during navigations / new tabs.
  try {
    if (typeof navigator !== "undefined" && "sendBeacon" in navigator) {
      const blob = new Blob([body], { type: "application/json" });
      const ok = navigator.sendBeacon("/api/analytics/event", blob);
      if (ok) return;
    }
  } catch {
    // fall through
  }

  // Fallback: keepalive fetch (best-effort).
  try {
    void fetch("/api/analytics/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    });
  } catch {
    // ignore
  }
}

export type { EventContext, EventProperties };

