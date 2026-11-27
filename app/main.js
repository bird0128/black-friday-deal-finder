// DealVerdict — routing and rendering. Hash routes: "#/" is the list,
// "#/deal/<id>" is one deal's detail page. All filtering happens in the
// browser; nothing here talks to the network.

import { DEALS, CATEGORIES, STORES, REJECTED_DEALS } from "./data.js";
import { filterDeals, sortDeals, checkedAgo, checkedShort } from "./filters.js";
import { listHTML, detailHTML, esc } from "./views.js";

const state = { q: "", category: "All", store: "All", minPct: 0, sort: "best", signal: "all" };
let rejectedOpen = false;

const app = document.getElementById("app");
const toolbar = document.getElementById("toolbar");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search");
const categoryChips = document.getElementById("category-chips");
const storeSelect = document.getElementById("store-filter");
const discountSelect = document.getElementById("discount-filter");
const sortSelect = document.getElementById("sort");
const resetBtn = document.getElementById("reset-filters");
const sortHint = document.getElementById("sort-hint");
const tagline = document.getElementById("tagline");

// What the current sort order actually means, in one line — the default
// "Signal + discount" reads as jargon, so it gets a plain-English gloss.
const SORT_HINTS = {
  best: "Signal + discount: 90-day lows first, then real deals, then caution — biggest discount first in each group.",
  saved: "Most money saved: biggest dollar saving first.",
  price: "Lowest price: cheapest sale price first.",
  az: "Name A–Z: alphabetical by product name.",
};

function renderSortHint() {
  if (sortHint) sortHint.textContent = SORT_HINTS[state.sort] || SORT_HINTS.best;
}

// The header tagline carries the same live freshness as the cards: the
// absolute check time plus how long ago that was, from the viewer's clock.
function renderTagline() {
  if (!tagline) return;
  const checked = DEALS[0].checked;
  tagline.textContent =
    "US prices in USD · Checked " + checkedShort(checked) + " (" + checkedAgo(checked) +
    ") · Prices may have changed";
}

function filtersActive() {
  return state.q.trim() !== "" || state.category !== "All" || state.store !== "All" || state.minPct > 0 || state.signal !== "all";
}

function renderChips() {
  const cats = ["All", ...CATEGORIES];
  // Counts follow the current search/category/store/discount filters, but
  // never the signal filter itself: they answer "of the deals you are
  // looking at, how many would this capsule match?" — computed from the
  // live array, never written in by hand.
  const base = filterDeals(DEALS, { ...state, signal: "all" });
  const recordCount = base.filter((d) => d.verdict === "record").length;
  const cautionCount = base.filter((d) => d.verdict === "caution").length;
  const sigBtn = (key, label, count) =>
    '<button type="button" class="chip signal-chip' + (state.signal === key ? " active" : "") + '" data-signal="' + key + '" aria-pressed="' + (state.signal === key) + '">' +
    esc(label) + " (" + count + ")</button>";
  categoryChips.innerHTML = cats
    .map(
      (c) =>
        '<button type="button" class="chip' + (state.category === c ? " active" : "") + '" data-cat="' + esc(c) + '">' + esc(c) + "</button>",
    )
    .join("") +
    '<span class="chips-divider" aria-hidden="true"></span>' +
    sigBtn("record", "● 90-day low only", recordCount) +
    sigBtn("hide-caution", "● Hide Caution deals", cautionCount);
}

function renderStores() {
  storeSelect.innerHTML =
    '<option value="All">All stores</option>' +
    STORES.map((s) => '<option value="' + esc(s) + '"' + (state.store === s ? " selected" : "") + ">" + esc(s) + "</option>").join("");
}

function renderList() {
  window.__shotReady = false;
  toolbar.hidden = false;
  renderSortHint();
  // The signal capsules live in the toolbar, but their numbers follow the
  // list filters, so they are re-rendered with every list render.
  renderChips();
  const shown = sortDeals(filterDeals(DEALS, state), state.sort);
  app.innerHTML = listHTML(shown, DEALS, REJECTED_DEALS, filtersActive(), rejectedOpen);
  document.title = "DealVerdict — 28 verified Black Friday deals";
  const toggle = document.getElementById("rejected-toggle");
  if (toggle) {
    toggle.addEventListener("click", () => {
      rejectedOpen = !rejectedOpen;
      renderList();
    });
  }
  const noteToggle = document.getElementById("rejected-toggle-note");
  if (noteToggle) {
    noteToggle.addEventListener("click", () => {
      rejectedOpen = !rejectedOpen;
      renderList();
    });
  }
  window.__shotReady = true;
}

function renderDetail(id) {
  window.__shotReady = false;
  const deal = DEALS.find((d) => d.id === id);
  toolbar.hidden = true;
  if (!deal) {
    app.innerHTML = '<div class="empty"><p>That deal is not on the list.</p><p><a href="#/">Back to all deals</a></p></div>';
    document.title = "DealVerdict — deal not found";
  } else {
    app.innerHTML = detailHTML(deal, DEALS);
    document.title = "DealVerdict — " + deal.title;
  }
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

function route() {
  const hash = window.location.hash || "#/";
  const m = hash.match(/^#\/deal\/([A-Za-z0-9-]+)$/);
  if (m) renderDetail(m[1]);
  else renderList();
}

searchInput.addEventListener("input", () => {
  state.q = searchInput.value;
  renderList();
});

categoryChips.addEventListener("click", (e) => {
  const sig = e.target.closest("button[data-signal]");
  if (sig) {
    // The two signal capsules are one choice: tapping the active one turns
    // it off again, tapping the other switches to it.
    state.signal = state.signal === sig.dataset.signal ? "all" : sig.dataset.signal;
    renderChips();
    renderList();
    return;
  }
  const btn = e.target.closest("button[data-cat]");
  if (!btn) return;
  state.category = btn.dataset.cat;
  renderChips();
  renderList();
});

storeSelect.addEventListener("change", () => {
  state.store = storeSelect.value;
  renderList();
});

discountSelect.addEventListener("change", () => {
  state.minPct = Number(discountSelect.value);
  renderList();
});

sortSelect.addEventListener("change", () => {
  state.sort = sortSelect.value;
  renderSortHint();
  renderList();
});

window.addEventListener("hashchange", route);

// The toolbar is a search form: Enter in the search box must not reload.
searchForm.addEventListener("submit", (e) => e.preventDefault());

resetBtn.addEventListener("click", () => {
  state.q = "";
  state.category = "All";
  state.store = "All";
  state.minPct = 0;
  state.sort = "best";
  state.signal = "all";
  searchInput.value = "";
  discountSelect.value = "0";
  sortSelect.value = "best";
  renderSortHint();
  renderChips();
  renderStores();
  renderList();
});

renderChips();
renderStores();
renderSortHint();
renderTagline();
route();
