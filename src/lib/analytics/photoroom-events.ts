import { logEvent } from "@/lib/analytics/log-event";
import type { PhotoroomEvent } from "@/lib/photoroom/types";

type PhotoroomProperties = Record<string, unknown>;

export function trackPhotoroom(
  event: PhotoroomEvent,
  properties: PhotoroomProperties = {},
): void {
  const projectId =
    typeof properties.project_id === "string" ? properties.project_id : undefined;

  void logEvent(event, properties, {
    projectId,
  });
}

