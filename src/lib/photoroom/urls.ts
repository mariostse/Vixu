const PHOTOROOM_BASE = "https://www.photoroom.com";

export function buildPhotoroomUrl(campaign: string, content: string): string {
  const u = new URL(PHOTOROOM_BASE);
  u.searchParams.set("utm_source", "url2creative");
  u.searchParams.set("utm_medium", "tool");
  u.searchParams.set("utm_campaign", campaign);
  u.searchParams.set("utm_content", content);
  return u.toString();
}

export const PHOTOROOM_URLS = {
  extractReferral: buildPhotoroomUrl("image-enhancement", "extract-referral"),
  extractOptional: buildPhotoroomUrl("image-enhancement", "extract-optional"),
  exportTryFree: buildPhotoroomUrl("export-upsell", "try-free"),
  exportApi: buildPhotoroomUrl("export-upsell", "api-link"),
  /** Post-generation “What’s next?” checklist → Photoroom */
  whatsNextPhotoroom: buildPhotoroomUrl(
    "studio-completion",
    "whats-next-checklist",
  ),
  /** Scrape blocked by site bot protection */
  scrapeBlocked: buildPhotoroomUrl("scrape-blocked", "blocked-dialog"),
} as const;
