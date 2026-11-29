import React, { useMemo, useState } from "react";
import {
  Eye,
  MessageSquareText,
  MousePointerClick,
  TrendingUp,
} from "lucide-react";

const METRICS = [
  { key: "impressions", label: "Impressions", color: "#6b9dcf" },
  { key: "clicks", label: "Clics", color: "#f3c969" },
  { key: "contacts", label: "Prises de contact", color: "#6ed79b" },
];

const BREAKDOWN_LABELS = {
  click_service: "Services",
  click_project: "Projets",
  click_cta: "Boutons Contact",
  click_whatsapp: "WhatsApp",
  click_email: "Email direct",
  download_cv: "CV",
  click_social: "Réseaux sociaux",
  open_testimonial: "Preuves d’avis",
};

function toDayKey(value) {
  const d = new Date(value);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatShortDay(date) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
  }).format(date);
}

function buildSmoothPath(points) {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const mx = (p0.x + p1.x) / 2;
    d += ` C ${mx} ${p0.y}, ${mx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export default function AnalyticsCharts({ visits, events, contacts }) {
  const [days, setDays] = useState(14);
  const [activeMetric, setActiveMetric] = useState("all");
  const [hoveredIndex, setHoveredIndex] = useState(null);

  const series = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const buckets = [];
    const map = new Map();

    for (let i = days - 1; i >= 0; i -= 1) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      const key = toDayKey(date);
      const bucket = {
        key,
        label: formatShortDay(date),
        impressions: 0,
        clicks: 0,
        contacts: 0,
      };
      buckets.push(bucket);
      map.set(key, bucket);
    }

    visits.forEach((visit) => {
      const bucket = map.get(toDayKey(visit.visited_at));
      if (bucket) bucket.impressions += 1;
    });

    const clickBreakdown = {};
    events.forEach((ev) => {
      if (ev.event_type === "page_view") return;
      const bucket = map.get(toDayKey(ev.created_at));
      if (!bucket) return;

      if (ev.event_type === "form_submit") {
        // Les formulaires sont déjà comptés via contact_requests ci-dessous
        return;
      }

      bucket.clicks += 1;
      clickBreakdown[ev.event_type] = (clickBreakdown[ev.event_type] || 0) + 1;

      if (
        ev.event_type === "click_whatsapp" ||
        ev.event_type === "click_email"
      ) {
        bucket.contacts += 1;
      }
    });

    contacts.forEach((contact) => {
      const bucket = map.get(toDayKey(contact.created_at));
      if (bucket) bucket.contacts += 1;
    });

    const totals = buckets.reduce(
      (acc, b) => ({
        impressions: acc.impressions + b.impressions,
        clicks: acc.clicks + b.clicks,
        contacts: acc.contacts + b.contacts,
      }),
      { impressions: 0, clicks: 0, contacts: 0 },
    );

    const breakdownList = Object.entries(clickBreakdown)
      .map(([type, count]) => ({
        type,
        label: BREAKDOWN_LABELS[type] || type,
        count,
      }))
      .sort((a, b) => b.count - a.count);

    return { buckets, totals, breakdownList };
  }, [visits, events, contacts, days]);

  const { buckets, totals, breakdownList } = series;
  const ctr = totals.impressions
    ? ((totals.clicks / totals.impressions) * 100).toFixed(1).replace(".", ",")
    : "0,0";
  const contactRate = totals.impressions
    ? ((totals.contacts / totals.impressions) * 100)
        .toFixed(1)
        .replace(".", ",")
    : "0,0";

  // Dimensions du graphique SVG
  const width = 760;
  const height = 240;
  const pad = { top: 20, right: 16, bottom: 30, left: 36 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const visibleMetrics =
    activeMetric === "all"
      ? METRICS
      : METRICS.filter((m) => m.key === activeMetric);

  const maxVal = Math.max(
    4,
    ...buckets.flatMap((b) => visibleMetrics.map((m) => b[m.key])),
  );
  const yTicks = [0, Math.round(maxVal / 2), maxVal];

  const stepX = buckets.length > 1 ? plotW / (buckets.length - 1) : plotW;
  const getX = (i) => pad.left + i * stepX;
  const getY = (val) => pad.top + plotH - (val / maxVal) * plotH;

  const maxBreakdown = Math.max(1, breakdownList[0]?.count || 1);
  const hovered = hoveredIndex !== null ? buckets[hoveredIndex] : null;

  return (
    <section className="admin-analytics-wrap">
      {/* Barre de résumé façon ComeUp */}
      <div className="admin-panel admin-chart-panel">
        <div className="admin-chart-head">
          <div>
            <span>PERFORMANCE DU SITE</span>
            <h2>Impressions, clics et prises de contact</h2>
          </div>
          <div className="admin-period-switch" role="group" aria-label="Période">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                className={days === d ? "active" : ""}
                onClick={() => {
                  setDays(d);
                  setHoveredIndex(null);
                }}
              >
                {d} jours
              </button>
            ))}
          </div>
        </div>

        {/* 3 cartes cliquables pour filtrer la courbe */}
        <div className="admin-comeup-kpis">
          <button
            type="button"
            className={`admin-comeup-kpi tone-blue ${activeMetric === "impressions" ? "selected" : ""}`}
            onClick={() =>
              setActiveMetric(
                activeMetric === "impressions" ? "all" : "impressions",
              )
            }
          >
            <span className="kpi-head">
              <Eye /> Impressions
            </span>
            <strong>{totals.impressions.toLocaleString("fr-FR")}</strong>
            <small>Pages affichées sur {days} jours</small>
          </button>

          <button
            type="button"
            className={`admin-comeup-kpi tone-gold ${activeMetric === "clicks" ? "selected" : ""}`}
            onClick={() =>
              setActiveMetric(activeMetric === "clicks" ? "all" : "clicks")
            }
          >
            <span className="kpi-head">
              <MousePointerClick /> Clics
            </span>
            <strong>{totals.clicks.toLocaleString("fr-FR")}</strong>
            <small>Taux de clic : {ctr} %</small>
          </button>

          <button
            type="button"
            className={`admin-comeup-kpi tone-green ${activeMetric === "contacts" ? "selected" : ""}`}
            onClick={() =>
              setActiveMetric(activeMetric === "contacts" ? "all" : "contacts")
            }
          >
            <span className="kpi-head">
              <MessageSquareText /> Prises de contact
            </span>
            <strong>{totals.contacts.toLocaleString("fr-FR")}</strong>
            <small>Conversion : {contactRate} %</small>
          </button>
        </div>

        {/* Légende / filtre */}
        <div className="admin-chart-legend">
          <button
            type="button"
            className={activeMetric === "all" ? "active" : ""}
            onClick={() => setActiveMetric("all")}
          >
            Toutes les courbes
          </button>
          {METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              className={activeMetric === m.key ? "active" : ""}
              onClick={() =>
                setActiveMetric(activeMetric === m.key ? "all" : m.key)
              }
            >
              <i style={{ background: m.color }} /> {m.label}
            </button>
          ))}
        </div>

        {/* Graphique SVG interactif */}
        <div
          className="admin-svg-chart"
          onMouseLeave={() => setHoveredIndex(null)}
        >
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Graphique d’évolution des impressions, clics et prises de contact"
          >
            <defs>
              {METRICS.map((m) => (
                <linearGradient
                  key={m.key}
                  id={`grad-${m.key}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={m.color} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={m.color} stopOpacity="0" />
                </linearGradient>
              ))}
            </defs>

            {/* Lignes de grille horizontales */}
            {yTicks.map((tick) => {
              const y = getY(tick);
              return (
                <g key={tick}>
                  <line
                    x1={pad.left}
                    x2={width - pad.right}
                    y1={y}
                    y2={y}
                    className="chart-grid-line"
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="chart-axis-text"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Courbes + aires */}
            {visibleMetrics.map((m) => {
              const pts = buckets.map((b, i) => ({
                x: getX(i),
                y: getY(b[m.key]),
              }));
              const linePath = buildSmoothPath(pts);
              const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${pad.top + plotH} L ${pts[0].x} ${pad.top + plotH} Z`;
              return (
                <g key={m.key}>
                  <path d={areaPath} fill={`url(#grad-${m.key})`} />
                  <path
                    d={linePath}
                    fill="none"
                    stroke={m.color}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </g>
              );
            })}

            {/* Repère vertical + points au survol */}
            {hoveredIndex !== null && (
              <g>
                <line
                  x1={getX(hoveredIndex)}
                  x2={getX(hoveredIndex)}
                  y1={pad.top}
                  y2={pad.top + plotH}
                  className="chart-crosshair"
                />
                {visibleMetrics.map((m) => (
                  <circle
                    key={m.key}
                    cx={getX(hoveredIndex)}
                    cy={getY(buckets[hoveredIndex][m.key])}
                    r="4.5"
                    fill={m.color}
                    stroke="#0b0f14"
                    strokeWidth="2"
                  />
                ))}
              </g>
            )}

            {/* Étiquettes de dates sur l'axe X */}
            {buckets.map((b, i) => {
              const stepLabel = days <= 7 ? 1 : days <= 14 ? 2 : 5;
              if (i % stepLabel !== 0 && i !== buckets.length - 1) return null;
              return (
                <text
                  key={b.key}
                  x={getX(i)}
                  y={height - 8}
                  textAnchor="middle"
                  className="chart-axis-text"
                >
                  {b.label}
                </text>
              );
            })}

            {/* Zones interactives par jour */}
            {buckets.map((b, i) => (
              <rect
                key={b.key}
                x={Math.max(pad.left, getX(i) - stepX / 2)}
                y={pad.top}
                width={stepX}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoveredIndex(i)}
              />
            ))}
          </svg>

          {hovered && (
            <div className="admin-chart-tooltip">
              <strong>{hovered.label}</strong>
              <span>
                <i style={{ background: "#6b9dcf" }} /> Impressions :{" "}
                <b>{hovered.impressions}</b>
              </span>
              <span>
                <i style={{ background: "#f3c969" }} /> Clics :{" "}
                <b>{hovered.clicks}</b>
              </span>
              <span>
                <i style={{ background: "#6ed79b" }} /> Prises de contact :{" "}
                <b>{hovered.contacts}</b>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Entonnoir de conversion + Répartition des clics */}
      <div className="admin-analytics-subgrid">
        <div className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <span>ENTONNOIR ({days} JOURS)</span>
              <h2>Du visiteur au contact</h2>
            </div>
            <TrendingUp className="admin-panel-icon" />
          </div>
          <div className="admin-funnel">
            {[
              {
                label: "Impressions",
                value: totals.impressions,
                pct: 100,
                color: "#6b9dcf",
              },
              {
                label: "Clics engagés",
                value: totals.clicks,
                pct: totals.impressions
                  ? Math.min(
                      100,
                      Math.round((totals.clicks / totals.impressions) * 100),
                    )
                  : 0,
                color: "#f3c969",
              },
              {
                label: "Prises de contact",
                value: totals.contacts,
                pct: totals.impressions
                  ? Math.min(
                      100,
                      Math.round((totals.contacts / totals.impressions) * 100),
                    )
                  : 0,
                color: "#6ed79b",
              },
            ].map((step) => (
              <div className="admin-funnel-row" key={step.label}>
                <div className="admin-funnel-top">
                  <span>{step.label}</span>
                  <strong>
                    {step.value} <small>({step.pct} %)</small>
                  </strong>
                </div>
                <div className="admin-bar-track">
                  <div
                    className="admin-bar-fill"
                    style={{
                      width: `${Math.max(step.value > 0 ? 4 : 0, step.pct)}%`,
                      background: step.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <span>DÉTAIL DES CLICS ({days} JOURS)</span>
              <h2>Ce qui attire le plus</h2>
            </div>
          </div>
          {breakdownList.length ? (
            <div className="admin-funnel">
              {breakdownList.slice(0, 5).map((item) => (
                <div className="admin-funnel-row" key={item.type}>
                  <div className="admin-funnel-top">
                    <span>{item.label}</span>
                    <strong>{item.count}</strong>
                  </div>
                  <div className="admin-bar-track">
                    <div
                      className="admin-bar-fill"
                      style={{
                        width: `${Math.round((item.count / maxBreakdown) * 100)}%`,
                        background: "#6b9dcf",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="admin-empty-text">
              Aucun clic enregistré sur les {days} derniers jours.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
