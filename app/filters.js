// DealVerdict — pure deal logic: prices, discounts, verdicts, search/filter/sort.
// No DOM here, so every function is easy to test and reuse.
// Discounts are always measured against "usual" (the typical price over the
// past 90 days), never against an inflated list price.

// Discount % off the usual price, rounded to a whole number.
export function pctOff(deal) {
  if (!deal.usual || deal.usual <= 0) return 0;
  return Math.round((1 - deal.price / deal.usual) * 100);
}

// Money saved vs the usual price.
export function saved(deal) {
  return Math.max(0, deal.usual - deal.price);
}

export function money(n) {
  const v = Math.round(n * 100) / 100;
  return "$" + v.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
}

// Verdict order for the default sort: record first, then good, caution last.
const VERDICT_RANK = { record: 0, good: 1, caution: 2 };

export function verdictRank(deal) {
  return VERDICT_RANK[deal.verdict] ?? 2;
}

// The three-tier signal shown on every card. The tag is the short English
// label; the note is the one-sentence evidence from the data itself.
// The top tier is named for the 90-day window it is judged on: a "90-day
// low" means the price is at or below the lowest price seen in the past
// 90 days — never an all-time claim, which we do not track.
export function labelFor(deal) {
  if (deal.verdict === "record") return { tag: "90-day low", note: deal.verdictReason };
  if (deal.verdict === "good") return { tag: "Real deal", note: deal.verdictReason };
  return { tag: "Caution", note: deal.verdictReason };
}

// How long ago an ISO check time was, in short form ("25m ago", "2h ago",
// "3d ago"). Computed live at render time from the viewer's clock, so a
// price checked this morning honestly reads as hours old by the evening.
// `now` is injectable for tests; pass a Date or a millisecond timestamp.
export function checkedAgo(iso, now = Date.now()) {
  const mins = Math.max(0, Math.floor((new Date(now).getTime() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return mins + "m ago";
  const hours = Math.round(mins / 60);
  if (hours < 24) return hours + "h ago";
  return Math.round(hours / 24) + "d ago";
}

// Short "27 Nov 2026, 07:20 UTC" form of an ISO check time.
export function checkedShort(iso) {
  const d = new Date(iso);
  const day = String(d.getUTCDate()).padStart(2, "0");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return day + " " + months[d.getUTCMonth()] + " " + d.getUTCFullYear() + ", " + hh + ":" + mm + " UTC";
}

// Same product at another store: same group, different listing.
export function sameProduct(a, b) {
  return a.id !== b.id && a.group === b.group;
}

export function alsoAt(deal, deals) {
  return deals.filter((d) => sameProduct(deal, d));
}

// Mean real saving per unique product, as a fraction (e.g. 0.28), plus how
// many unique products were counted. Listings of the same product at
// different stores are one product: only the group's lowest verified price
// counts, once. Caution listings count too — they are real products in the
// view, and their small saving pulls the average down honestly.
// Flagged listings do NOT count: a Short-history or List-price-baseline
// deal has no tracked 90-day median, so its saving is not "vs the 90-day
// median" and must not enter an average that claims to be. `excluded` is
// how many flagged listings the input set held, so the stats bar can say
// so instead of silently dropping them.
export function groupSavingStats(deals) {
  let excluded = 0;
  const byGroup = new Map();
  for (const d of deals) {
    if (d.flag) { excluded++; continue; }
    const cur = byGroup.get(d.group);
    if (!cur || d.price < cur.price) byGroup.set(d.group, d);
  }
  const groups = [...byGroup.values()];
  if (!groups.length) return { groups: 0, avg: 0, excluded };
  const sum = groups.reduce((acc, d) => acc + (d.usual - d.price) / d.usual, 0);
  return { groups: groups.length, avg: sum / groups.length, excluded };
}

// Mean real saving per unique product (same as groupSavingStats().avg).
// Kept for callers that only need the number.
export function avgRealSaving(deals) {
  return groupSavingStats(deals).avg;
}

// The cheapest listing(s) of a group, and how much cheaper than the next
// price in the group. Null when the deal is not the cheapest, when the group
// has only one listing, or when every listing in the group costs the same
// (then no store beats another, so there is nothing to highlight).
export function bestPriceInfo(deal, deals) {
  const group = deals.filter((d) => d.group === deal.group);
  if (group.length < 2) return null;
  const min = Math.min(...group.map((d) => d.price));
  if (deal.price !== min) return null;
  const higher = group.map((d) => d.price).filter((p) => p > min);
  if (!higher.length) return null;
  const next = Math.min(...higher);
  const nextStore = group.find((d) => d.price === next).store;
  return { saving: next - min, nextStore };
}

export function filterDeals(deals, state) {
  const q = (state.q || "").trim().toLowerCase();
  return deals.filter((d) => {
    if (state.category && state.category !== "All" && d.category !== state.category) return false;
    if (state.store && state.store !== "All" && d.store !== state.store) return false;
    if (state.minPct && pctOff(d) < state.minPct) return false;
    if (state.signal === "record" && d.verdict !== "record") return false;
    if (state.signal === "hide-caution" && d.verdict === "caution") return false;
    if (q) {
      const hay = (d.title + " " + d.store + " " + d.category).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

// sort: "best" (verdict first — record, good, caution — then biggest % off),
// "saved" (most money saved), "price" (lowest price), "az" (name A–Z).
export function sortDeals(deals, sort) {
  const list = [...deals];
  if (sort === "saved") return list.sort((a, b) => saved(b) - saved(a) || pctOff(b) - pctOff(a));
  if (sort === "price") return list.sort((a, b) => a.price - b.price || pctOff(b) - pctOff(a));
  if (sort === "az") return list.sort((a, b) => a.title.localeCompare(b.title));
  return list.sort(
    (a, b) => verdictRank(a) - verdictRank(b) || pctOff(b) - pctOff(a) || saved(b) - saved(a),
  );
}
