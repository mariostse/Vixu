/**
 * Build ordered image URL candidates for compositing.
 * The scraper often has more usable URLs than `product_json.image_urls` alone.
 */
export function imageUrlsFromProductSnapshot(args: {
  hero_image_url: string | null | undefined;
  product_image_urls: (string | null | undefined)[] | null | undefined;
  variant_image_urls?: (string | null | undefined)[] | null | undefined;
  gallery_urls: unknown;
  gallery_json: unknown;
}): (string | null | undefined)[] {
  const fromGallery =
    (Array.isArray(args.gallery_urls) ? args.gallery_urls : null) ??
    (Array.isArray(args.gallery_json) ? args.gallery_json : null) ??
    [];
  const gallery = fromGallery.filter(
    (u): u is string => typeof u === "string" && u.trim().length > 0,
  );

  const variants = (args.variant_image_urls ?? []).filter(
    (u): u is string => typeof u === "string" && u.trim().length > 0,
  );

  return [
    args.hero_image_url,
    ...(args.product_image_urls ?? []),
    ...gallery.slice(0, 32),
    ...variants.slice(0, 24),
  ];
}
