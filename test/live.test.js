// Tests that need real prices (data/prices.js, written by backend/update_prices.py).
// Run with: node test/live.test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = path.join(__dirname, '..');
if (!fs.existsSync(path.join(root, 'data', 'prices.js'))) {
  console.log('skipped: data/prices.js not found (run backend/update_prices.py first)');
  process.exit(0);
}
require(path.join(root, 'data', 'prices.js'));
require(path.join(root, 'js', 'data.js'));
require(path.join(root, 'js', 'planner.js'));
const { SAL, SAL_DATA } = globalThis;
const INFO = SAL_DATA.PRICE_INFO;

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('✓', name); }
function plan(over) { const r = SAL.optimize(Object.assign({}, SAL.DEFAULT_SETTINGS, over)); assert(!r.error, r.error); return r; }

test('shopping lines use the real product pack size and shelf price', () => {
  for (let i = 0; i < 3; i++) {
    const r = plan({ people: 4 + i * 2 });
    for (const l of r.pricing.lines) {
      const info = INFO[l.pid] && INFO[l.pid][l.store];
      if (!info || info.estimated || l.inPantry) continue;
      if (info.weighted) {
        assert(l.weighted, l.pid);
        assert(l.buyQty >= l.qty - 1e-9, l.pid);
        assert(Math.abs(l.cost - info.itemPrice * l.buyQty / 1000) < 0.01, l.pid);
      } else {
        assert.strictEqual(l.packSize, info.itemSize, l.pid);
        assert.strictEqual(l.packs, Math.ceil(l.qty / info.itemSize - 1e-9), l.pid);
        assert(Math.abs(l.cost - l.packs * info.itemPrice) < 0.01, l.pid);
      }
    }
  }
});

test('no pork or shrimp is invented at kosher chains when kashrut is off', () => {
  for (let i = 0; i < 5; i++) {
    const r = plan({ kosher: 'none' });
    assert(!r.slots.some(s => ['pork_chops', 'shrimp_pasta'].includes(s.recipe)));
  }
});

test('an estimated price is never chosen when another store has a real one', () => {
  const r = plan({ diet: 'vegetarian' });
  for (const l of r.pricing.lines) {
    if (!l.estimated) continue;
    const real = r.settings.stores.some(sid => INFO[l.pid][sid] && !INFO[l.pid][sid].estimated);
    assert(!real, `${l.pid} bought at ${l.store} on an estimate although a real price exists`);
  }
});

test('vegetarians and vegans get a Friday-night Shabbat dinner', () => {
  for (const diet of ['vegetarian', 'vegan']) {
    const r = plan({ diet, shabbat: true });
    const fri = r.slots.find(s => s.day === 5 && s.meal === 'dinner');
    assert.strictEqual(fri.note, 'shabbatDinner', diet);
    assert(SAL.RECIPE[fri.recipe].shabbatDinner, diet);
  }
});

test('Saturday dinner is a quick dish cooked after Shabbat', () => {
  const r = plan({ shabbat: true });
  const sat = r.slots.find(s => s.day === 6 && s.meal === 'dinner');
  assert.strictEqual(sat.note, 'motzeiShabbat');
  assert(SAL.RECIPE[sat.recipe].time <= 30);
});

test('two challot per Shabbat meal', () => {
  assert.strictEqual(plan({ shabbat: true }).needs.challah, 4);
  assert.strictEqual(plan({ shabbat: true, meals: { breakfast: true, lunch: false, dinner: true } }).needs.challah, 2);
  assert.strictEqual(plan({ shabbat: true, people: 10 }).needs.challah, 6);
});

test('produce is bought in whole pieces', () => {
  const r = plan({ people: 1, meals: { breakfast: false, lunch: false, dinner: true } });
  for (const l of r.pricing.lines) {
    const p = SAL.PRODUCT[l.pid];
    if (!l.weighted || !p.pc) continue;
    assert(Number.isInteger(l.pieces) && l.pieces >= 1, l.pid);
    assert(Math.abs(l.buyQty - Math.max(l.qty, l.pieces * p.pc)) < 1e-6, l.pid);
  }
});

test('stores are only split when it saves a meaningful amount', () => {
  for (const people of [1, 2, 4, 8]) {
    const r = plan({ people });
    const used = new Set(r.pricing.lines.filter(l => !l.inPantry).map(l => l.store));
    if (used.size < 2) continue;
    // A split is allowed when it saves enough, or when no single chain has real prices for everything.
    const pr = r.pricing;
    const best = Object.keys(pr.storeTotals).sort((a, b) =>
      (pr.storeTotals[a].missing - pr.storeTotals[b].missing) || (pr.storeTotals[a].total - pr.storeTotals[b].total))[0];
    assert(pr.storeTotals[best].missing > 0 || pr.splitSaving >= Math.max(20, r.total * 0.05), `people=${people}`);
  }
});

test('swap options that would break the repeat limit are flagged and listed last', () => {
  const r = plan({ maxRepeat: 1 });
  const alts = SAL.alternatives(r, 0);
  const firstOver = alts.findIndex(a => a.overRepeat);
  if (firstOver >= 0) assert(alts.slice(firstOver).every(a => a.overRepeat));
  for (const a of alts) assert.strictEqual(a.overRepeat, a.times > 1);
});

test('swap deltas match the new total exactly', () => {
  const r = plan({ people: 3 });
  for (const a of SAL.alternatives(r, 4).slice(0, 5)) {
    assert(Math.abs(SAL.replaceSlot(r, 4, a.recipe).total - r.total - a.delta) < 0.01);
  }
});

test('kosher plans avoid a meat lunch followed by a dairy dinner', () => {
  let bad = 0;
  for (let i = 0; i < 4; i++) {
    const r = plan({ kosher: 'kosher', lightDinner: true });
    for (let d = 0; d < 7; d++) {
      const l = r.slots.find(x => x.day === d && x.meal === 'lunch');
      const n = r.slots.find(x => x.day === d && x.meal === 'dinner');
      if (l && n && SAL.INFO[l.recipe].kosherType === 'meat' && SAL.INFO[n.recipe].kosherType === 'dairy') bad++;
    }
  }
  assert.strictEqual(bad, 0);
});

test('Shabbat-only dishes (cholent, hamin, kugel) never appear on weekdays', () => {
  for (let i = 0; i < 5; i++) {
    const r = plan({ shabbat: i % 2 === 0, style: 'cheapest' });
    for (const sl of r.slots) {
      if (SAL.RECIPE[sl.recipe].shabbatOnly) assert(sl.day === 6 && sl.meal === 'lunch', `${sl.recipe} on day ${sl.day}`);
    }
  }
});

test('the new ingredients have real prices at the default branches', () => {
  const missing = ['whole_chicken', 'ground_chicken', 'cottage', 'sweet_cream', 'peas_carrots', 'white_beans', 'split_peas', 'tomato_paste', 'thin_noodles', 'sugar']
    .filter(pid => !SAL_DATA.STORES.some(s => INFO[pid][s.id] && !INFO[pid][s.id].estimated));
  assert.deepStrictEqual(missing, []);
});

test('Shabbat plan is off by default', () => {
  assert.strictEqual(SAL.DEFAULT_SETTINGS.shabbat, false);
});

console.log(`\n${passed} live-price tests passed`);
