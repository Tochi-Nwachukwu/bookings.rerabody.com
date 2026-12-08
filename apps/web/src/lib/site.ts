/** Public address of this site, used for absolute links (sitemap, social previews). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://bookings.rerabody.com").replace(
  /\/$/,
  "",
);

/** Logo shown in the site header. Replace public/logo.svg with the real logo. */
export const LOGO = { src: "/logo.svg", width: 220, height: 48 };
