import { useEffect, useState } from "react";
import { defaultSiteContent } from "../data/siteContent";
import { getSiteContent } from "../lib/portfolioApi";

const SITE_CONTENT_CACHE_KEY = "mermouz_site_content_cache";
let memoryCache = null;

function readInitialContent() {
  if (memoryCache) return memoryCache;
  try {
    const raw = localStorage.getItem(SITE_CONTENT_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        memoryCache = {
          ...defaultSiteContent,
          ...parsed,
          profile: { ...defaultSiteContent.profile, ...parsed.profile },
          social: { ...defaultSiteContent.social, ...parsed.social },
          home: { ...defaultSiteContent.home, ...parsed.home },
          about: { ...defaultSiteContent.about, ...parsed.about },
          cv: { ...defaultSiteContent.cv, ...parsed.cv },
        };
        return memoryCache;
      }
    }
  } catch {
    // Ignore un cache corrompu ou indisponible.
  }
  return defaultSiteContent;
}

function writeCache(nextContent) {
  memoryCache = nextContent;
  try {
    localStorage.setItem(SITE_CONTENT_CACHE_KEY, JSON.stringify(nextContent));
  } catch {
    // Ignore les limites de quota localStorage.
  }
}

export function useSiteContent() {
  const [content, setContent] = useState(readInitialContent);

  useEffect(() => {
    let active = true;
    getSiteContent()
      .then((fresh) => {
        if (!active) return;
        writeCache(fresh);
        if (fresh?.profile?.photoUrl) {
          const preload = new Image();
          preload.src = fresh.profile.photoUrl;
        }
        setContent(fresh);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return content;
}
