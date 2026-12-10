/** Public address of this site, used for absolute links (sitemap, social previews). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://bookings.rerabody.com").replace(
  /\/$/,
  "",
);

/** Rera Beauté logo shown in the site header (dark version of the one on fadeerosbeauty.com). */
export const LOGO = { src: "/logo.png", width: 640, height: 218 };
