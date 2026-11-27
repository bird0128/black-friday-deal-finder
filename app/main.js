// DealVerdict — routing and rendering. Hash routes: "#/" is the list,
// "#/deal/<id>" is one deal's detail page. All filtering happens in the
// browser; nothing here talks to the network.

import { DEALS, CATEGORIES, STORES, REJECTED_DEALS } from "./data.js";
import { filterDeals, sortDeals } from "./filters.js";
import { listHTML, detailHTML, esc } from "./views.js";

const state = { q: "", category: "All", store: "All", minPct: 0, sort: "best" };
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

function filtersActive() {
  return state.q.trim() !== "" || state.category !== "All" || state.store !== "All" || state.minPct > 0;
}

function renderChips() {
  const cats = ["All", ...CATEGORIES];
  categoryChips.innerHTML = cats
    .map(
      (c) =>
        '<button type="button" class="chip' + (state.category === c ? " active" : "") + '" data-cat="' + esc(c) + '">' + esc(c) + "</button>",
    )
    .join("");
}

function renderStores() {
  storeSelect.innerHTML =
    '<option value="All">All stores</option>' +
    STORES.map((s) => '<option value="' + esc(s) + '"' + (state.store === s ? " selected" : "") + ">" + esc(s) + "</option>").join("");
}

function renderList() {
  window.__shotReady = false;
  toolbar.hidden = false;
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
  searchInput.value = "";
  discountSelect.value = "0";
  sortSelect.value = "best";
  renderChips();
  renderStores();
  renderList();
});

renderChips();
renderStores();
route();
