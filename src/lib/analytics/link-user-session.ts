import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";

/**
 * Links all anonymous sessions and events to a user after signup/login.
 * Call this after successful authentication to connect pre-auth activity.
 */
export async function linkUserToAnonymousSession(
  userId: string,
  anonymousId: string | null,
): Promise<void> {
  if (!anonymousId) return;

  const admin = createServiceClient();

  try {
    // Update all sessions with this anonymous_id to link to user_id
    await admin
      .from("sessions")
      .update({ user_id: userId })
      .eq("anonymous_id", anonymousId)
      .is("user_id", null);

    // Update all analytics_events with this anonymous_id to link to user_id
    await admin
      .from("analytics_events")
      .update({ user_id: userId })
      .eq("anonymous_id", anonymousId)
      .is("user_id", null);
  } catch (error) {
    console.error("Failed to link user to anonymous session:", error);
  }
}
