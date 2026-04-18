/** Parsed @font-face entry from a listing page (URLs are absolute https). */
export type ListingFontSource = {
  family: string;
  url: string;
  weight?: string;
  style?: string;
};
