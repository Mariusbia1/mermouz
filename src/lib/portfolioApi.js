import { isSupabaseConfigured, supabase } from "./supabase";
import { defaultSiteContent } from "../data/siteContent";
import { defaultTestimonials } from "../data/testimonials";

const VISITOR_KEY = "mermouz_visitor_id";
const SESSION_KEY = "mermouz_session_id";
const LOCAL_VISITS_KEY = "mermouz_local_visitors";
const IGNORE_TRACKING_KEY = "mermouz_ignore_tracking";

export function isOwnerTrackingIgnored() {
  try {
    return localStorage.getItem(IGNORE_TRACKING_KEY) === "1";
  } catch {
    return false;
  }
}

export function setOwnerTrackingIgnored(ignored) {
  try {
    localStorage.setItem(IGNORE_TRACKING_KEY, ignored ? "1" : "0");
  } catch {
    // Ignore les environnements sans localStorage.
  }
}

export function markAdminDevice() {
  try {
    if (localStorage.getItem(IGNORE_TRACKING_KEY) !== "0") {
      localStorage.setItem(IGNORE_TRACKING_KEY, "1");
    }
  } catch {
    // Ignore les environnements sans localStorage.
  }
}

async function shouldSkipTracking() {
  if (isOwnerTrackingIgnored()) return true;
  if (!isSupabaseConfigured) return false;
  try {
    const { data } = await supabase.auth.getSession();
    if (data?.session) {
      markAdminDevice();
      return true;
    }
  } catch {
    // Ne bloque pas le suivi public en cas d'erreur de lecture session.
  }
  return false;
}

function getVisitorId() {
  let visitorId = localStorage.getItem(VISITOR_KEY);
  if (!visitorId) {
    visitorId = crypto.randomUUID();
    localStorage.setItem(VISITOR_KEY, visitorId);
  }
  return visitorId;
}

function getSessionId() {
  let sessionId = sessionStorage.getItem(SESSION_KEY);
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, sessionId);
  }
  return sessionId;
}

function getDeviceInfo() {
  if (typeof navigator === "undefined" || typeof window === "undefined") {
    return { device_type: "Inconnu", browser: "Inconnu", screen_size: "" };
  }
  const ua = navigator.userAgent || "";
  const width = window.innerWidth || 0;
  const device_type =
    /tablet|ipad/i.test(ua) || (width >= 640 && width < 1024 && /mobile/i.test(ua))
      ? "Tablette"
      : /mobi|android|iphone/i.test(ua) || width < 640
        ? "Mobile"
        : "Ordinateur";

  let browser = "Autre";
  if (/edg/i.test(ua)) browser = "Edge";
  else if (/opr|opera/i.test(ua)) browser = "Opera";
  else if (/chrome|crios/i.test(ua)) browser = "Chrome";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua)) browser = "Safari";

  const screen_size = `${window.screen?.width || width}×${window.screen?.height || window.innerHeight || 0}`;
  return { device_type, browser, screen_size };
}

export async function recordVisitorEvent(
  eventType,
  eventLabel = "",
  metadata = {},
) {
  if (!isSupabaseConfigured) return;
  const pathname = window.location.pathname || "/";
  if (pathname.startsWith("/admin")) return;
  if (await shouldSkipTracking()) return;

  const visitorId = getVisitorId();
  const sessionId = getSessionId();
  await supabase.from("visitor_events").insert({
    visitor_id: visitorId,
    session_id: sessionId,
    event_type: eventType,
    event_label: eventLabel ? String(eventLabel).slice(0, 140) : null,
    page_path: pathname,
    metadata,
  });
}

export async function recordVisit(pathname) {
  if (pathname.startsWith("/admin")) return;
  if (await shouldSkipTracking()) return;
  const visitorId = getVisitorId();
  if (!isSupabaseConfigured) {
    const visitors = new Set(
      JSON.parse(localStorage.getItem(LOCAL_VISITS_KEY) || "[]"),
    );
    visitors.add(visitorId);
    localStorage.setItem(LOCAL_VISITS_KEY, JSON.stringify([...visitors]));
    return;
  }

  const sessionKey = `mermouz_visit_${pathname}`;
  const device = getDeviceInfo();
  if (!sessionStorage.getItem(sessionKey)) {
    const payload = {
      visitor_id: visitorId,
      page_path: pathname,
      referrer: document.referrer || null,
      ...device,
    };
    let { error } = await supabase.from("website_visits").insert(payload);
    // Fallback si les nouvelles colonnes n'ont pas encore été ajoutées dans Supabase
    if (error && error.message?.includes("column")) {
      const retry = await supabase.from("website_visits").insert({
        visitor_id: visitorId,
        page_path: pathname,
        referrer: document.referrer || null,
      });
      error = retry.error;
    }
    if (!error) sessionStorage.setItem(sessionKey, "recorded");
  }

  recordVisitorEvent("page_view", pathname, {
    referrer: document.referrer || null,
    ...device,
  }).catch(() => {});
}

export async function getAnalyticsArchive() {
  if (!isSupabaseConfigured) {
    return {
      archived_visitors: 0,
      archived_visits: 0,
      archived_actions: 0,
      last_reset_at: null,
    };
  }
  const { data } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "analytics_archive")
    .maybeSingle();
  const value = data?.value || {};
  return {
    archived_visitors: Number(value.archived_visitors || 0),
    archived_visits: Number(value.archived_visits || 0),
    archived_actions: Number(value.archived_actions || 0),
    last_reset_at: value.last_reset_at || null,
  };
}

export async function resetVisitorActivity() {
  const [liveStats, actionsCountResult, archive] = await Promise.all([
    supabase.rpc("get_public_visit_stats"),
    supabase
      .from("visitor_events")
      .select("id", { count: "exact", head: true })
      .neq("event_type", "page_view"),
    getAnalyticsArchive(),
  ]);

  const statsRow = Array.isArray(liveStats.data)
    ? liveStats.data[0]
    : liveStats.data;
  const currentVisitors = Number(statsRow?.unique_visitors || 0);
  const currentVisits = Number(statsRow?.total_visits || 0);
  const currentActions = Number(actionsCountResult.count || 0);

  // Supprime définitivement les lignes en base de données
  const [delEvents, delVisits] = await Promise.all([
    supabase.from("visitor_events").delete().gte("id", 0),
    supabase.from("website_visits").delete().gte("id", 0),
  ]);
  if (delVisits.error) throw delVisits.error;
  if (delEvents.error && !delEvents.error.message?.includes("does not exist")) {
    throw delEvents.error;
  }

  // Vérifie que la suppression a bien eu lieu (RLS peut renvoyer 0 erreur mais 0 ligne supprimée)
  const { count: remainingVisits } = await supabase
    .from("website_visits")
    .select("id", { count: "exact", head: true });
  if (currentVisits > 0 && Number(remainingVisits || 0) > 0) {
    throw new Error(
      "row-level security: suppression bloquée sur website_visits. Exécutez la politique DELETE dans Supabase SQL Editor.",
    );
  }

  const nextArchive = {
    archived_visitors: archive.archived_visitors + currentVisitors,
    archived_visits: archive.archived_visits + currentVisits,
    archived_actions: archive.archived_actions + currentActions,
    last_reset_at: new Date().toISOString(),
  };

  // Enregistre le cumul historique pour garder le total depuis le début
  const { error: archiveError } = await supabase.from("site_settings").upsert({
    key: "analytics_archive",
    value: nextArchive,
    updated_at: new Date().toISOString(),
  });
  if (archiveError) throw archiveError;

  return nextArchive;
}

export async function getVisitorActivity({ limit = 1000 } = {}) {
  const [visitsResult, eventsResult, contactsResult, archive] =
    await Promise.all([
      supabase
        .from("website_visits")
        .select("*")
        .order("visited_at", { ascending: false })
        .limit(limit),
      supabase
        .from("visitor_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit),
      supabase
        .from("contact_requests")
        .select("id, created_at, service_slug, status")
        .order("created_at", { ascending: false })
        .limit(limit),
      getAnalyticsArchive(),
    ]);

  if (visitsResult.error) throw visitsResult.error;
  return {
    visits: visitsResult.data || [],
    events: eventsResult.error ? [] : eventsResult.data || [],
    contacts: contactsResult.error ? [] : contactsResult.data || [],
    eventsTableMissing: Boolean(eventsResult.error),
    archive,
  };
}

export async function checkDatabaseHealth() {
  const tables = [
    { key: "projects", label: "Projets" },
    { key: "services", label: "Services" },
    { key: "contact_requests", label: "Demandes" },
    { key: "testimonials", label: "Témoignages" },
    { key: "site_settings", label: "Contenus du site" },
    { key: "website_visits", label: "Visites" },
    { key: "visitor_events", label: "Actions visiteurs" },
  ];

  const [checks, adminCheck] = await Promise.all([
    Promise.all(
      tables.map(async (table) => {
        const { error } = await supabase.from(table.key).select("*").limit(1);
        return {
          ...table,
          ok: !error,
          error: error?.message || "",
        };
      }),
    ),
    supabase.rpc("is_portfolio_admin"),
  ]);

  return {
    tables: checks,
    isAdmin: adminCheck.error ? null : Boolean(adminCheck.data),
    adminError: adminCheck.error?.message || "",
  };
}

export async function getVisitorStats() {
  if (!isSupabaseConfigured) {
    const visitors = JSON.parse(localStorage.getItem(LOCAL_VISITS_KEY) || "[]");
    return {
      visitors: visitors.length,
      visits: visitors.length,
      source: "local",
    };
  }

  const [{ data, error }, archive] = await Promise.all([
    supabase.rpc("get_public_visit_stats"),
    getAnalyticsArchive(),
  ]);
  if (error) throw error;
  const stats = Array.isArray(data) ? data[0] : data;
  const visitors = Number(stats?.unique_visitors || 0);
  const visits = Number(stats?.total_visits || 0);
  return {
    visitors,
    visits,
    allTimeVisitors: visitors + archive.archived_visitors,
    allTimeVisits: visits + archive.archived_visits,
    source: "supabase",
  };
}

export async function createContactRequest(payload) {
  if (!isSupabaseConfigured) {
    const current = JSON.parse(
      localStorage.getItem("mermouz_contact_requests") || "[]",
    );
    current.unshift({
      id: crypto.randomUUID(),
      ...payload,
      created_at: new Date().toISOString(),
    });
    localStorage.setItem("mermouz_contact_requests", JSON.stringify(current));
    return;
  }

  const { error } = await supabase.from("contact_requests").insert(payload);
  if (error) throw error;
  recordVisitorEvent(
    "form_submit",
    payload.service_slug || "Demande de contact",
  ).catch(() => {});
}

export async function getContactRequests() {
  const { data, error } = await supabase
    .from("contact_requests")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function updateContactStatus(id, status) {
  const { error } = await supabase
    .from("contact_requests")
    .update({ status })
    .eq("id", id);
  if (error) throw error;
}

export async function getProjects({ publishedOnly = false } = {}) {
  let query = supabase
    .from("projects")
    .select("*")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (publishedOnly) query = query.eq("status", "published");
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function reorderProjects(orderedIds) {
  const results = await Promise.all(
    orderedIds.map((id, index) =>
      supabase
        .from("projects")
        .update({ display_order: index + 1 })
        .eq("id", id),
    ),
  );
  const failed = results.find((result) => result.error);
  if (failed?.error) throw failed.error;
}

export async function saveProject(project) {
  const { id, ...values } = project;
  const query = id
    ? supabase.from("projects").update(values).eq("id", id)
    : supabase.from("projects").insert(values);
  const { data, error } = await query.select().single();
  if (error) throw error;
  return data;
}

export async function deleteProject(id) {
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) throw error;
}

export async function getServices({ activeOnly = false } = {}) {
  let query = supabase
    .from("services")
    .select("*")
    .order("display_order", { ascending: true });
  if (activeOnly) query = query.eq("is_active", true);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function saveService(service) {
  const { id, ...values } = service;
  const query = id
    ? supabase.from("services").update(values).eq("id", id)
    : supabase.from("services").insert(values);
  const { error } = await query;
  if (error) throw error;
}

export async function deleteService(id) {
  const { error } = await supabase.from("services").delete().eq("id", id);
  if (error) throw error;
}

export async function getSiteContent() {
  if (!isSupabaseConfigured) return defaultSiteContent;
  const { data, error } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "main")
    .maybeSingle();
  if (error) throw error;
  const stored = data?.value || {};
  const storedAbout = { ...(stored.about || {}) };
  if (
    storedAbout.opening?.startsWith(
      "Mon parcours a commencé par une curiosité simple",
    ) ||
    storedAbout.opening?.includes("installé à Abomey-Calavi au Bénin")
  ) {
    storedAbout.opening = defaultSiteContent.about.opening;
  }
  delete storedAbout.currentRole;
  delete storedAbout.freelance;
  delete storedAbout.approach;
  delete storedAbout.ambition;
  return {
    ...defaultSiteContent,
    ...stored,
    profile: {
      ...defaultSiteContent.profile,
      ...stored.profile,
      fullName:
        stored.profile?.fullName === "BIAOU Marius"
          ? "Marius BIAOU"
          : stored.profile?.fullName || defaultSiteContent.profile.fullName,
      photoUrl:
        stored.profile?.photoUrl &&
        !stored.profile.photoUrl.startsWith("/marius-")
          ? stored.profile.photoUrl
          : "",
    },
    social: { ...defaultSiteContent.social, ...stored.social },
    home: {
      ...defaultSiteContent.home,
      ...stored.home,
      ...(stored.home?.titleLine1 === "Je crée des sites web" ||
      stored.home?.titleLine2 === "rapide et conçu pour"
        ? {
            titleLine1: defaultSiteContent.home.titleLine1,
            titleLine2: defaultSiteContent.home.titleLine2,
            titleLine3: defaultSiteContent.home.titleLine3,
            titleAccent: defaultSiteContent.home.titleAccent,
            lead: defaultSiteContent.home.lead,
            description: defaultSiteContent.home.description,
          }
        : {}),
    },
    about: { ...defaultSiteContent.about, ...storedAbout },
    cv: {
      ...defaultSiteContent.cv,
      ...stored.cv,
      experiences: stored.cv?.experiences || defaultSiteContent.cv.experiences,
      education: stored.cv?.education || defaultSiteContent.cv.education,
      skills:
        !stored.cv?.skills?.length ||
        stored.cv.skills.some((skill) => skill.title === "Création web")
          ? defaultSiteContent.cv.skills
          : stored.cv.skills,
    },
  };
}

export async function saveSiteContent(value) {
  const { error } = await supabase.from("site_settings").upsert({
    key: "main",
    value,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

export async function uploadProfilePhoto(file) {
  const extension = file.name.split(".").pop() || "jpg";
  const path = `profile/profile-${Date.now()}.${extension}`;
  const { error } = await supabase.storage
    .from("portfolio-media")
    .upload(path, file, { upsert: true });
  if (error) throw error;
  return supabase.storage.from("portfolio-media").getPublicUrl(path).data
    .publicUrl;
}

export async function uploadProjectScreenshot(file) {
  if (!file?.type?.startsWith("image/")) {
    throw new Error("Le fichier sélectionné doit être une image.");
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("La capture ne doit pas dépasser 15 Mo.");
  }
  const optimizedFile = await optimizeImageForUpload(file);
  const extension = optimizedFile.name.split(".").pop() || "webp";
  const path = `projects/project-${Date.now()}.${extension}`;
  const { error } = await supabase.storage
    .from("portfolio-media")
    .upload(path, optimizedFile, {
      upsert: true,
      contentType: optimizedFile.type,
      cacheControl: "31536000",
    });
  if (error) throw error;
  return supabase.storage.from("portfolio-media").getPublicUrl(path).data
    .publicUrl;
}

async function optimizeImageForUpload(file) {
  if (file.type === "image/svg+xml" || file.size < 450 * 1024) return file;

  const imageUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Cette image est illisible."));
      element.src = imageUrl;
    });
    const maxWidth = 1800;
    const maxHeight = 1400;
    const ratio = Math.min(
      1,
      maxWidth / image.naturalWidth,
      maxHeight / image.naturalHeight,
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext("2d", { alpha: false });
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.84),
    );
    if (!blob) return file;
    const baseName = file.name.replace(/\.[^.]+$/, "") || "capture-projet";
    return new File([blob], `${baseName}.webp`, { type: "image/webp" });
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export async function getTestimonials({ publishedOnly = false } = {}) {
  if (!isSupabaseConfigured) {
    return defaultTestimonials.filter(
      (item) => !publishedOnly || item.is_published,
    );
  }
  let query = supabase
    .from("testimonials")
    .select("*")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (publishedOnly) query = query.eq("is_published", true);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function saveTestimonial(testimonial) {
  const { id, ...values } = testimonial;
  const query =
    id && !String(id).startsWith("demo-")
      ? supabase.from("testimonials").update(values).eq("id", id)
      : supabase.from("testimonials").insert(values);
  const { error } = await query;
  if (error) throw error;
}

export async function deleteTestimonial(id) {
  const { error } = await supabase.from("testimonials").delete().eq("id", id);
  if (error) throw error;
}

export async function uploadTestimonialScreenshot(file) {
  const extension = file.name.split(".").pop() || "jpg";
  const path = `testimonials/review-${Date.now()}.${extension}`;
  const { error } = await supabase.storage
    .from("portfolio-media")
    .upload(path, file, { upsert: true });
  if (error) throw error;
  return supabase.storage.from("portfolio-media").getPublicUrl(path).data
    .publicUrl;
}
