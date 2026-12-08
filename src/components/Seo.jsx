import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import {
  OG_IMAGE_ALT,
  SITE_NAME,
  SITE_ORIGIN,
  buildJsonLd,
  getRouteSeo,
} from "../data/seoRoutes";

function setMeta(selector, attributes) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement("meta");
    document.head.appendChild(element);
  }
  Object.entries(attributes).forEach(([name, value]) =>
    element.setAttribute(name, value),
  );
}

export default function Seo() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (pathname.startsWith("/admin")) {
      setMeta('meta[name="robots"]', {
        name: "robots",
        content: "noindex, nofollow",
      });
      document.title = "Administration | Marius BIAOU";
      return;
    }

    const configuredOrigin = import.meta.env.VITE_SITE_URL?.replace(/\/$/, "");
    const origin = configuredOrigin || SITE_ORIGIN;
    const metadata = getRouteSeo(pathname);
    const canonicalUrl = `${origin}${metadata.path === "/" ? "" : metadata.path}`;
    const imageUrl = `${origin}/og-image.png`;

    document.title = metadata.title;

    setMeta('meta[name="description"]', {
      name: "description",
      content: metadata.description,
    });
    setMeta('meta[name="keywords"]', {
      name: "keywords",
      content: metadata.keywords,
    });
    setMeta('meta[name="robots"]', {
      name: "robots",
      content: "index, follow, max-image-preview:large",
    });

    setMeta('meta[property="og:type"]', {
      property: "og:type",
      content: "website",
    });
    setMeta('meta[property="og:locale"]', {
      property: "og:locale",
      content: "fr_FR",
    });
    setMeta('meta[property="og:site_name"]', {
      property: "og:site_name",
      content: SITE_NAME,
    });
    setMeta('meta[property="og:title"]', {
      property: "og:title",
      content: metadata.title,
    });
    setMeta('meta[property="og:description"]', {
      property: "og:description",
      content: metadata.description,
    });
    setMeta('meta[property="og:url"]', {
      property: "og:url",
      content: canonicalUrl,
    });
    setMeta('meta[property="og:image"]', {
      property: "og:image",
      content: imageUrl,
    });
    setMeta('meta[property="og:image:width"]', {
      property: "og:image:width",
      content: "1200",
    });
    setMeta('meta[property="og:image:height"]', {
      property: "og:image:height",
      content: "630",
    });
    setMeta('meta[property="og:image:alt"]', {
      property: "og:image:alt",
      content: OG_IMAGE_ALT,
    });

    setMeta('meta[name="twitter:card"]', {
      name: "twitter:card",
      content: "summary_large_image",
    });
    setMeta('meta[name="twitter:title"]', {
      name: "twitter:title",
      content: metadata.title,
    });
    setMeta('meta[name="twitter:description"]', {
      name: "twitter:description",
      content: metadata.description,
    });
    setMeta('meta[name="twitter:image"]', {
      name: "twitter:image",
      content: imageUrl,
    });

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    let structuredData = document.head.querySelector("#portfolio-schema");
    if (!structuredData) {
      structuredData = document.createElement("script");
      structuredData.type = "application/ld+json";
      structuredData.id = "portfolio-schema";
      document.head.appendChild(structuredData);
    }
    structuredData.textContent = JSON.stringify(buildJsonLd(pathname, origin));
  }, [pathname]);

  return null;
}
