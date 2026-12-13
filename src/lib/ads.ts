/**
 * Google AdSense settings (public IDs, not secrets). Ads stay OFF unless both are set:
 *   NEXT_PUBLIC_ADSENSE_CLIENT = ca-pub-XXXXXXXXXXXXXXXX
 *   NEXT_PUBLIC_ADSENSE_SLOT   = the numeric ID of one display ad unit
 * Ads are shown on public content pages only (home, templates, free check, guides);
 * never inside the signed-in app, where resume content lives. The CSP enforces this too.
 */
export function adsConfig(): { client: string; slot: string } | null {
  const client = adsClient();
  const slot = process.env.NEXT_PUBLIC_ADSENSE_SLOT ?? "";
  if (!client || !/^\d{6,20}$/.test(slot)) return null;
  return { client, slot };
}

/**
 * The publisher ID alone (before approval): enough for AdSense site verification
 * (meta tag + ads.txt) without loading any ad script or showing ads.
 */
export function adsClient(): string | null {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? "";
  return /^ca-pub-\d{10,20}$/.test(client) ? client : null;
}

/** Paths where ads (and the ad CSP) are allowed. Keep in sync with next.config.ts. */
export const AD_PATHS = ["", "/templates", "/ats-check", "/guides", "/guides/:slug"] as const;

/** Extra CSP sources Google's ad and consent scripts need (public pages only). */
export const AD_CSP = {
  script: "https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.gstatic.com https://*.adtrafficquality.google",
  frame: "https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google",
  connect: "https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google",
  img: "https:",
};
