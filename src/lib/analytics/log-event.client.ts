import { getOrCreateAnonymousId } from "./anonymous-id";

const CLIENT_EVENT_ENDPOINT = "/api/event";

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

  // Prefer keepalive fetch so normal interactions behave like standard requests.
  try {
    void fetch(CLIENT_EVENT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
      credentials: "same-origin",
      cache: "no-store",
    });
    return;
  } catch {
    // fall through
  }

  // Fallback for lifecycle-sensitive navigations / new tabs.
  try {
    if (typeof navigator !== "undefined" && "sendBeacon" in navigator) {
      const blob = new Blob([body], { type: "application/json" });
      navigator.sendBeacon(CLIENT_EVENT_ENDPOINT, blob);
    }
  } catch {
    // ignore
  }
}

export type { EventContext, EventProperties };

