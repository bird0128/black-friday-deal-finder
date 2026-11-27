// DealVerdict — HTML generation for the list and the detail page.
// Every value that comes from data is escaped before it is inserted.
// Discount % and money saved are computed by filters.js, never stored.

import { pctOff, saved, money, labelFor, checkedShort, alsoAt, avgRealSaving } from "./filters.js";

export function esc(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// One small inline-SVG mark per category, drawn with plain shapes.
const ICONS = {
  Electronics: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z"/></svg>',
  Audio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13a8 8 0 0 1 16 0"/><rect x="2" y="13" width="4" height="7" rx="1.5"/><rect x="18" y="13" width="4" height="7" rx="1.5"/></svg>',
  "Smart Home": '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1v-9z"/></svg>',
  Kitchen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h11v4a5 5 0 0 1-10 0V3z"/><path d="M16 4h2a3 3 0 0 1 0 6h-2"/><path d="M8 12v8M12 12v8"/></svg>',
  Toys: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="4"/><rect x="3" y="13" width="8" height="8" rx="4"/></svg>',
};

export function iconFor(category) {
  return ICONS[category] || '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/></svg>';
}

// Three-tier signal badge. Colors are far apart on purpose:
// record = deep green, good = blue, caution = amber.
function verdictBadge(deal) {
  const lab = labelFor(deal);
  const cls = deal.verdict === "record" ? "badge-record" : deal.verdict === "good" ? "badge-good" : "badge-caution";
  return '<span class="badge ' + cls + '">' + esc(lab.tag) + "</span>";
}

// Where this deal's price sits on the 90-day scale, as linear positions.
// With a known 90-day low the scale runs min(low90, price) → max(usual, price)
// and marks three points (a record-low current price sits below the old low,
// so the scale starts at the current price). Without one it runs
// usual×0.8 → max(usual, price)×1.05 and marks only current and usual.
// Positions are percentages along the bar.
export function priceBarPoints(deal) {
  let lo;
  let hi;
  let points;
  if (deal.low90 != null) {
    lo = Math.min(deal.low90, deal.price);
    hi = Math.max(deal.usual, deal.price);
    points = [
      { key: "low", label: "90-day low", value: deal.low90 },
      { key: "current", label: "Current", value: deal.price },
      { key: "usual", label: "Usual (median)", value: deal.usual },
    ];
  } else {
    lo = deal.usual * 0.8;
    hi = Math.max(deal.usual, deal.price) * 1.05;
    points = [
      { key: "current", label: "Current", value: deal.price },
      { key: "usual", label: "Usual (median)", value: deal.usual },
    ];
  }
  if (hi <= lo) hi = lo + 1;
  return points.map((p) => ({
    ...p,
    pct: Math.min(100, Math.max(0, ((p.value - lo) / (hi - lo)) * 100)),
  }));
}

function alignClass(pct) {
  if (pct <= 12) return "align-left";
  if (pct >= 88) return "align-right";
  return "align-center";
}

export function priceBarHTML(deal, large) {
  const points = priceBarPoints(deal);
  const byKey = Object.fromEntries(points.map((p) => [p.key, p]));
  const dots = points
    .map(
      (p) =>
        '<span class="pbar-dot pbar-' + p.key + '" style="left:' + p.pct.toFixed(1) + '%" title="' +
        esc(p.label) + " " + esc(money(p.value)) + '"></span>',
    )
    .join("");
  // Labels sit on two rows so values at the same spot can never print on top
  // of each other: the current price above the track, the 90-day low and the
  // usual price below it. A record-low deal has current == low, so the two
  // used to collide on one row; now they cannot.
  const labelSpan = (p) =>
    '<span class="pbar-label ' + alignClass(p.pct) + '" style="left:' + p.pct.toFixed(1) + '%">' +
    esc(p.label) + " <strong>" + esc(money(p.value)) + "</strong></span>";
  const topLabels = byKey.current ? labelSpan(byKey.current) : "";
  let bottomLabels = "";
  const low = byKey.low;
  const usual = byKey.usual;
  if (low && usual) {
    if (Math.abs(low.pct - usual.pct) < 15) {
      const mid = (low.pct + usual.pct) / 2;
      bottomLabels =
        '<span class="pbar-label ' + alignClass(mid) + '" style="left:' + mid.toFixed(1) + '%">' +
        esc(low.label) + " <strong>" + esc(money(low.value)) + "</strong> · " +
        esc(usual.label) + " <strong>" + esc(money(usual.value)) + "</strong></span>";
    } else {
      bottomLabels = labelSpan(low) + labelSpan(usual);
    }
  } else if (usual) {
    bottomLabels = labelSpan(usual);
  }
  const scaleNote = deal.low90 != null
    ? "Scale: 90-day low to usual price"
    : "Scale: usual price ± range (no 90-day low on record)";
  return (
    '<div class="pbar' + (large ? " pbar-large" : "") + '">' +
    '<div class="pbar-labels pbar-labels-top">' + topLabels + "</div>" +
    '<div class="pbar-track">' + dots + "</div>" +
    '<div class="pbar-labels">' + bottomLabels + "</div>" +
    '<p class="pbar-scale">' + esc(scaleNote) + "</p>" +
    "</div>"
  );
}

export function cardHTML(deal, deals) {
  const pct = pctOff(deal);
  const lab = labelFor(deal);
  const others = alsoAt(deal, deals);
  const also = others.length
    ? '<p class="also">Also at ' + others.map((o) => esc(o.store) + " for " + money(o.price)).join(" · ") + "</p>"
    : "";
  return (
    '<article class="card">' +
    '<a class="card-link" href="#/deal/' + esc(deal.id) + '" aria-label="' + esc(deal.title) + " at " + esc(deal.store) + '">' +
    '<div class="card-art cat-' + esc(deal.category.toLowerCase().replace(/[^a-z]+/g, "-")) + '">' +
    '<span class="card-icon">' + iconFor(deal.category) + "</span>" +
    '<span class="card-cat">' + esc(deal.category) + "</span>" +
    '<span class="pct-badge">−' + pct + "%</span>" +
    "</div>" +
    '<div class="card-body">' +
    '<h3>' + esc(deal.title) + "</h3>" +
    '<p class="store">' + esc(deal.store) + "</p>" +
    '<p class="prices"><span class="price">' + money(deal.price) + '</span> <s class="was">' + money(deal.usual) + "</s></p>" +
    '<p class="save">' + money(saved(deal)) + " off</p>" +
    '<p class="label-line">' + verdictBadge(deal) + '<span class="label-note">' + esc(lab.note) + "</span></p>" +
    priceBarHTML(deal, false) +
    '<p class="usual-source">Usual: ' + esc(deal.usualSource) + "</p>" +
    also +
    '<p class="checked">Checked ' + esc(checkedShort(deal.checked)) + "</p>" +
    "</div></a>" +
    '<a class="store-btn" href="' + esc(deal.url) + '" target="_blank" rel="noopener">Go to ' + esc(deal.store) + " ↗</a>" +
    "</article>"
  );
}

// Site-wide stats bar. These are whole-site numbers and never change with
// the filters; the "Showing X of N" line below it does.
export function statsHTML(allDeals, rejectedCount) {
  const avg = Math.round(avgRealSaving(allDeals) * 100);
  return (
    '<section class="stats" aria-label="Site statistics">' +
    '<div class="stat"><span class="stat-num">' + allDeals.length + '</span><span class="stat-label">Verified deals</span></div>' +
    '<div class="stat"><span class="stat-num">' + avg + '%</span><span class="stat-label">Average real saving</span></div>' +
    '<div class="stat"><span class="stat-num">' + rejectedCount + '</span><span class="stat-label">Deals filtered out</span></div>' +
    "</section>" +
    '<p class="stats-note">We leave out deals we can\'t verify or that aren\'t real savings — ' +
    rejectedCount + " checked and rejected.</p>"
  );
}

export function listHTML(deals, allDeals, total, rejectedCount) {
  const stats = statsHTML(allDeals, rejectedCount);
  if (!deals.length) {
    return stats + '<p class="count">Showing 0 of ' + total + ' deals</p>' +
      '<div class="empty"><p>No deals match those filters.</p><p>Try a different search or clear a filter.</p></div>';
  }
  const cards = deals.map((d) => cardHTML(d, allDeals)).join("");
  return stats + '<p class="count">Showing ' + deals.length + " of " + total + ' deals</p><div class="grid">' + cards + "</div>";
}

export function detailHTML(deal, deals) {
  const pct = pctOff(deal);
  const lab = labelFor(deal);
  const others = alsoAt(deal, deals);
  const compare = others.length
    ? '<section class="detail-box"><h2>Same product at another store</h2><ul>' +
      others.map((o) => "<li><strong>" + esc(o.store) + "</strong> — " + money(o.price) + " (usual " + money(o.usual) + ", −" + pctOff(o) + "%) " +
        '<a href="#/deal/' + esc(o.id) + '">See this deal</a></li>').join("") +
      "</ul><p>Same product, different store — pick the one that suits you.</p></section>"
    : "";
  return (
    '<article class="detail">' +
    '<p class="crumb"><a href="#/">← All deals</a></p>' +
    "<h2>" + esc(deal.title) + "</h2>" +
    '<p class="store big-store">' + esc(deal.store) + " · " + esc(deal.category) + "</p>" +
    '<p class="prices big-prices"><span class="price">' + money(deal.price) + '</span> <s class="was">' + money(deal.usual) + "</s></p>" +
    '<p class="save big-save">You save ' + money(saved(deal)) + " (" + pct + "% off the usual price)</p>" +
    '<section class="detail-box evidence"><h2>Why this is a ' + esc(lab.tag.toLowerCase()) + "</h2>" +
    '<p class="label-line big-label">' + verdictBadge(deal) + '<span class="label-note">' + esc(lab.note) + "</span></p>" +
    priceBarHTML(deal, true) +
    '<p class="usual-source">Usual: ' + esc(deal.usualSource) + "</p>" +
    "</section>" +
    '<p class="blurb">' + esc(deal.blurb) + "</p>" +
    '<a class="store-btn big-btn" href="' + esc(deal.url) + '" target="_blank" rel="noopener">Go to ' + esc(deal.store) + " ↗</a>" +
    compare +
    '<section class="detail-box"><h2>Price check</h2>' +
    "<dl>" +
    "<dt>Checked</dt><dd>" + esc(checkedShort(deal.checked)) + "</dd>" +
    "<dt>Price source</dt><dd>" + esc(deal.source) + "</dd>" +
    "<dt>Sale price</dt><dd>" + money(deal.price) + "</dd>" +
    "<dt>Usual price</dt><dd>" + money(deal.usual) + "</dd>" +
    (deal.low90 != null ? "<dt>90-day low</dt><dd>" + money(deal.low90) + "</dd>" : "") +
    "</dl>" +
    "<p>Prices can change fast on Black Friday — always confirm the price on the store page before you buy.</p>" +
    "</section>" +
    "</article>"
  );
}
