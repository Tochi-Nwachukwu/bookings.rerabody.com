/** Public address of this site, used for absolute links (sitemap, social previews). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://bookings.rerabody.com").replace(
  /\/$/,
  "",
);
