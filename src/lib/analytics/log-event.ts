import { createServiceClient } from "@/lib/supabase/admin";

type EventProperties = Record<string, unknown>;

type EventContext = {
  userId?: string | null;
  workspaceId?: string | null;
  projectId?: string | null;
};

async function persistEvent(
  name: string,
  properties: EventProperties,
  context?: EventContext,
): Promise<void> {
  try {
    const admin = createServiceClient();
    await admin.from("analytics_events").insert({
      event_name: name,
      user_id: context?.userId ?? null,
      workspace_id: context?.workspaceId ?? null,
      project_id: context?.projectId ?? null,
      properties,
    });
  } catch (error) {
    console.warn("[analytics] failed to persist event", {
      name,
      error,
    });
  }
}

export async function logEvent(
  name: string,
  properties: EventProperties = {},
  context?: EventContext,
): Promise<void> {
  const eventName = name.trim();
  if (!eventName) return;
  void persistEvent(eventName, properties, context);
}

export type { EventContext, EventProperties };

