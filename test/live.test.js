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
        assert(Math.abs(l.cost - info.itemPrice * l.qty / 1000) < 0.01, l.pid);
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

test('Shabbat plan is off by default', () => {
  assert.strictEqual(SAL.DEFAULT_SETTINGS.shabbat, false);
});

console.log(`\n${passed} live-price tests passed`);
