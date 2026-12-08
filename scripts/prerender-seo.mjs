import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  OG_IMAGE_ALT,
  SEO_ROUTES,
  SITE_NAME,
  SITE_ORIGIN,
  buildJsonLd,
} from "../src/data/seoRoutes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const baseHtmlPath = path.join(distDir, "index.html");

if (!fs.existsSync(baseHtmlPath)) {
  console.error("dist/index.html introuvable. Lancez vite build avant le pré-rendu.");
  process.exit(1);
}

const baseHtml = fs.readFileSync(baseHtmlPath, "utf8");
const origin = (process.env.VITE_SITE_URL || SITE_ORIGIN).replace(/\/$/, "");

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function replaceOrInjectTag(html, regex, replacement) {
  if (regex.test(html)) {
    return html.replace(regex, replacement);
  }
  return html.replace("</head>", `    ${replacement}\n  </head>`);
}

function buildStaticRootMarkup(routePath, route) {
  const summary = route.staticSummary;
  if (!summary) return "";

  const bulletsHtml =
    summary.bullets && summary.bullets.length > 0
      ? `<ul>${summary.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
      : "";

  const navLinks = [
    ["/", "Accueil"],
    ["/about", "À propos"],
    ["/services", "Services"],
    ["/works", "Projets"],
    ["/cv", "CV"],
    ["/contact", "Contact"],
  ]
    .map(
      ([href, label]) =>
        `<a href="${href}" style="color:#6b9dcf;margin-right:16px;text-decoration:none">${label}</a>`,
    )
    .join("");

  return `<div id="root"><main style="max-width:960px;margin:0 auto;padding:64px 24px;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;line-height:1.6"><nav aria-label="Navigation principale" style="margin-bottom:32px">${navLinks}</nav><h1 style="font-size:2rem;line-height:1.2;margin-bottom:16px;color:#f8fafc">${escapeHtml(summary.h1)}</h1><p style="font-size:1.1rem;color:#cbd5e1;margin-bottom:20px">${escapeHtml(summary.lead)}</p>${bulletsHtml}</main></div>`;
}

let generatedCount = 0;

for (const [routePath, route] of Object.entries(SEO_ROUTES)) {
  const canonicalUrl = `${origin}${routePath === "/" ? "" : routePath}`;
  const imageUrl = `${origin}/og-image.png`;
  const jsonLd = JSON.stringify(buildJsonLd(routePath, origin));

  let html = baseHtml;

  html = replaceOrInjectTag(
    html,
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(route.title)}</title>`,
  );
  html = replaceOrInjectTag(
    html,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
  );
  html = replaceOrInjectTag(
    html,
    /<meta\s+name="description"[\s\S]*?\/?>/i,
    `<meta name="description" content="${escapeHtml(route.description)}" />`,
  );
  html = replaceOrInjectTag(
    html,
    /<meta\s+name="keywords"[\s\S]*?\/?>/i,
    `<meta name="keywords" content="${escapeHtml(route.keywords)}" />`,
  );
  html = replaceOrInjectTag(
    html,
    /<meta\s+property="og:url"[\s\S]*?\/?>/i,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
  );
  html = replaceOrInjectTag(
    html,
    /<meta\s+property="og:title"[\s\S]*?\/?>/i,
    `<meta property="og:title" content="${escapeHtml(route.title)}" />`,
  );
  html = replaceOrInjectTag(
    html,
    /<meta\s+property="og:description"[\s\S]*?\/?>/i,
    `<meta property="og:description" content="${escapeHtml(route.description)}" />`,
  );
  html = replaceOrInjectTag(
    html,
    /<meta\s+property="og:site_name"[\s\S]*?\/?>/i,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
  );
  html = replaceOrInjectTag(
    html,
    /<meta\s+property="og:image"[\s\S]*?\/?>/i,
    `<meta property="og:image" content="${escapeHtml(imageUrl)}" />`,
  );
  html = replaceOrInjectTag(
    html,
    /<meta\s+property="og:image:alt"[\s\S]*?\/?>/i,
    `<meta property="og:image:alt" content="${escapeHtml(OG_IMAGE_ALT)}" />`,
  );
  html = replaceOrInjectTag(
    html,
    /<meta\s+name="twitter:title"[\s\S]*?\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(route.title)}" />`,
  );
  html = replaceOrInjectTag(
    html,
    /<meta\s+name="twitter:description"[\s\S]*?\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(route.description)}" />`,
  );
  html = replaceOrInjectTag(
    html,
    /<meta\s+name="twitter:image"[\s\S]*?\/?>/i,
    `<meta name="twitter:image" content="${escapeHtml(imageUrl)}" />`,
  );

  // Inject JSON-LD structured data
  const schemaTag = `<script type="application/ld+json" id="portfolio-schema">${jsonLd}</script>`;
  html = replaceOrInjectTag(
    html,
    /<script\s+type="application\/ld\+json"\s+id="portfolio-schema">[\s\S]*?<\/script>/i,
    schemaTag,
  );

  // Inject semantic prerendered HTML inside #root (replaced by React upon mount)
  const staticRoot = buildStaticRootMarkup(routePath, route);
  if (staticRoot) {
    html = html.replace(/<div id="root"><\/div>/i, staticRoot);
  }

  const targetFile =
    routePath === "/"
      ? baseHtmlPath
      : path.join(distDir, routePath.replace(/^\//, ""), "index.html");

  fs.mkdirSync(path.dirname(targetFile), { recursive: true });
  fs.writeFileSync(targetFile, html, "utf8");
  generatedCount += 1;
}

console.log(`✓ SEO prerender: ${generatedCount} pages HTML statiques générées dans dist/`);
