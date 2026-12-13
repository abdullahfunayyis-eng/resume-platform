import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const base = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/*/dashboard", "/*/resumes", "/*/admin", "/*/settings", "/*/profile", "/*/dev/", "/*/ats$", "/*/ats/", "/*/cover-letters", "/*/applications", "/*/interview"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
