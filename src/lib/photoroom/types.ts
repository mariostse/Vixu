export type PhotoroomEvent =
  | "photoroom_panel_viewed"
  | "photoroom_referral_clicked"
  | "photoroom_paste_back_used"
  | "photoroom_upsell_viewed"
  | "photoroom_upsell_clicked"
  | "photoroom_upsell_dismissed";

export interface PhotoroomTouchpoint {
  id: string;
  location: string;
  url: string;
  campaign: string;
  content: string;
}
