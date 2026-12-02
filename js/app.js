/* Sal (סל) — UI. All visible text goes through I18N.t(). */
(function () {
  'use strict';
  const { STORES, PRODUCTS, PRICE_INFO, LIVE } = window.SAL_DATA;
  const BR = window.SAL_BRANCHES || null; // every city/branch with a price file (data/branches.js)
  const CHAIN_COLORS = { shufersal: '#d11f3c', ramilevy: '#1f6fd1', carrefour: '#1c4fa0' };
  const SAL = window.SAL;
  const { DAYS, PRODUCT, RECIPE, STORE, INFO } = SAL;
  const I18N = window.I18N;
  const t = I18N.t;
  const STEPS_HE = window.SAL_RECIPE_STEPS_HE || {};

  const STORAGE_KEY = 'sal.v1';
  const $ = sel => document.querySelector(sel);
  const form = $('#settingsForm');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ils = n => '₪' + n.toFixed(2);
  // The amount is isolated as left-to-right; a unit suffix ("/kg", "לק״ג") follows in the page's direction.
  const money = (n, suffix) => `<bdi dir="ltr">${ils(n)}</bdi>${suffix || ''}`;
  const he = () => I18N.lang === 'he';
  // Anonymous usage events (no-op unless statistics are configured in js/config.js).
  const track = (name, detail) => { if (window.SAL_TRACK) window.SAL_TRACK(name, detail); };

  // Name in the current language, plus the other language as a small hint in English mode
  // (Hebrew names help English speakers find items on the shelf).
  const nameOf = o => he() ? o.he : o.en;
  const withHint = o => he() ? esc(o.he) : `${esc(o.en)} <span class="he">${esc(o.he)}</span>`;
  const stepsOf = r => he() && STEPS_HE[r.id] ? STEPS_HE[r.id] : r.steps;
  const NUT = window.SAL_NUTRITION;
  const nutrition = rid => NUT ? NUT.perServing(RECIPE[rid], PRODUCT) : null;
  const isFav = rid => (state.settings.favorites || []).includes(rid);

  // Shopping-list order follows a typical walk through an Israeli supermarket:
  // produce and dry goods first, refrigerated and frozen items last.
  const AISLES = ['produce', 'bakery', 'grains', 'cans', 'oils', 'nuts', 'dairy', 'meat', 'frozen'];
  const AISLE_OF = {
    bread: 'bakery', pita: 'bakery', challah: 'bakery',
    rice: 'grains', pasta: 'grains', ptitim: 'grains', quinoa: 'grains', oats: 'grains', flour: 'grains',
    breadcrumbs: 'grains', lentils: 'grains', red_lentils: 'grains', chickpeas: 'grains', white_beans: 'grains',
    split_peas: 'grains', thin_noodles: 'grains', sugar: 'grains',
    crushed_tom: 'cans', tomato_paste: 'cans', corn: 'cans', chickpeas_can: 'cans', tuna: 'cans',
    olive_oil: 'oils', canola: 'oils', tahini: 'oils', silan: 'oils', honey: 'oils', soy_sauce: 'oils',
    walnuts: 'nuts', hummus: 'dairy', tofu: 'dairy', eggs: 'dairy',
    tilapia: 'frozen', peas_carrots: 'frozen', shrimp: 'frozen',
  };
  const aisleOf = p => AISLE_OF[p.id] || (p.cat === 'pantry' ? 'grains' : p.cat);

  let state = { settings: structuredClone(SAL.DEFAULT_SETTINGS), result: null, checked: {} };

  // ---------- Persistence (best effort) ----------
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        settings: state.settings,
        plan: state.result && state.result.slots ? state.result.slots.map(s => s.recipe) : null,
        checked: state.checked,
      }));
    } catch (e) { /* storage unavailable */ }
  }
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  // ---------- Formatting ----------
  const trimNum = (n, d) => n.toFixed(d).replace(/\.?0+$/, '');
  function fmtQty(p, qty) {
    if (p.unit === 'g') return qty >= 1000 ? `${trimNum(qty / 1000, 2)} ${t('kg')}` : `${Math.round(qty)} ${t('g')}`;
    if (p.unit === 'ml') return qty >= 1000 ? `${trimNum(qty / 1000, 2)} ${t('L')}` : `${Math.round(qty)} ${t('ml')}`;
    if (p.unit === 'bunch') return t('bunch', Math.ceil(qty - 1e-9));
    return String(Math.ceil(qty - 1e-9));
  }
  // size = the real package size when known (live prices), else Sal's standard pack.
  function fmtPack(p, size) {
    size = size || p.pack;
    if (p.unit === 'pcs' || p.unit === 'bunch') return size > 1 ? t('packOf', size) : t('each');
    return fmtQty(p, size);
  }
  function kosherBadge(rid) {
    const info = INFO[rid];
    if (info.kosherLevel === 0) return `<span class="badge nk">${t('notKosher')}</span>`;
    const label = info.kosherType === 'parve' && info.tags.has('fish') ? t('parveFish') : t(info.kosherType);
    return `<span class="badge ${info.kosherType}">${label}</span>`;
  }
  const mealLabel = m => t(m);
  const dayName = d => nameOf(DAYS[d]);

  // ---------- Cities & branches ----------
  const cityName = code => (BR && BR.cities[code]) ? (he() || !BR.cities[code].en ? BR.cities[code].he : BR.cities[code].en) : '';
  // Branches of a chain in a city, biggest (most products) first.
  const branchesIn = (cid, city) => (BR.branches[cid] || []).filter(b => b.city === city).sort((a, b) => b.items - a.items);
  function defaultBranches(city) {
    const out = {};
    for (const cid of Object.keys(BR.chains)) {
      const list = branchesIn(cid, city);
      if (list.length) out[cid] = list[0].id;
    }
    return out;
  }
  function defaultCity() {
    for (const [cid, id] of Object.entries(BR.defaults || {})) {
      const b = (BR.branches[cid] || []).find(x => x.id === String(id));
      if (b && b.city) return b.city;
    }
    return Object.keys(BR.cities)[0];
  }

  function buildCityOptions() {
    const coll = he() ? 'he' : 'en';
    const codes = Object.keys(BR.cities).sort((a, b) => cityName(a).localeCompare(cityName(b), coll));
    $('#citySelect').innerHTML = codes.map(c => {
      const n = Object.keys(BR.chains).filter(cid => branchesIn(cid, c).length).length;
      return `<option value="${c}">${esc(cityName(c))} (${esc(t('chainsInCity', n))})</option>`;
    }).join('');
    $('#cityRow').hidden = false;
  }

  // One row per chain: include it (checkbox) + which branch in the chosen city.
  function buildStoreRows(city) {
    $('#storeChips').innerHTML = Object.entries(BR.chains).map(([cid, c]) => {
      const list = branchesIn(cid, city);
      const label = he() ? esc(c.he) : `${esc(c.name)} <span class="he">${esc(c.he)}</span>`;
      const chip = `<label class="chip"><input type="checkbox" name="store" value="${cid}" ${list.length ? '' : 'disabled'}><span><i class="dot" style="background:${CHAIN_COLORS[cid] || '#555'}"></i>${label}</span></label>`;
      const select = list.length
        ? `<select name="branch_${cid}" class="branch-select">${list.map(b => `<option value="${b.id}">${esc(b.name)}${b.address ? ' — ' + esc(b.address) : ''} · ${esc(t('products', b.items))}</option>`).join('')}</select>`
        : `<span class="muted small">${t('noBranchInCity')}</span>`;
      return `<div class="store-row">${chip}${select}</div>`;
    }).join('');
  }

  // Fetch the price files for the chosen branches and switch the app to them.
  let loadedKey = LIVE ? Object.entries(LIVE.stores).map(([cid, s]) => `${cid}-${s.branchId}`).sort().join(',') : '';
  async function ensurePrices(settings) {
    if (!BR) return true;
    const sel = Object.entries(settings.branches || {}).filter(([cid, id]) => BR.chains[cid] && id);
    const key = sel.map(([cid, id]) => `${cid}-${id}`).sort().join(',');
    if (!sel.length || key === loadedKey) return true;
    $('#summary').innerHTML = `<div class="stat" style="grid-column:1/-1">${t('loadingPrices')}</div>`;
    try {
      const files = await Promise.all(sel.map(([cid, id]) =>
        fetch(`data/prices/${cid}-${id}.json?d=${encodeURIComponent(BR.generated)}`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })));
      const live = { generated: BR.generated, stores: {}, prices: {} };
      for (const f of files) {
        const b = BR.branches[f.chain].find(x => x.id === String(f.id)) || {};
        live.stores[f.chain] = { name: BR.chains[f.chain].name, he: BR.chains[f.chain].he, branchId: String(f.id), branch: b.name || '', fetched: f.fetched };
        for (const [pid, m] of Object.entries(f.prices)) (live.prices[pid] = live.prices[pid] || {})[f.chain] = m;
      }
      // Ingredients a branch's file lacks: estimate from the other chosen branches, else from the
      // nationwide median. Never estimate items none of the chains sells (e.g. pork, shrimp): leaving
      // them unpriced makes the planner drop recipes that need them.
      for (const p of PRODUCTS) {
        if (p.k === 0) continue;
        const byChain = live.prices[p.id] = live.prices[p.id] || {};
        const known = Object.values(byChain).map(m => m.price).sort((a, b) => a - b);
        const n = known.length;
        const est = n ? (n % 2 ? known[(n - 1) / 2] : (known[n / 2 - 1] + known[n / 2]) / 2) : (BR.medians || {})[p.id];
        if (est === undefined) continue;
        for (const cid of Object.keys(live.stores)) if (!byChain[cid]) byChain[cid] = { price: Math.round(est * 100) / 100, estimated: true };
      }
      window.SAL_DATA.applyLive(live);
      SAL.reindex();
      liveInfo = live;
      loadedKey = key;
      return true;
    } catch (e) {
      $('#summary').innerHTML = `<div class="alert" style="grid-column:1/-1">${t('pricesLoadFailed')}</div>`;
      return false;
    }
  }
  let liveInfo = LIVE;

  // ---------- Settings form ----------
  function buildChips() {
    if (BR) {
      buildCityOptions();
      buildStoreRows(state.settings.city);
    } else $('#storeChips').innerHTML = STORES.map(s => {
      const label = he() ? esc(s.he) : `${esc(s.name)} <span class="he">${esc(s.he)}</span>`;
      const branch = s.branch ? `<small class="branch">${esc(s.branch)}</small>` : '';
      return `<label class="chip" ${s.branch ? `title="${esc(t('branch'))}: ${esc(s.branch)}"` : ''}><input type="checkbox" name="store" value="${s.id}"><span><i class="dot" style="background:${s.color}"></i>${label}${branch}</span></label>`;
    }).join('');
    const coll = he() ? 'he' : 'en';
    const sorted = PRODUCTS.slice().sort((a, b) => a[coll].localeCompare(b[coll], coll));
    const chip = (name, p) => `<label class="chip"><input type="checkbox" name="${name}" value="${p.id}"><span>${esc(nameOf(p))}</span></label>`;
    $('#excludeChips').innerHTML = sorted.map(p => chip('exclude', p)).join('');
    $('#pantryChips').innerHTML = sorted.map(p => chip('pantry', p)).join('');
    renderFavorites();
  }

  // Liked and blocked dishes, each removable with a click.
  function renderFavorites() {
    const s = state.settings;
    const item = (rid, kind) => `<button type="button" class="chip-btn" data-unmark="${kind}:${rid}" title="${esc(t('remove'))}">${kind === 'favorites' ? '♥' : '🚫'} ${esc(nameOf(RECIPE[rid]))} ✕</button>`;
    const fav = (s.favorites || []).filter(rid => RECIPE[rid]);
    const blk = (s.blocked || []).filter(rid => RECIPE[rid]);
    $('#favChips').innerHTML = (fav.length || blk.length)
      ? fav.map(r => item(r, 'favorites')).join('') + blk.map(r => item(r, 'blocked')).join('')
      : `<span class="muted small">${t('noFavorites')}</span>`;
    $('#favCount').textContent = fav.length || blk.length ? ` (${fav.length + blk.length})` : '';
  }
  function toggleMark(kind, rid) {
    const s = state.settings;
    const list = s[kind] = (s[kind] || []).slice();
    const other = kind === 'favorites' ? 'blocked' : 'favorites';
    const i = list.indexOf(rid);
    if (i >= 0) list.splice(i, 1); else { list.push(rid); s[other] = (s[other] || []).filter(x => x !== rid); }
    if (state.result) state.result.settings = Object.assign({}, state.result.settings, { favorites: s.favorites, blocked: s.blocked });
    save();
    renderFavorites();
    track(kind === 'favorites' ? 'favorite' : 'block', rid);
    // Blocking a dish that's in this week's plan means the plan needs rebuilding.
    if (kind === 'blocked' && list.includes(rid) && state.result && state.result.slots.some(x => x.recipe === rid)) markDirty();
    else render();
  }

  function renderPriceSource() {
    const el = $('#priceSource');
    if (liveInfo) {
      const when = new Date(liveInfo.generated);
      const date = isNaN(when) ? liveInfo.generated : when.toLocaleDateString(he() ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      const stores = STORES.map(s => `${esc(he() ? s.he : s.name)} ${esc(s.branch || '')}`).join(' · ');
      el.innerHTML = t('liveSource', esc(date), stores);
    } else {
      el.textContent = t('sampleSource');
    }
  }

  function writeForm(s) {
    form.people.value = s.people;
    form.budget.value = s.budget;
    form.budgetRange.value = s.budget;
    if (BR) {
      form.city.value = s.city;
      for (const [cid, id] of Object.entries(s.branches || {})) if (form['branch_' + cid]) form['branch_' + cid].value = id;
    }
    form.querySelectorAll('[name=store]').forEach(el => { el.checked = !el.disabled && s.stores.includes(el.value); });
    form.querySelectorAll('[name=shopMode]').forEach(el => { el.checked = el.value === s.shopMode; });
    for (const m of SAL.MEALS) form['meal_' + m].checked = s.meals[m];
    form.lightDinner.checked = !!s.lightDinner;
    form.querySelectorAll('[name=kosher]').forEach(el => { el.checked = el.value === s.kosher; });
    form.shabbat.checked = s.shabbat;
    form.diet.value = s.diet;
    form.glutenFree.checked = s.glutenFree;
    form.dairyFree.checked = s.dairyFree;
    for (const a of ['nuts', 'sesame', 'egg', 'soy']) form['allergy_' + a].checked = s.allergies[a];
    form.querySelectorAll('[name=style]').forEach(el => { el.checked = el.value === s.style; });
    form.maxRepeat.value = String(s.maxRepeat);
    form.querySelectorAll('[name=exclude]').forEach(el => { el.checked = s.exclude.includes(el.value); });
    form.querySelectorAll('[name=pantry]').forEach(el => { el.checked = s.pantry.includes(el.value); });
  }

  function readForm() {
    const checkedVals = name => [...form.querySelectorAll(`[name=${name}]:checked`)].map(el => el.value);
    const radio = name => (form.querySelector(`[name=${name}]:checked`) || {}).value;
    const branches = {};
    if (BR) form.querySelectorAll('select.branch-select').forEach(el => { branches[el.name.replace('branch_', '')] = el.value; });
    return {
      city: BR ? form.city.value : undefined,
      branches,
      people: Math.min(12, Math.max(1, parseInt(form.people.value, 10) || 1)),
      budget: Math.max(0, parseFloat(form.budget.value) || 0),
      stores: checkedVals('store'),
      shopMode: radio('shopMode') || 'split',
      meals: { breakfast: form.meal_breakfast.checked, lunch: form.meal_lunch.checked, dinner: form.meal_dinner.checked },
      lightDinner: form.lightDinner.checked,
      kosher: radio('kosher') || 'none',
      shabbat: form.shabbat.checked,
      diet: form.diet.value,
      glutenFree: form.glutenFree.checked,
      dairyFree: form.dairyFree.checked,
      allergies: { nuts: form.allergy_nuts.checked, sesame: form.allergy_sesame.checked, egg: form.allergy_egg.checked, soy: form.allergy_soy.checked },
      style: radio('style') || 'balanced',
      maxRepeat: parseInt(form.maxRepeat.value, 10) || 2,
      exclude: checkedVals('exclude'),
      pantry: checkedVals('pantry'),
      favorites: (state.settings.favorites || []).slice(),
      blocked: (state.settings.blocked || []).slice(),
    };
  }

  form.budgetRange.addEventListener('input', () => { form.budget.value = form.budgetRange.value; });
  form.budget.addEventListener('input', () => { form.budgetRange.value = form.budget.value; });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    state.settings = readForm();
    if (!(await ensurePrices(state.settings))) return;
    renderPriceSource();
    generate();
    // On phones the results sit below the long settings form: bring them into view.
    if (window.innerWidth < 900) $('#summary').scrollIntoView({ behavior: 'smooth', block: 'start' });
    const s = state.settings;
    track('plan-built', BR && BR.cities[s.city] ? (BR.cities[s.city].en || s.city) : 'default');
    track('kashrut', s.kosher);
    track('diet', s.diet + (s.glutenFree ? '+gf' : '') + (s.dairyFree ? '+df' : ''));
    track('people', String(s.people));
  });
  // New city: show its branches, pre-select the biggest branch of each chain, and tick every chain there.
  $('#citySelect').addEventListener('change', () => {
    const s = readForm();
    s.branches = defaultBranches(s.city);
    s.stores = Object.keys(s.branches);
    state.settings.city = s.city;
    buildStoreRows(s.city);
    writeForm(s);
  });

  // ---------- Language ----------
  function applyLanguage() {
    I18N.translatePage();
    // Rebuilding the chips loses their checked state, so read the form first and restore it after.
    const current = form.querySelector('[name=store]') ? readForm() : state.settings;
    if (BR) state.settings.city = current.city;
    buildChips();
    writeForm(current);
    renderPriceSource();
    render();
  }
  $('#langToggle').addEventListener('click', () => {
    I18N.setLang(he() ? 'en' : 'he');
    track('language', I18N.lang);
    applyLanguage();
  });

  // ---------- Generate ----------
  function generate(fixedIds) {
    let res;
    if (fixedIds) {
      res = SAL.optimize(state.settings, { restarts: 1, iters: 0 });
      if (!res.error && fixedIds.length === res.slots.length && fixedIds.every((rid, i) => res.slots[i].pool.includes(rid))) {
        fixedIds.forEach((rid, i) => { res = SAL.replaceSlot(res, i, rid); });
      } else {
        res = SAL.optimize(state.settings);
      }
    } else {
      res = SAL.optimize(state.settings);
      state.checked = {};
    }
    state.result = res;
    dirty = false;
    save();
    render();
  }

  // Changing a setting doesn't rebuild the plan until "Build my week" is pressed, so say so.
  let dirty = false;
  function markDirty() {
    if (dirty || !state.result) return;
    dirty = true;
    render();
  }
  form.addEventListener('input', markDirty);
  form.addEventListener('change', markDirty);

  // ---------- Render ----------
  function render() {
    const r = state.result;
    if (!r || r.error) {
      $('#summary').innerHTML = r && r.error ? `<div class="alert" style="grid-column:1/-1">${esc(t('err_' + r.error))}</div>` : '';
      for (const tab of ['plan', 'list', 'stores']) $('#tab-' + tab).innerHTML = `<div class="empty">${t('empty')}</div>`;
      return;
    }
    renderSummary(r);
    renderPlan(r);
    renderList(r);
    renderStores(r);
    document.querySelector('main').classList.toggle('stale', dirty);
    if (dirty) {
      $('#summary').insertAdjacentHTML('afterbegin',
        `<div class="alert stale-note" style="grid-column:1/-1">${t('staleNote')} <button type="button" class="ghost" id="rebuild">${t('build')}</button></div>`);
      $('#rebuild').onclick = () => form.requestSubmit();
    }
  }

  function warningText(w) {
    if (w.code === 'repeats') return t('warnRepeats', w.recipes.map(rid => nameOf(RECIPE[rid])).join(', '), w.max);
    return '';
  }

  function renderSummary(r) {
    const s = r.settings;
    const pct = s.budget ? Math.min(100, r.total / s.budget * 100) : 100;
    const uniq = new Set(r.slots.map(x => x.recipe)).size;
    const perPersonDay = r.total / s.people / 7;
    const used = [...new Set(r.pricing.lines.filter(l => !l.inPantry && !l.missing).map(l => l.store))];
    const storeName = id => STORE[id] ? (he() ? STORE[id].he : STORE[id].name) : id;
    const where = used.length === 1 ? storeName(used[0]) : t('bestMix', used.length);
    const pr = r.pricing;
    const whereSub = pr.splitAvoided
      ? t('splitAvoided', { x: money(Math.max(0, pr.splitAvoided.saving)) })
      : pr.splitSaving ? t('splitSaving', { x: money(pr.splitSaving) })
      : pr.pantrySaved > 0 ? t('savingPantry', { x: money(pr.pantrySaved) }) : '&nbsp;';
    $('#summary').innerHTML = `
      ${r.warnings.map(w => `<div class="alert" style="grid-column:1/-1">${esc(warningText(w))}</div>`).join('')}
      ${r.overBudget ? `<div class="alert" style="grid-column:1/-1">${t('overBudget', { x: money(r.total - s.budget) })}</div>` : ''}
      <div class="stat ${r.overBudget ? 'over' : ''}">
        <div class="label">${t('weeklyTotal')}</div>
        <div class="value">${money(r.total)}</div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div class="sub">${t('ofBudget', { x: money(s.budget) })}</div>
      </div>
      <div class="stat"><div class="label">${t('perPersonDay')}</div><div class="value">${money(perPersonDay)}</div><div class="sub">${t('peopleCount', s.people)}</div></div>
      <div class="stat"><div class="label">${t('mealsStat')}</div><div class="value">${r.slots.length}</div><div class="sub">${t('differentRecipes', uniq)}</div></div>
      <div class="stat"><div class="label">${t('shopAt')}</div><div class="value" style="font-size:16px">${esc(where)}</div><div class="sub">${whereSub}</div></div>`;
  }

  function renderPlan(r) {
    const byDay = DAYS.map(() => []);
    r.slots.forEach((sl, i) => byDay[sl.day].push({ ...sl, i }));
    $('#tab-plan').innerHTML = `
      <div class="list-actions"><button class="ghost" id="regen">${t('regen')}</button></div>
      <div class="week">${byDay.map((items, d) => `
        <div class="day ${r.settings.shabbat && d >= 5 ? 'shabbat' : ''}">
          <h3><span>${esc(dayName(d))}</span>${he() ? '' : `<span class="he">${esc(DAYS[d].he)}</span>`}</h3>
          ${NUT ? `<div class="day-kcal">${t('dayKcal', items.reduce((a, sl) => a + nutrition(sl.recipe).kcal, 0))}</div>` : ''}
          ${items.map(sl => {
            const rc = RECIPE[sl.recipe];
            return `<div class="meal">
              <div class="meal-label"><span>${mealLabel(sl.meal)}</span><button class="swap" data-swap="${sl.i}" title="${esc(t('swapTitle'))}">${t('swap')}</button></div>
              ${sl.note ? `<div class="meal-note">${esc(t('note_' + sl.note))}</div>` : ''}
              <button class="recipe-link" data-recipe="${rc.id}">${isFav(rc.id) ? '<span class="fav" aria-hidden="true">♥</span> ' : ''}${esc(nameOf(rc))}${he() ? '' : `<span class="he">${esc(rc.he)}</span>`}</button>
              <div class="meta">${r.settings.kosher !== 'none' ? kosherBadge(rc.id) : ''}<span>⏱ ${t('minutes', rc.time)}</span>${NUT ? `<span>· ${t('kcalShort', nutrition(rc.id).kcal)}</span>` : ''}</div>
            </div>`;
          }).join('')}
        </div>`).join('')}
      </div>`;
    $('#regen').onclick = () => generate();
  }

  function groupLines(r) {
    const groups = new Map();
    for (const l of r.pricing.lines) {
      if (l.inPantry || l.missing) continue;
      if (!groups.has(l.store)) groups.set(l.store, []);
      groups.get(l.store).push(l);
    }
    const coll = he() ? 'he' : 'en';
    for (const lines of groups.values()) {
      lines.sort((a, b) => AISLES.indexOf(aisleOf(PRODUCT[a.pid])) - AISLES.indexOf(aisleOf(PRODUCT[b.pid])) || PRODUCT[a.pid][coll].localeCompare(PRODUCT[b.pid][coll], coll));
    }
    return [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
  }

  function buyText(p, l) {
    if (l.weighted && l.pieces) return t('pieces', l.pieces, fmtQty(p, l.buyQty));
    return l.weighted ? fmtQty(p, l.buyQty || l.qty) : `${l.packs} × ${fmtPack(p, l.packSize)}`;
  }

  function shoppingText(r) {
    let out = `${t('listHeader')} (${ils(r.total)})\n`;
    for (const [sid, lines] of groupLines(r)) {
      out += `\n${STORE[sid].he} / ${STORE[sid].name}\n`;
      for (const l of lines) {
        const p = PRODUCT[l.pid];
        out += he() ? `- ${p.he} — ${buyText(p, l)}\n` : `- ${p.en} (${p.he}) — ${buyText(p, l)}\n`;
      }
    }
    return out;
  }

  function renderList(r) {
    const groups = groupLines(r);
    const pantry = r.pricing.lines.filter(l => l.inPantry);
    let html = `<div class="list-actions">
      <button class="ghost" id="copyList">${t('copy')}</button>
      <a class="ghost" id="waList" target="_blank" rel="noopener">${t('whatsapp')}</a>
      <button class="ghost" onclick="window.print()">${t('print')}</button>
    </div>`;
    for (const [sid, lines] of groups) {
      const st = STORE[sid];
      const sub = lines.reduce((a, l) => a + l.cost, 0);
      let lastCat = null;
      html += `<div class="store-group"><header><span><i class="dot" style="background:${st.color}"></i>${he() ? esc(st.he) : `${esc(st.name)} <span class="he">${esc(st.he)}</span>`}</span><span>${money(sub)}</span></header>
        <table><thead><tr><th></th><th>${t('thItem')}</th><th>${t('thBuy')}</th><th class="num">${t('thUnit')}</th><th class="num">${t('thCost')}</th></tr></thead><tbody>`;
      for (const l of lines) {
        const p = PRODUCT[l.pid];
        const aisle = aisleOf(p);
        if (aisle !== lastCat) { html += `<tr class="cat"><td colspan="5">${t('aisle_' + aisle)}</td></tr>`; lastCat = aisle; }
        const done = state.checked[l.pid];
        const left = !l.weighted && l.leftover > 0.5 ? `<div class="leftover">${t('leftover', { x: fmtQty(p, l.leftover) })}</div>` : '';
        const info = (PRICE_INFO[l.pid] || {})[l.store];
        const real = info && info.item
          ? `<div class="real-item" title="${esc(t('barcode'))} ${esc(info.code)}"><span class="he">${esc(info.item)}</span></div>`
          : info && info.estimated ? `<div class="real-item"><i>${t('est')}</i> — ${t('estNotFound')}</div>` : '';
        html += `<tr class="${done ? 'done' : ''}">
          <td><input type="checkbox" data-check="${l.pid}" ${done ? 'checked' : ''} aria-label="${esc(nameOf(p))}"></td>
          <td>${withHint(p)}${p.ctrl ? ` <span class="badge tag" title="${esc(t('controlled'))}">${t('controlledShort')}</span>` : ''}${real}</td>
          <td>${buyText(p, l)}${left}</td>
          <td class="num">${money(l.unitPrice, l.weighted ? t('perKg') : '')}</td>
          <td class="num">${money(l.cost)}</td></tr>`;
      }
      html += `</tbody></table></div>`;
    }
    if (pantry.length) {
      html += `<div class="store-group"><header><span>${t('atHome')}</span><span>${t('savedX', { x: money(r.pricing.pantrySaved) })}</span></header><table><tbody>
        ${pantry.map(l => `<tr><td>${withHint(PRODUCT[l.pid])}</td><td>${t('needX', { x: fmtQty(PRODUCT[l.pid], l.qty) })}</td></tr>`).join('')}
        </tbody></table></div>`;
    }
    html += `<p class="disclaimer">${t('spicesNote')}</p>`;
    html += `<div class="cart-bar" id="cartBar" aria-live="polite"></div>`;
    $('#tab-list').innerHTML = html;
    updateCart(r);

    const text = shoppingText(r);
    $('#waList').href = 'https://wa.me/?text=' + encodeURIComponent(text);
    $('#waList').onclick = () => track('list-shared', 'whatsapp');
    $('#copyList').onclick = async () => {
      try { await navigator.clipboard.writeText(text); $('#copyList').textContent = t('copied'); track('list-shared', 'copy'); }
      catch (e) { $('#copyList').textContent = t('copyFailed'); }
    };
    $('#tab-list').querySelectorAll('[data-check]').forEach(el => el.addEventListener('change', () => {
      state.checked[el.dataset.check] = el.checked;
      el.closest('tr').classList.toggle('done', el.checked);
      updateCart(r);
      save();
    }));
  }

  // Running total while shopping: what's ticked off so far vs. the whole list.
  function updateCart(r) {
    const lines = r.pricing.lines.filter(l => !l.inPantry && !l.missing);
    const got = lines.filter(l => state.checked[l.pid]);
    const bar = $('#cartBar');
    if (!bar) return;
    bar.innerHTML = t('cartProgress', got.length, lines.length, money(got.reduce((a, l) => a + l.cost, 0)), money(r.total));
    bar.classList.toggle('complete', got.length === lines.length && lines.length > 0);
  }

  function renderStores(r) {
    // Price the same basket at every chain (selected or not) for comparison.
    const rows = STORES.map(st => {
      const s1 = Object.assign({}, r.settings, { stores: [st.id], shopMode: 'single' });
      const pr = SAL.priceNeeds(r.needs, s1);
      const missing = pr.lines.filter(l => l.missing).length;
      return { st, total: missing ? null : pr.total, missing, selected: r.settings.stores.includes(st.id) };
    });
    const max = Math.max(...rows.filter(x => x.total !== null).map(x => x.total), r.total);
    const best = rows.filter(x => x.total !== null).sort((a, b) => a.total - b.total)[0];
    const nonKosher = STORES.filter(s => !s.kosherStore);
    $('#tab-stores').innerHTML = `
      <div class="store-group compare">
        <header><span>${t('basketTitle')}</span><span></span></header>
        ${r.settings.stores.length > 1 && r.settings.shopMode === 'split' ? `
        <div class="row-bar"><b>${t('yourSplit')}</b><div class="track"><i style="width:${r.total / max * 100}%;background:var(--accent)"></i></div><b>${money(r.total)}</b></div>` : ''}
        ${rows.map(x => `<div class="row-bar">
          <span><i class="dot" style="background:${x.st.color}"></i>${esc(he() ? x.st.he : x.st.name)}${x.selected ? '' : ` <span class="muted">${t('notSelected')}</span>`}</span>
          ${x.total === null ? `<span class="muted">${t('missingItems', x.missing)}</span><span></span>` :
            `<div class="track"><i style="width:${x.total / max * 100}%;background:${x.st.color}"></i></div><span>${money(x.total)}${x === best ? ' ★' : ''}</span>`}
        </div>`).join('')}
      </div>
      ${nonKosher.length ? `<p class="disclaimer">${t('nonKosherStore', { x: esc(nonKosher.map(s => he() ? s.he : s.name).join(', ')) })}</p>` : ''}`;
  }

  // ---------- Modals ----------
  const modal = $('#modal');
  function openRecipe(rid) {
    track('recipe-opened', rid);
    const rc = RECIPE[rid];
    const s = state.result.settings;
    const scale = s.people / 4;
    const tg = INFO[rid].tags;
    const tags = [];
    if (!tg.has('meat') && !tg.has('fish')) tags.push(t('vegetarianTag'));
    if (!['meat', 'fish', 'dairy', 'egg', 'honey'].some(x => tg.has(x))) tags.push(t('veganTag'));
    if (!tg.has('gluten')) tags.push(t('glutenFreeTag'));
    if (!tg.has('dairy')) tags.push(t('dairyFreeTag'));
    $('#modalBody').innerHTML = `
      <h2>${esc(nameOf(rc))}</h2>
      ${he() ? '' : `<div class="he" style="font-size:18px;text-align:end">${esc(rc.he)}</div>`}
      <p class="meta" style="flex-wrap:wrap;margin:10px 0">${kosherBadge(rid)} ${tags.map(x => `<span class="badge tag">${x}</span>`).join(' ')}
        <span>⏱ ${t('minutes', rc.time)}</span><span>· ${t('serves', s.people)}</span><span>· ${t('perServing', { x: money(SAL.recipeServingCost(rid, s)) })}</span></p>
      <div class="recipe-actions">
        <button type="button" class="ghost ${isFav(rid) ? 'on' : ''}" data-mark="favorites:${rid}">${isFav(rid) ? t('unfavorite') : t('favorite')}</button>
        <button type="button" class="ghost" data-mark="blocked:${rid}">${t('block')}</button>
      </div>
      ${NUT ? (() => { const n = nutrition(rid); return `<p class="nutrition"><b>${t('nutritionTitle')}</b> ${t('kcalShort', n.kcal)} · ${t('protein', n.protein)} · ${t('carbs', n.carbs)} · ${t('fat', n.fat)}</p>`; })() : ''}
      <h3>${t('ingredients')}</h3>
      <ul class="ing">${rc.ing.map(([pid, q]) => `<li>${fmtQty(PRODUCT[pid], q * scale)} ${withHint(PRODUCT[pid])}</li>`).join('')}
        <li>${t('saltPepper')}</li></ul>
      <h3>${t('method')}</h3>
      <ol>${stepsOf(rc).map(x => `<li>${esc(x)}</li>`).join('')}</ol>`;
    modal.showModal();
  }

  function openSwap(i) {
    const r = state.result;
    const sl = r.slots[i];
    const alts = SAL.alternatives(r, i);
    $('#modalBody').innerHTML = `
      <h2>${esc(t('swapHeading', dayName(sl.day), mealLabel(sl.meal)))}</h2>
      <p class="meta">${esc(t('currently', { x: nameOf(RECIPE[sl.recipe]) }))}</p>
      ${alts.length ? alts.map(a => `<button class="alt ${a.overRepeat ? 'over-repeat' : ''}" data-pick="${a.recipe}">
          <span>${withHint(RECIPE[a.recipe])}${a.overRepeat ? `<small class="repeat-note">${esc(t('wouldRepeat', a.times))}</small>` : ''}</span>
          <span class="delta ${a.delta < -0.005 ? 'neg' : a.delta > 0.005 ? 'pos' : ''}"><bdi dir="ltr">${a.delta >= 0 ? '+' : '−'}${ils(Math.abs(a.delta))}</bdi></span>
        </button>`).join('') : `<p>${t('noAlternatives')}</p>`}`;
    $('#modalBody').querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
      state.result = SAL.replaceSlot(state.result, i, b.dataset.pick);
      track('meal-swapped');
      save(); render(); modal.close();
    });
    modal.showModal();
  }

  document.addEventListener('click', e => {
    const rb = e.target.closest('[data-recipe]');
    if (rb) return openRecipe(rb.dataset.recipe);
    const sb = e.target.closest('[data-swap]');
    if (sb) return openSwap(parseInt(sb.dataset.swap, 10));
    const mk = e.target.closest('[data-mark]');
    if (mk) {
      const [kind, rid] = mk.dataset.mark.split(':');
      toggleMark(kind, rid);
      return openRecipe(rid);
    }
    const um = e.target.closest('[data-unmark]');
    if (um) { const [kind, rid] = um.dataset.unmark.split(':'); return toggleMark(kind, rid); }
    const tab = e.target.closest('[data-tab]');
    if (tab) {
      track('tab', tab.dataset.tab);
      document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b === tab)));
      for (const name of ['plan', 'list', 'stores']) $('#tab-' + name).hidden = name !== tab.dataset.tab;
    }
  });
  modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });

  // Settings summary attached to feedback (only if the user leaves the box ticked). No personal data.
  window.SAL_APP = {
    context() {
      const s = state.settings;
      const r = state.result && !state.result.error ? state.result : null;
      return JSON.stringify({
        lang: I18N.lang,
        city: BR && BR.cities[s.city] ? BR.cities[s.city].he : undefined,
        branches: s.branches, chains: s.stores, mode: s.shopMode,
        people: s.people, budget: s.budget, total: r ? Math.round(r.total) : undefined,
        meals: s.meals, kosher: s.kosher, shabbat: s.shabbat, diet: s.diet,
        glutenFree: s.glutenFree, dairyFree: s.dairyFree, allergies: s.allergies, style: s.style,
        dataDate: liveInfo ? liveInfo.generated : 'sample',
      });
    },
  };

  // ---------- Boot ----------
  (async function boot() {
    I18N.translatePage();
    const saved = load();
    if (saved && saved.settings) {
      state.settings = Object.assign({}, SAL.DEFAULT_SETTINGS, saved.settings);
      state.checked = saved.checked || {};
    }
    if (BR) {
      // Make sure the saved city and branches still exist (branches close, files go missing).
      if (!BR.cities[state.settings.city]) state.settings.city = defaultCity();
      const valid = {};
      for (const [cid, id] of Object.entries(state.settings.branches || {})) {
        if (branchesIn(cid, state.settings.city).some(b => b.id === String(id))) valid[cid] = String(id);
      }
      state.settings.branches = Object.keys(valid).length ? valid : defaultBranches(state.settings.city);
      state.settings.stores = (state.settings.stores || []).filter(cid => state.settings.branches[cid]);
      if (!state.settings.stores.length) state.settings.stores = Object.keys(state.settings.branches);
    } else {
      // Saved stores may no longer exist (e.g. switching from sample to live prices).
      state.settings.stores = state.settings.stores.filter(id => STORE[id]);
      if (!state.settings.stores.length) state.settings.stores = SAL.DEFAULT_SETTINGS.stores.slice();
    }
    buildChips();
    writeForm(state.settings);
    const ok = await ensurePrices(state.settings);
    renderPriceSource();
    generate(ok && saved && saved.plan);
  })();
})();
