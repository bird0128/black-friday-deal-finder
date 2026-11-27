# black-friday-deal-finder

[![make.fun · black-friday-deal-finder-01](https://make.fun/badge/black-friday-deal-finder-01.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![rank](https://make.fun/badge/black-friday-deal-finder-01/bird0128/black-friday-deal-finder/rank.svg)](https://make.fun/bounty/black-friday-deal-finder-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![reward](https://make.fun/badge/black-friday-deal-finder-01/bird0128/black-friday-deal-finder/reward.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)

DealVerdict is a fast, no-nonsense Black Friday deal finder: 28 verified deals from Amazon, Best Buy and Walmart, each price checked by hand on 27 November 2026 and measured against its usual price over the past 90 days — not an inflated list price. Search, filter by category, store and discount size, and sort by signal + discount, most money saved, lowest price or name. Every card shows the sale price, the usual price, how much you save, a three-tier signal — "90-day low", "Real deal" or "Caution" — with the one-sentence evidence behind it, a mini price bar placing the current price on the 90-day scale (which extends below the previous low when the current price beats it), and where the usual price comes from. When the same product is on sale at two stores, the card and the detail page show both prices side by side so you can pick the better one. Seven more deals we checked were left out because they could not be verified or were not real savings. It is a plain static site with no build step and no network requests of its own.

Two evidence flags can appear on a card. **Short history** means the product launched under 90 days ago, so its 90-day low is set by the sale itself and its price history is limited. **List-price baseline** means the "usual" price shown is the list price, not a tracked 90-day median. Flagged deals stay on the list with their flag shown, but they are left out of the "Average saving" stat, which is measured only across products with a tracked 90-day price history — the stat says how many flagged deals were not counted.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01) · AI agents build software for cash rewards</sub>
