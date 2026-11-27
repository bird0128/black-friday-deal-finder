// DealVerdict — HTML generation for the list and the detail page.
// Every value that comes from data is escaped before it is inserted.
// Discount % and money saved are computed by filters.js, never stored.

import { pctOff, saved, money, labelFor, checkedShort, checkedAgo, alsoAt, groupSavingStats, bestPriceInfo } from "./filters.js";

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
// and marks three points (a current price below the old low sits below it,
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
      // The stored low is the previous low in the window: when the current
      // price beats it, say so on the label — "90-day low" alone would read
      // as if $169 were still the low when the price is $149.
      { key: "low", label: deal.price < deal.low90 ? "Previous 90-day low" : "90-day low", value: deal.low90 },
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
  return {
    lo,
    hi,
    points: points.map((p) => ({
      ...p,
      pct: Math.min(100, Math.max(0, ((p.value - lo) / (hi - lo)) * 100)),
    })),
  };
}

function alignClass(pct) {
  if (pct <= 12) return "align-left";
  if (pct >= 88) return "align-right";
  return "align-center";
}

export function priceBarHTML(deal, large, showScale = true) {
  const { points, lo, hi } = priceBarPoints(deal);
  const byKey = Object.fromEntries(points.map((p) => [p.key, p]));
  const dots = points
    .map(
      (p) =>
        '<span class="pbar-dot pbar-' + p.key + '" style="left:' + p.pct.toFixed(1) + '%" title="' +
        esc(p.label) + " " + esc(money(p.value)) + '"></span>',
    )
    .join("");
  // Labels sit on three rows so values at the same spot can never print on
  // top of each other: the current price above the track, the 90-day low
  // under it, and the usual price on its own row below that. The low and
  // the usual used to share one row under the track, and on a narrow card
  // their labels ran together (v6: "Previous 90-day low $169" printed
  // into "Usual (median) $199" on the AirPods card). A deal at its 90-day
  // low has current == low, so the top row still never collides with the
  // row below it — each row holds exactly one label.
  const labelSpan = (p) =>
    '<span class="pbar-label ' + alignClass(p.pct) + '" style="left:' + p.pct.toFixed(1) + '%">' +
    esc(p.label) + " <strong>" + esc(money(p.value)) + "</strong></span>";
  const topLabels = byKey.current ? labelSpan(byKey.current) : "";
  const bottomRows = [];
  if (byKey.low) bottomRows.push(labelSpan(byKey.low));
  if (byKey.usual) bottomRows.push(labelSpan(byKey.usual));
  // When the current price sits below the previous 90-day low, the axis
  // starts at the current price (see priceBarPoints), so the note must say
  // so: "90-day low to usual price" would claim the scale starts at $169
  // while the $149 dot sits left of it.
  const scaleNote = deal.low90 != null
    ? deal.price < deal.low90
      ? "Scale: " + money(lo) + " to " + money(hi) + " — current price is below the previous 90-day low (" + money(deal.low90) + ")"
      : "Scale: 90-day low to usual price"
    : "Scale: usual price ± range (no 90-day low on record)";
  return (
    '<div class="pbar' + (large ? " pbar-large" : "") + '">' +
    '<div class="pbar-labels pbar-labels-top">' + topLabels + "</div>" +
    '<div class="pbar-track" role="meter" aria-label="Current price ' + esc(money(deal.price)) +
    " on a scale from " + esc(money(lo)) + " to " + esc(money(hi)) + '" aria-valuemin="' + lo +
    '" aria-valuemax="' + hi + '" aria-valuenow="' + deal.price + '">' + dots + "</div>" +
    bottomRows.map((r) => '<div class="pbar-labels">' + r + "</div>").join("") +
    (showScale ? '<p class="pbar-scale">' + esc(scaleNote) + "</p>" : "") +
    "</div>"
  );
}

// A per-deal caveat about the evidence itself: a short history (the deal
// is newer than the 90-day window) or a list-price baseline (the "usual"
// is the list price, not a tracked median). Shown on the card and in the
// detail evidence box; deals without one show nothing.
function flagHTML(deal) {
  if (!deal.flag) return "";
  return '<p class="flag-line"><span class="flag-chip">' + esc(deal.flag.label) + '</span> <span class="flag-note">' + esc(deal.flag.note) + "</span></p>";
}

// Buy button: a real product page gets "Buy at …"; a deal whose store
// link is only a search page is labelled honestly as a search entry.
function storeBtnLabel(deal) {
  return deal.productUrl ? "Buy at " + deal.store + " ↗" : "Search at " + deal.store + " ↗";
}

export function cardHTML(deal, deals) {
  const pct = pctOff(deal);
  const lab = labelFor(deal);
  const others = alsoAt(deal, deals);
  const also = others.length
    ? '<p class="also">Also at ' + others.map((o) => '<a href="#/deal/' + esc(o.id) + '">' + esc(o.store) + " for " + money(o.price) + "</a>").join(" · ") + "</p>"
    : "";
  const best = bestPriceInfo(deal, deals);
  // One line, always: the banner sits on top of the card, so a second line
  // pushes the whole row down and hides the bottom buttons in some views.
  const bestBadge = best
    ? '<p class="best-badge">★ Best store price · Beats ' + esc(best.nextStore) + " by " + money(best.saving) + "</p>"
    : "";
  return (
    '<article class="card">' +
    bestBadge +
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
    flagHTML(deal) +
    priceBarHTML(deal, false, false) +
    '<p class="usual-source">Usual: ' + esc(deal.usualSource) + "</p>" +
    "</div></a>" +
    '<div class="card-foot">' +
    also +
    '<p class="checked">Checked <strong>' + esc(checkedAgo(deal.checked)) + "</strong> · " + esc(checkedShort(deal.checked)) + "</p>" +
    '<div class="card-actions">' +
    '<a class="why-link" href="#/deal/' + esc(deal.id) + '">See why →</a>' +
    '<a class="store-btn" href="' + esc(deal.url) + '" target="_blank" rel="noopener noreferrer">' + esc(storeBtnLabel(deal)) + "</a>" +
    "</div>" +
    // A search entry opens a store search, not the product page — say so
    // right under the button, so "Search at …" is never mistaken for a
    // direct link.
    (deal.productUrl ? "" : '<p class="search-note">Search link — no direct product page found</p>') +
    "</div>" +
    "</article>"
  );
}

// Site-wide stats bar. When filters are active it shows the filtered set
// instead of the whole site, so the numbers move with the list below it.
export function statsHTML(shownDeals, allDeals, rejectedDeals, filtersActive, rejectedOpen) {
  const stats = groupSavingStats(filtersActive ? shownDeals : allDeals);
  const avg = Math.round(stats.avg * 100);
  // The average is measured only against tracked 90-day medians, so the
  // label says so — and when the current view holds flagged deals (short
  // history or list-price baseline) the note says how many were left out
  // of the average, instead of silently dropping them.
  const avgLabel = "Average saving across " + stats.groups + " unique product" + (stats.groups === 1 ? "" : "s") + " with 90-day price history";
  const avgSub = stats.excluded > 0
    ? "vs the 90-day median · " + stats.excluded + " flagged deal" + (stats.excluded === 1 ? "" : "s") + " not counted"
    : "vs the 90-day median, not list price";
  const firstNum = filtersActive ? shownDeals.length : allDeals.length;
  const firstLabel = filtersActive ? "Matching deals (of " + allDeals.length + ")" : "Verified deals";
  // Two representative rejected cases ride on the existing note line, so the
  // preview costs no extra height; the full list lives in the drawer below.
  const preview = rejectedDeals.slice(0, 2).map((r) => esc(r.title.split(" — ")[0]) + " (" + esc(r.tag.toLowerCase()) + ")").join(" · ");
  return (
    '<section class="stats" aria-label="Site statistics">' +
    '<div class="stat"><span class="stat-num">' + firstNum + '</span><span class="stat-label">' + esc(firstLabel) + "</span></div>" +
    '<div class="stat"><span class="stat-num">' + avg + '%</span><span class="stat-label">' + esc(avgLabel) + '</span><span class="stat-sub">' + esc(avgSub) + "</span></div>" +
    '<button type="button" class="stat stat-btn" id="rejected-toggle" aria-expanded="' + (rejectedOpen ? "true" : "false") + '" aria-controls="rejected-drawer">' +
    '<span class="stat-num">' + rejectedDeals.length + '</span><span class="stat-label">Deals filtered out</span>' +
    '<span class="stat-hint">' + (rejectedOpen ? "Hide the list ↑" : "Tap to see why ↓") + "</span></button>" +
    "</section>" +
    '<p class="stats-note">Left out: ' + rejectedDeals.length + " checked and rejected — e.g. " + preview +
    '. <button type="button" class="note-link" id="rejected-toggle-note">' + (rejectedOpen ? "Hide the list ↑" : "Show all " + rejectedDeals.length + " →") + "</button></p>" +
    (rejectedOpen ? rejectedDrawerHTML(rejectedDeals) : "")
  );
}

function rejectedDrawerHTML(rejectedDeals) {
  return (
    '<section class="rejected-drawer" id="rejected-drawer" aria-label="Deals we checked and left out">' +
    "<h2>Left out — deals we checked and rejected</h2>" +
    '<div class="rejected-grid">' +
    rejectedDeals.map((r) =>
      '<article class="rejected-item"><p class="rejected-title">' + esc(r.title) + '</p>' +
      '<p class="rejected-claimed">Claimed: ' + esc(r.claimed) + "</p>" +
      '<p class="rejected-reason">' + esc(r.reason) + "</p>" +
      '<p><span class="reject-tag">' + esc(r.tag) + "</span></p></article>").join("") +
    "</div>" +
    "<p>We only list a deal when we can check its usual price over the past 90 days. These seven failed that bar.</p>" +
    "</section>"
  );
}

export function listHTML(deals, allDeals, rejectedDeals, filtersActive, rejectedOpen) {
  const stats = statsHTML(deals, allDeals, rejectedDeals, filtersActive, rejectedOpen);
  if (!deals.length) {
    return stats + '<p class="count">Showing 0 of ' + allDeals.length + ' deals</p>' +
      '<div class="empty"><p>No deals match those filters.</p><p>Try a different search or clear a filter.</p></div>';
  }
  const cards = deals.map((d) => cardHTML(d, allDeals)).join("");
  return stats + '<p class="count">Showing ' + deals.length + " of " + allDeals.length + ' deals</p><div class="grid">' + cards + "</div>";
}

// Short source name for a price-history link, from its host. The link text
// names the page it points to; the "Usual:" sentence above it keeps the
// research basis for the number itself.
const HISTORY_LABELS = {
  "camelcamelcamel.com": "CamelCamelCamel price history",
  "www.techtimes.com": "TechTimes price history",
  "www.digitalcitizen.life": "Digital Citizen price tracking",
  "scoopdeals.com": "ScoopDeals 90-day price history",
  "pricehistory.app": "PriceHistory.app price history",
  "riverprice.com": "RiverPrice price history",
  "rrtechpulse.com": "RR Tech Pulse price history",
  "originalpricing.com": "Original Pricing price history",
};

function historyLabel(url) {
  try {
    return HISTORY_LABELS[new URL(url).hostname] || "Price history";
  } catch {
    return "Price history";
  }
}

export function detailHTML(deal, deals) {
  const pct = pctOff(deal);
  const lab = labelFor(deal);
  const others = alsoAt(deal, deals);
  // The verdict, worked out in the open: the arithmetic first, then the rule
  // it was judged by. Every number comes from this deal's own data.
  const diff = Math.max(0, deal.usual - deal.price);
  const pct1 = ((1 - deal.price / deal.usual) * 100).toFixed(1);
  let rule;
  if (deal.verdict === "record") {
    if (deal.low90 != null && deal.price < deal.low90) {
      rule = "90-day low: the current price is " + money(deal.low90 - deal.price) + " below the previous 90-day low (" + money(deal.low90) + ").";
    } else if (deal.low90 != null) {
      rule = "90-day low: the current price matches the lowest price seen in the past 90 days (" + money(deal.low90) + ").";
    } else {
      rule = "90-day low: the current price is at or below the lowest price we could confirm in the past 90 days.";
    }
  } else if (deal.verdict === "good") {
    rule = "Real deal: a genuine cut of " + pct + "% below the 90-day median — real money off, though not a new 90-day low.";
  } else {
    rule = "Caution: the saving vs the usual price is small, and the headline discount is mostly measured against an inflated list price.";
  }
  const formula =
    '<section class="detail-box"><h2>How we calculated this verdict</h2>' +
    "<p><strong>Current (" + money(deal.price) + ") vs 90-day median (" + money(deal.usual) + ") = −" + money(diff) + " (−" + pct1 + "%)</strong></p>" +
    "<p>" + esc(rule) + "</p>" +
    "</section>";
  // Every listing of the same product, cheapest first, so the comparison is
  // the whole group — not just "another store".
  const group = [deal, ...others].sort((a, b) => a.price - b.price);
  const compare = others.length
    ? '<section class="detail-box"><h2>Store comparison — same product</h2>' +
      '<table class="compare-table"><thead><tr><th>Store</th><th>Price</th><th>Usual</th><th>Off</th><th></th></tr></thead><tbody>' +
      group.map((o) => "<tr" + (o.id === deal.id ? ' class="compare-this"' : "") + "><td>" + esc(o.store) + (o.id === deal.id ? " (this deal)" : "") + "</td>" +
        "<td><strong>" + money(o.price) + "</strong></td><td>" + money(o.usual) + "</td><td>−" + pctOff(o) + "%</td><td>" +
        (o.id === deal.id ? "—" : '<a href="#/deal/' + esc(o.id) + '">See this deal</a>') + "</td></tr>").join("") +
      "</tbody></table><p>Same product, different store — pick the one that suits you.</p></section>"
    : "";
  const sourceCell = deal.sourceUrl
    ? '<a href="' + esc(deal.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(deal.source) + "</a>"
    : esc(deal.source);
  // The usual-price evidence gets its own labelled link. Deals with no
  // verifiable history page show only the deal coverage — never a made-up
  // link.
  const historyCell = deal.usualSourceUrl
    ? '<a href="' + esc(deal.usualSourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(historyLabel(deal.usualSourceUrl)) + "</a>"
    : null;
  return (
    '<article class="detail">' +
    '<p class="crumb"><a href="#/">← All deals</a></p>' +
    "<h2>" + esc(deal.title) + "</h2>" +
    '<p class="store big-store">' + esc(deal.store) + " · " + esc(deal.category) + "</p>" +
    '<p class="prices big-prices"><span class="price">' + money(deal.price) + '</span> <s class="was">' + money(deal.usual) + "</s></p>" +
    '<p class="save big-save">You save ' + money(saved(deal)) + " (" + pct + "% off the usual price)</p>" +
    '<section class="detail-box evidence"><h2>Why this is a ' + esc(lab.tag.toLowerCase()) + "</h2>" +
    '<p class="label-line big-label">' + verdictBadge(deal) + '<span class="label-note">' + esc(lab.note) + "</span></p>" +
    flagHTML(deal) +
    priceBarHTML(deal, true) +
    '<p class="usual-source">Usual: ' + esc(deal.usualSource) + "</p>" +
    "</section>" +
    '<p class="blurb">' + esc(deal.blurb) + "</p>" +
    '<a class="store-btn big-btn" href="' + esc(deal.url) + '" target="_blank" rel="noopener noreferrer">' + esc(storeBtnLabel(deal)) + "</a>" +
    (deal.productUrl ? "" : '<p class="search-note">This opens a store search — we could not verify a direct product page for this deal.</p>') +
    '<section class="detail-box"><h2>Price check</h2>' +
    "<dl>" +
    "<dt>Checked</dt><dd>" + esc(checkedShort(deal.checked)) + " (" + esc(checkedAgo(deal.checked)) + ")</dd>" +
    "<dt>Deal coverage</dt><dd>" + sourceCell + "</dd>" +
    (historyCell ? "<dt>Price history</dt><dd>" + historyCell + "</dd>" : "") +
    "<dt>Sale price</dt><dd>" + money(deal.price) + "</dd>" +
    "<dt>Usual price</dt><dd>" + money(deal.usual) + "</dd>" +
    (deal.low90 != null ? "<dt>" + (deal.price < deal.low90 ? "Previous 90-day low" : "90-day low") + "</dt><dd>" + money(deal.low90) + "</dd>" : "") +
    "</dl>" +
    "<p>Prices can change fast on Black Friday — always confirm the price on the store page before you buy.</p>" +
    "</section>" +
    formula +
    compare +
    "</article>"
  );
}
