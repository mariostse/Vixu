import { logEventClient } from "@/lib/analytics/log-event.client";
import type { PhotoroomEvent } from "@/lib/photoroom/types";

type PhotoroomProperties = Record<string, unknown>;

export function trackPhotoroom(
  event: PhotoroomEvent,
  properties: PhotoroomProperties = {},
): void {
  const projectId =
    typeof properties.project_id === "string" ? properties.project_id : undefined;

  logEventClient(event, properties, { projectId });
}

