// Run with: node test/planner.test.js
require('../js/data.js');
require('../js/planner.js');
const assert = require('assert');
const SAL = globalThis.SAL;
const base = SAL.DEFAULT_SETTINGS;

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('✓', name); }
function plan(over) { const r = SAL.optimize(Object.assign({}, base, over)); assert(!r.error, r.error); return r; }
const tagsOf = r => r.slots.map(s => SAL.INFO[s.recipe].tags);

test('default kosher plan fills 21 meals within budget', () => {
  const r = plan({});
  assert.strictEqual(r.slots.length, 21);
  assert(r.total > 0 && r.total <= base.budget, 'total ' + r.total);
  assert(r.slots.every(s => SAL.INFO[s.recipe].kosherLevel >= 1));
  console.log('   total ₪' + r.total.toFixed(2));
});

test('kosher never includes pork/shrimp or meat+dairy', () => {
  for (let i = 0; i < 5; i++) {
    const r = plan({ kosher: 'kosher', stores: ['tivtaam', 'shufersal'] });
    assert(!r.slots.some(s => ['pork_chops', 'shrimp_pasta'].includes(s.recipe)));
  }
  for (const rid in SAL.RECIPE) {
    const t = SAL.INFO[rid].tags;
    if (t.has('meat') && t.has('dairy')) assert.strictEqual(SAL.INFO[rid].kosherLevel, 0);
  }
});

test('mehadrin excludes Rabbanut-only products (parmesan, soy sauce)', () => {
  const r = plan({ kosher: 'mehadrin' });
  assert(!r.slots.some(s => ['pasta_tomato', 'tofu_stirfry'].includes(s.recipe)));
});

test('vegan + gluten-free has no animal products or gluten', () => {
  const r = plan({ diet: 'vegan', glutenFree: true, shabbat: false });
  for (const t of tagsOf(r)) for (const x of ['meat', 'fish', 'dairy', 'egg', 'honey', 'gluten']) assert(!t.has(x), x);
  assert(!r.needs.challah, 'challah has gluten+egg');
});

test('sesame allergy removes tahini/hummus dishes', () => {
  const r = plan({ allergies: { nuts: false, sesame: true, egg: false, soy: false } });
  for (const t of tagsOf(r)) assert(!t.has('sesame'));
});

test('Shabbat slots use the right pools', () => {
  const r = plan({ shabbat: true });
  const fri = r.slots.find(s => s.day === 5 && s.meal === 'dinner');
  const satL = r.slots.find(s => s.day === 6 && s.meal === 'lunch');
  const satB = r.slots.find(s => s.day === 6 && s.meal === 'breakfast');
  assert(SAL.RECIPE[fri.recipe].shabbatDinner);
  assert(SAL.RECIPE[satL.recipe].shabbatLunch);
  assert(SAL.RECIPE[satB.recipe].noCook);
  assert(r.needs.challah >= 1);
});

test('maxRepeat is respected', () => {
  const r = plan({ maxRepeat: 1, meals: { breakfast: false, lunch: false, dinner: true } });
  const counts = {};
  r.slots.forEach(s => counts[s.recipe] = (counts[s.recipe] || 0) + 1);
  assert(Object.values(counts).every(c => c <= 1), JSON.stringify(counts));
});

test('cheapest style is not more expensive than balanced', () => {
  const avg = style => { let t = 0; for (let i = 0; i < 4; i++) t += plan({ style }).total; return t / 4; };
  const c = avg('cheapest'), b = avg('balanced');
  console.log(`   cheapest ₪${c.toFixed(0)} vs balanced ₪${b.toFixed(0)}`);
  assert(c <= b + 1);
});

test('pantry items cost nothing', () => {
  const a = plan({ style: 'cheapest' });
  const ids = a.slots.map(s => s.recipe);
  const withPantry = Object.assign({}, a.settings, { pantry: ['olive_oil', 'canola', 'rice'] });
  const priced = SAL.priceNeeds(SAL.computeNeeds(ids, withPantry), withPantry);
  assert(priced.total <= a.total);
  assert(priced.lines.filter(l => l.inPantry).every(l => l.cost === 0));
});

test('single-store mode buys everything at one store when possible', () => {
  const r = plan({ shopMode: 'single', stores: ['ramilevy', 'shufersal'] });
  const stores = new Set(r.pricing.lines.map(l => l.store));
  assert.strictEqual(stores.size, 1);
});

test('impossible settings return a readable error', () => {
  const r = SAL.optimize(Object.assign({}, base, { diet: 'vegan', exclude: ['onion', 'banana', 'apple', 'avocado', 'hummus'] }));
  assert(r.error, 'expected an error');
});

test('swap alternatives are priced relative to the plan', () => {
  const r = plan({});
  const alts = SAL.alternatives(r, 0);
  assert(alts.length > 0);
  const r2 = SAL.replaceSlot(r, 0, alts[0].recipe);
  assert(Math.abs((r2.total - r.total) - alts[0].delta) < 0.01);
});

console.log(`\n${passed} tests passed`);
