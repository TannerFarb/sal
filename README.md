# Sal (סל) — budget meal planner for Israeli supermarkets

**Live app: https://sal-il.github.io** — prices refresh every morning (GitHub Actions → GitHub Pages).

Pick a weekly budget, your stores, diet and kashrut level. Sal builds a 7-day meal plan
(Sunday → Shabbat) with recipes, a shopping list split by store, and a price comparison
across Israeli chains.

## Run it

No build step and nothing to install. Either open `index.html` in a browser, or serve the folder:

```
python -m http.server 5173
```

Then go to http://localhost:5173.

Tests (Node 18+):

```
node test/planner.test.js
```

## Features

- **Budget-aware optimizer.** Random restarts plus local search choose recipes that share
  ingredients, so you buy fewer packages. "Variety within budget" spends up to the budget on
  more different dishes. "Cheapest possible" cuts cost as far as it can.
- **Israeli stores:** Rami Levy, Osher Ad, Victory, Yochananof, Shufersal, Tiv Taam.
  It can buy each item at the cheapest of your stores, or put the whole basket in one store.
- **Kashrut:** none / kosher / mehadrin. It never mixes meat with dairy or meat with fish in a dish, and labels each dish
  בשרי / חלבי / פרווה. Non-kosher items (pork, shrimp) are only sold at Tiv Taam and only
  appear when kashrut is off.
- **Shabbat mode:** a Shabbat dinner on Friday night, a no-cook breakfast on Shabbat morning, a Shabbat lunch prepared in
  advance (cholent, cold salads), and challah added to the list.
- **Diets & allergies:** vegetarian, pescatarian, vegan, gluten-free, dairy-free; nuts, sesame,
  eggs, soy; plus "ingredients we don't eat".
- **"Already in my kitchen":** items you have at home are left off the bill.
- **Swap any meal.** Each alternative shows how much it changes the weekly total.
- **Shopping list:** shows real package sizes, how much will be left over, and which items have government-controlled prices (פיקוח).
  You can tick items off, copy the list, share it on WhatsApp, or print it.
- Your settings and the current plan are saved in the browser.
- **Hebrew interface by default** (right-to-left), with an English switch. Interface text is in
  `js/i18n.js` and the Hebrew cooking steps are in `js/recipes_he.js`.

When you change a JS or CSS file, raise the `?v=` number on its link in `index.html` so that
browsers load the new version instead of a cached copy.

## Project layout

| File | What it does |
|---|---|
| `backend/` | Price downloader (`chains.py`), ingredient matcher (`match.py`), `update_prices.py` |
| `data/prices.js` | Generated live prices that the app loads |
| `js/data.js` | Stores, ~60 products (Hebrew + English names, pack sizes, allergen and kashrut tags), ~37 recipes |
| `js/planner.js` | The engine: filtering, costing, optimizer, swaps. No DOM code, so it also runs in Node |
| `js/app.js` | The UI |
| `test/planner.test.js` | Tests for kashrut, diets, Shabbat, budget, pantry, single-store mode and swaps |

## Live prices

Real prices come from the chains' official price files. Under Israel's price-transparency law,
chains publish every branch's full price list (`PriceFull`) every day.

**Update prices:** double-click `update-prices.bat`, or run:

```
cd backend
python update_prices.py                 # every branch of every chain (~4 minutes, ~660 branches)
python update_prices.py --city ירושלים   # just one city (seconds)
python update_prices.py --report        # show which real product each ingredient matched (default branches)
```

This writes:
- `data/branches.js`: every city and branch that has a usable price file. Branches with fewer than
  45 of the 61 ingredients are left out, which drops pharmacies such as Shufersal BE, kiosks and
  small express shops.
- `data/prices/<chain>-<branch>.json`: matched prices for one branch, about 8 KB each and 5 MB in total.
- `data/prices.js`: prices for the default branches in `backend/config.json`, used on first load.

**City and branch picker:** users choose a city, and the app pre-selects the largest branch of each
chain there, measured by number of products. Users can switch to any other branch in that city. The app then
loads only those branches' price files. City names come from the official locality list on
data.gov.il, because the chains identify cities by government locality code. Loading branch files
needs the app to be served over http (as it will be when published), not opened as a local file.

| Chain | Where the files come from | Status |
|---|---|---|
| Shufersal | prices.shufersal.co.il | ✅ working |
| Rami Levy | url.publishedprices.co.il (user `RamiLevi`) | ✅ working |
| Carrefour (incl. former Yeinot Bitan / Mega) | prices.carrefour.co.il | ✅ working |
| Victory | laibcatalog.co.il | ❌ the portal currently lists no files |
| Osher Ad, Yochananof, Tiv Taam | publishedprices only has their branch lists now | ❌ need to find where they publish prices |

**How matching works** (`backend/match.py`): each ingredient has a rule, such as
"name starts with עגבניה, not cherry/canned/organic, sold by the kg". The matcher keeps products
with a sensible package size, rejects prices that are far off a reference price (the feeds have
data errors), and picks the lowest price per kg, liter or unit. The shopping list shows
which real product was picked. If a chain's file has no match for an ingredient, the price is
estimated from the other chains and marked *est.* in the app.

**Not included yet:** promotions (`PromoFull` files), club prices, and online-store prices.

`backend/` uses only the Python standard library. Downloads are cached in `backend/cache/`.

## Ideas for next steps

- Hebrew RTL interface (the data already has Hebrew names)
- Choose a city or branch, since prices and availability differ between branches
- Weekly promotions (מבצעים) from the PromoFull files
- Generate new recipes with an LLM, constrained to products in the catalog
- Online-order delivery fees, and a mobile app with React Native or a PWA
- Kashrut detail per product (hechsher authority, Badatz), and dishes that use leftovers
