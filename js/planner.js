/*
 * Sal (סל) — meal-plan engine.
 * Pure functions, no DOM. Works in the browser and in Node (for tests).
 */
(function (g) {
  'use strict';
  const { STORES, PRODUCTS, PRICES, RECIPES } = g.SAL_DATA;
  const PRICE_INFO = g.SAL_DATA.PRICE_INFO || {};

  const PRODUCT = Object.fromEntries(PRODUCTS.map(p => [p.id, p]));
  const RECIPE = Object.fromEntries(RECIPES.map(r => [r.id, r]));
  const STORE = {};
  // Call after SAL_DATA.applyLive() changes the store list.
  function reindex() {
    for (const k of Object.keys(STORE)) delete STORE[k];
    for (const s of STORES) STORE[s.id] = s;
  }
  reindex();

  // Israeli week: Sunday → Saturday
  const DAYS = [
    { en: 'Sunday', he: 'ראשון' }, { en: 'Monday', he: 'שני' }, { en: 'Tuesday', he: 'שלישי' },
    { en: 'Wednesday', he: 'רביעי' }, { en: 'Thursday', he: 'חמישי' }, { en: 'Friday', he: 'שישי' },
    { en: 'Saturday', he: 'שבת' },
  ];
  const MEALS = ['breakfast', 'lunch', 'dinner'];

  const DEFAULT_SETTINGS = {
    people: 4,
    budget: 900,
    // With live prices, use every chain we have data for; with sample data, three common chains.
    stores: g.SAL_DATA.LIVE ? STORES.map(s => s.id) : ['ramilevy', 'shufersal', 'victory'],
    shopMode: 'split',          // 'split' = cheapest store per item, 'single' = one store only
    meals: { breakfast: true, lunch: true, dinner: true },
    diet: 'none',               // none | vegetarian | pescatarian | vegan
    glutenFree: false,
    dairyFree: false,
    allergies: { nuts: false, sesame: false, egg: false, soy: false },
    kosher: 'kosher',           // none | kosher | mehadrin
    shabbat: false,
    lightDinner: false,         // weekday dinners from light, breakfast-style dishes
    style: 'balanced',          // balanced | cheapest
    maxRepeat: 2,
    exclude: [],                // product ids the household doesn't eat
    pantry: [],                 // product ids already at home (not bought)
    favorites: [],              // recipe ids the household likes (planned more often)
    blocked: [],                // recipe ids the household never wants suggested
  };

  // ---------- Recipe analysis ----------
  const INFO = {};
  for (const r of RECIPES) {
    const tags = new Set();
    let minK = 2;
    for (const [pid] of r.ing) {
      const p = PRODUCT[pid];
      if (!p) throw new Error(`Recipe ${r.id} uses unknown product ${pid}`);
      p.t.forEach(t => tags.add(t));
      minK = Math.min(minK, p.k);
    }
    let kosherType = 'parve';
    if (tags.has('meat')) kosherType = 'meat';
    else if (tags.has('dairy')) kosherType = 'dairy';
    // Mixing meat with dairy, or meat with fish, is not kosher.
    const kosherValid = !(tags.has('meat') && (tags.has('dairy') || tags.has('fish')));
    INFO[r.id] = { tags, kosherLevel: kosherValid ? minK : 0, kosherType };
  }

  function recipeAllowed(r, s) {
    const info = INFO[r.id];
    const t = info.tags;
    if (s.kosher === 'kosher' && info.kosherLevel < 1) return false;
    if (s.kosher === 'mehadrin' && info.kosherLevel < 2) return false;
    if (s.diet === 'vegetarian' && (t.has('meat') || t.has('fish'))) return false;
    if (s.diet === 'pescatarian' && t.has('meat')) return false;
    if (s.diet === 'vegan' && ['meat', 'fish', 'dairy', 'egg', 'honey'].some(x => t.has(x))) return false;
    if (s.glutenFree && t.has('gluten')) return false;
    if (s.dairyFree && t.has('dairy')) return false;
    for (const a of ['nuts', 'sesame', 'egg', 'soy']) if (s.allergies[a] && t.has(a)) return false;
    if (s.exclude.length && r.ing.some(([pid]) => s.exclude.includes(pid))) return false;
    if (s.blocked && s.blocked.includes(r.id)) return false;
    // Every ingredient must be sold at at least one selected store.
    if (!r.ing.every(([pid]) => s.stores.some(sid => PRICES[pid][sid] !== undefined))) return false;
    return true;
  }

  INFO._challah = { tags: new Set(PRODUCT.challah.t), kosherLevel: 2, kosherType: 'parve' };
  const challahCache = new WeakMap();
  function challahAllowed(s) {
    if (!challahCache.has(s)) challahCache.set(s, recipeAllowed({ id: '_challah', ing: [['challah', 1]] }, s));
    return challahCache.get(s);
  }

  // ---------- Slots ----------
  function buildSlots(s) {
    const allowed = RECIPES.filter(r => recipeAllowed(r, s));
    const breakfasts = allowed.filter(r => r.meal === 'breakfast').map(r => r.id);
    // Shabbat-only dishes (cholent, hamin, kugel) are kept out of the weekday pool.
    const mains = allowed.filter(r => r.meal === 'main' && !r.shabbatOnly).map(r => r.id);
    const noCookBreakfasts = allowed.filter(r => r.meal === 'breakfast' && r.noCook).map(r => r.id);
    const shabbatDinners = allowed.filter(r => r.shabbatDinner).map(r => r.id);
    const shabbatLunches = allowed.filter(r => r.shabbatLunch).map(r => r.id);
    const quickMains = allowed.filter(r => r.meal === 'main' && !r.shabbatOnly && r.time <= 30).map(r => r.id);

    const slots = [];
    DAYS.forEach((d, day) => {
      for (const meal of MEALS) {
        if (!s.meals[meal]) continue;
        let pool = meal === 'breakfast' ? breakfasts : mains;
        let note = null;
        // note = a message code; the UI translates it
        // If no Shabbat recipe fits the settings, keep the normal pool but say so (never silently).
        const shabbatSlot = (list, code) => {
          if (list.length) { pool = list; note = code; } else note = 'shabbatNoMatch';
        };
        if (s.shabbat && day === 5 && meal === 'dinner') shabbatSlot(shabbatDinners, 'shabbatDinner');
        if (s.shabbat && day === 6 && meal === 'lunch') shabbatSlot(shabbatLunches, 'shabbatLunch');
        if (s.shabbat && day === 6 && meal === 'breakfast') shabbatSlot(noCookBreakfasts, 'shabbatBreakfast');
        // Israeli-style light dinner on weekdays: breakfast-type dishes (eggs, salad, cheese, bread).
        if (s.lightDinner && meal === 'dinner' && day <= 4 && breakfasts.length) { pool = breakfasts; note = 'lightDinner'; }
        // Saturday dinner: cooked only after Shabbat ends, so offer quick dishes (30 minutes or less).
        if (s.shabbat && day === 6 && meal === 'dinner' && quickMains.length) { pool = quickMains; note = 'motzeiShabbat'; }
        slots.push({ day, meal, pool, note });
      }
    });
    return slots;
  }

  // ---------- Costing ----------
  function computeNeeds(recipeIds, s) {
    const scale = s.people / 4;
    const needs = {};
    for (const rid of recipeIds) {
      for (const [pid, qty] of RECIPE[rid].ing) {
        needs[pid] = (needs[pid] || 0) + qty * scale;
      }
    }
    // Lechem mishneh: two whole challot per Shabbat meal (three for big households).
    if (s.shabbat && challahAllowed(s)) {
      const meals = (s.meals.dinner ? 1 : 0) + (s.meals.lunch ? 1 : 0);
      if (meals) needs.challah = (needs.challah || 0) + meals * (s.people > 8 ? 3 : 2);
    }
    return needs;
  }

  // What you actually buy at one store. With live prices this is the real product matched
  // in that branch (its own pack size and shelf price); otherwise Sal's standard pack.
  function packAt(p, sid) {
    const price = PRICES[p.id][sid];
    if (price === undefined) return null;
    const info = PRICE_INFO[p.id] && PRICE_INFO[p.id][sid];
    if (info && !info.estimated && info.itemPrice) {
      if (info.weighted) return { weighted: true, perKg: info.itemPrice };
      if (info.itemSize) return { size: info.itemSize, price: info.itemPrice };
    }
    if (p.w) return { weighted: true, perKg: price };
    return { size: p.pack, price, estimated: !!(info && info.estimated) };
  }
  const isEstimated = (pid, sid) => !!(PRICE_INFO[pid] && PRICE_INFO[pid][sid] && PRICE_INFO[pid][sid].estimated);

  function lineCost(p, qty, sid) {
    const k = packAt(p, sid);
    if (!k) return null;
    if (k.weighted) {
      // Loose produce: round up to whole pieces when the product has a typical piece weight.
      const pieces = p.pc ? Math.max(1, Math.ceil(qty / p.pc - 0.15)) : null;
      const buyQty = pieces ? Math.max(qty, pieces * p.pc) : qty;
      return { weighted: true, packs: buyQty / 1000, unitPrice: k.perKg, cost: k.perKg * buyQty / 1000, leftover: buyQty - qty, pieces, buyQty };
    }
    const packs = Math.ceil(qty / k.size - 1e-9);
    return { packs, packSize: k.size, unitPrice: k.price, cost: packs * k.price, leftover: packs * k.size - qty };
  }

  // Cheapest store for one item among `stores`. Real prices win over estimates: an estimated
  // price is only used when no chosen store has a real one.
  function cheapest(p, qty, stores) {
    let best = null, bestEst = null;
    for (const sid of stores) {
      const c = lineCost(p, qty, sid);
      if (!c) continue;
      const pick = Object.assign({ sid }, c);
      if (isEstimated(p.id, sid)) { if (!bestEst || c.cost < bestEst.cost) bestEst = pick; }
      else if (!best || c.cost < best.cost) best = pick;
    }
    return best || bestEst;
  }

  // A split across stores must save at least this much over the best single store, otherwise
  // the extra trip isn't worth it and everything is bought at that one store.
  const SPLIT_MIN_SAVING = total => Math.max(20, total * 0.05);

  // Returns { total, lines, storeTotals, chosenStore, pantrySaved, splitSaving, splitAvoided }
  function priceNeeds(needs, s) {
    const pids = Object.keys(needs);

    // Basket total at each chosen store. "missing" counts items the store has no real price for
    // (not carried, or only estimated); those are priced at the cheapest other store.
    const storeTotals = {};
    for (const sid of s.stores) {
      let t = 0, missing = 0;
      for (const pid of pids) {
        if (s.pantry.includes(pid)) continue;
        const p = PRODUCT[pid];
        let c = PRICES[pid][sid] !== undefined && !isEstimated(pid, sid) ? lineCost(p, needs[pid], sid) : null;
        if (!c) { missing++; c = cheapest(p, needs[pid], s.stores); }
        t += c ? c.cost : 1e6;
      }
      storeTotals[sid] = { total: t, missing };
    }
    const bestSingle = s.stores.slice().sort((a, b) =>
      (storeTotals[a].missing - storeTotals[b].missing) || (storeTotals[a].total - storeTotals[b].total))[0];

    function build(chosenStore) {
      const lines = [];
      let total = 0, pantrySaved = 0;
      for (const pid of pids) {
        const p = PRODUCT[pid];
        const qty = needs[pid];
        let pick = null;
        if (chosenStore && PRICES[pid][chosenStore] !== undefined) pick = Object.assign({ sid: chosenStore }, lineCost(p, qty, chosenStore));
        else pick = cheapest(p, qty, s.stores);
        if (!pick) { lines.push({ pid, qty, missing: true, cost: 0 }); total += 1e6; continue; }
        const inPantry = s.pantry.includes(pid);
        lines.push({
          pid, qty, store: pick.sid, packs: pick.packs, packSize: pick.packSize, unitPrice: pick.unitPrice,
          weighted: !!pick.weighted, pieces: pick.pieces, buyQty: pick.buyQty, estimated: isEstimated(pid, pick.sid),
          cost: inPantry ? 0 : pick.cost, inPantry, leftover: pick.leftover,
        });
        if (inPantry) pantrySaved += pick.cost; else total += pick.cost;
      }
      return { total, lines, pantrySaved };
    }

    if (s.shopMode === 'single' || s.stores.length < 2) {
      return Object.assign(build(bestSingle), { storeTotals, chosenStore: bestSingle });
    }
    const split = build(null);
    const used = new Set(split.lines.filter(l => !l.inPantry && !l.missing).map(l => l.store));
    if (used.size > 1 && storeTotals[bestSingle].missing === 0) {
      const saving = storeTotals[bestSingle].total - split.total;
      if (saving < SPLIT_MIN_SAVING(split.total)) {
        // Not worth a second trip: buy everything at the best single store.
        return Object.assign(build(bestSingle), { storeTotals, chosenStore: bestSingle, splitAvoided: { store: bestSingle, saving } });
      }
      return Object.assign(split, { storeTotals, chosenStore: null, splitSaving: saving });
    }
    return Object.assign(split, { storeTotals, chosenStore: null });
  }

  // The optimizer prices plans exactly as the shopping list will, so swap deltas match totals.
  function planCost(recipeIds, s) {
    return priceNeeds(computeNeeds(recipeIds, s), s).total;
  }

  // ---------- Scoring ----------
  function score(recipeIds, slots, s) {
    const cost = planCost(recipeIds, s);
    const counts = {};
    let penalty = 0;
    for (const rid of recipeIds) counts[rid] = (counts[rid] || 0) + 1;
    const repeatWeight = s.style === 'cheapest' ? 4 : 30;
    for (const rid in counts) {
      const c = counts[rid];
      if (c > s.maxRepeat) penalty += 1000 * (c - s.maxRepeat);
      penalty += repeatWeight * (c - 1);
    }
    // Avoid the same dish twice on the same day, or on two days running.
    // Slots are ordered by day, so remembering the last day each dish appeared is enough.
    const lastDay = {};
    for (let i = 0; i < slots.length; i++) {
      const rid = recipeIds[i], d = slots[i].day, prev = lastDay[rid];
      if (prev !== undefined) {
        if (prev === d) penalty += 60;
        else if (d - prev === 1) penalty += 15;
      }
      lastDay[rid] = d;
    }
    if (s.kosher !== 'none') {
      const byDay = {};
      slots.forEach((sl, i) => { (byDay[sl.day] = byDay[sl.day] || {})[sl.meal] = INFO[recipeIds[i]].kosherType; });
      for (const d in byDay) if (byDay[d].lunch === 'meat' && byDay[d].dinner === 'dairy') penalty += 80;
    }
    // Favourite dishes are preferred (a bonus per favourite meal, still limited by maxRepeat).
    if (s.favorites && s.favorites.length) {
      for (const rid of recipeIds) if (s.favorites.includes(rid)) penalty -= s.style === 'cheapest' ? 4 : 25;
    }
    const over = Math.max(0, cost - s.budget);
    const costTerm = s.style === 'cheapest' ? cost + over * 2 : cost * 0.15 + over * 5;
    return { score: costTerm + penalty, cost };
  }

  // ---------- Optimizer (random restarts + local search) ----------
  function optimize(settings, opts) {
    const s = Object.assign({}, DEFAULT_SETTINGS, settings);
    opts = opts || {};
    const rand = opts.random || Math.random;
    const slots = buildSlots(s);
    // error = a message code; the UI translates it
    if (!s.stores.length) return { error: 'noStores' };
    if (!slots.length) return { error: 'noMeals' };
    const empty = slots.find(sl => sl.pool.length === 0);
    if (empty) return { error: empty.meal === 'breakfast' ? 'noBreakfast' : 'noMain' };

    const pick = arr => arr[Math.floor(rand() * arr.length)];
    const restarts = opts.restarts ?? 6;
    const iters = opts.iters ?? 500;
    let best = null;

    for (let r = 0; r < restarts; r++) {
      let cur = slots.map(sl => pick(sl.pool));
      let curScore = score(cur, slots, s).score;
      for (let it = 0; it < iters; it++) {
        const i = Math.floor(rand() * slots.length);
        const alt = pick(slots[i].pool);
        if (alt === cur[i]) continue;
        const next = cur.slice(); next[i] = alt;
        const ns = score(next, slots, s).score;
        // Accept improvements; occasionally accept small regressions early on to escape local minima.
        const temp = 20 * (1 - it / iters);
        if (ns < curScore || rand() < Math.exp((curScore - ns) / Math.max(temp, 1e-3)) * 0.2) {
          cur = next; curScore = ns;
        }
      }
      if (!best || curScore < best.score) best = { ids: cur, score: curScore };
    }
    return buildResult(best.ids, slots, s);
  }

  function buildResult(ids, slots, s) {
    const needs = computeNeeds(ids, s);
    const pricing = priceNeeds(needs, s);
    const counts = {};
    ids.forEach(rid => { counts[rid] = (counts[rid] || 0) + 1; });
    const warnings = [];
    const tooMany = Object.keys(counts).filter(rid => counts[rid] > s.maxRepeat);
    if (tooMany.length) warnings.push({ code: 'repeats', recipes: tooMany, max: s.maxRepeat });
    return {
      warnings,
      settings: s,
      slots: slots.map((sl, i) => ({ day: sl.day, meal: sl.meal, note: sl.note, pool: sl.pool, recipe: ids[i] })),
      needs, pricing,
      total: pricing.total,
      overBudget: pricing.total > s.budget,
    };
  }

  // Alternatives for one slot, sorted by how they change the weekly total.
  function alternatives(result, slotIndex) {
    const s = result.settings;
    const ids = result.slots.map(x => x.recipe);
    const base = result.total;
    return result.slots[slotIndex].pool
      .filter(rid => rid !== ids[slotIndex])
      .map(rid => {
        const next = ids.slice(); next[slotIndex] = rid;
        const times = next.filter(x => x === rid).length;
        return { recipe: rid, delta: planCost(next, s) - base, times, overRepeat: times > s.maxRepeat };
      })
      .sort((a, b) => (a.overRepeat - b.overRepeat) || (a.delta - b.delta));
  }

  function replaceSlot(result, slotIndex, rid) {
    const ids = result.slots.map(x => x.recipe);
    ids[slotIndex] = rid;
    const slots = result.slots.map(x => ({ day: x.day, meal: x.meal, note: x.note, pool: x.pool }));
    return buildResult(ids, slots, result.settings);
  }

  function recipeServingCost(rid, s) {
    // Proportional ingredient cost (what you actually use), cheapest selected store.
    let c = 0;
    for (const [pid, qty] of RECIPE[rid].ing) {
      let best = Infinity;
      for (const sid of s.stores) if (PRICES[pid][sid] !== undefined) best = Math.min(best, PRICES[pid][sid]);
      if (best === Infinity) continue;
      const p = PRODUCT[pid];
      c += best * qty / p.pack;
    }
    return c / 4;
  }

  g.SAL = {
    DAYS, MEALS, DEFAULT_SETTINGS, PRODUCT, RECIPE, STORE, INFO,
    reindex, recipeAllowed, buildSlots, computeNeeds, priceNeeds, optimize, alternatives, replaceSlot, recipeServingCost,
  };
})(typeof window !== 'undefined' ? window : globalThis);
