"""
Download today's official prices for every branch and write them for the app.

Usage:
    python update_prices.py                    # every branch of every chain (the daily job)
    python update_prices.py --city ירושלים      # only branches in one city (quick)
    python update_prices.py --limit 3          # only the first 3 branches per chain (testing)
    python update_prices.py --report           # print the matches for the default branches

Output (read by the app):
    data/branches.js           cities and branches of every chain
    data/prices/<chain>-<id>.json  matched ingredient prices for one branch
    data/prices.js             prices for the default branches, so the app works offline too

Standard library only (Python 3.9+).
"""
import argparse
import concurrent.futures as cf
import datetime as dt
import json
import os
import re
import statistics
import sys
import time
import urllib.parse
import urllib.request

import chains
import match

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, 'cache')
OUT = os.path.join(ROOT, 'data')
OUT_PRICES = os.path.join(OUT, 'prices')

CHAIN_NAMES = {'shufersal': ('Shufersal', 'שופרסל'), 'ramilevy': ('Rami Levy', 'רמי לוי'), 'carrefour': ('Carrefour', 'קרפור')}
def now_il():
    """Current time in Israel with its UTC offset (GitHub's servers run on UTC)."""
    try:
        from zoneinfo import ZoneInfo
        return dt.datetime.now(ZoneInfo('Asia/Jerusalem')).isoformat(timespec='minutes')
    except Exception:
        return dt.datetime.now().astimezone().isoformat(timespec='minutes')


ONLINE_ONLY = re.compile(r'אינטרנט|אונליין|online|מרלו"?ג|www\.|https?:', re.I)
MIN_MATCHED = 45  # a branch must stock at least this many of the recipe ingredients to be offered
LOCALITIES_URL = 'https://data.gov.il/api/3/action/datastore_search?resource_id=5c78e9fa-c2e2-4771-93ff-7f400a12f7ba&limit=5000'


def load_products():
    """Read the product catalogue from js/data.js so there is one source of truth."""
    src = open(os.path.join(ROOT, 'js', 'data.js'), encoding='utf-8').read()
    out = []
    pat = re.compile(r"^\s*P\('(\w+)',\s*'([^']*)',\s*'([^']*)',\s*'(\w+)',\s*'(\w+)',\s*([\d.]+),\s*([\d.]+)", re.M)
    for m in pat.finditer(src):
        out.append({'id': m.group(1), 'en': m.group(2), 'he': m.group(3), 'cat': m.group(4),
                    'unit': m.group(5), 'pack': float(m.group(6)), 'base': float(m.group(7))})
    if len(out) < 40:
        sys.exit('Could not read products from js/data.js')
    return out


def _cached_json(name, max_age_days, fetch):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name)
    if os.path.exists(path) and time.time() - os.path.getmtime(path) < max_age_days * 86400:
        return json.load(open(path, encoding='utf-8'))
    data = fetch()
    json.dump(data, open(path, 'w', encoding='utf-8'), ensure_ascii=False)
    return data


def localities():
    """Official locality codes -> names (Central Bureau of Statistics list on data.gov.il)."""
    def fetch():
        req = urllib.request.Request(LOCALITIES_URL, headers={'User-Agent': chains.UA})
        recs = json.load(urllib.request.urlopen(req, timeout=120))['result']['records']
        out = {}
        for r in recs:
            code = str(int(r['סמל_ישוב']))
            he = re.sub(r'\s+', ' ', r['שם_ישוב'].strip())
            he = re.sub(r'\s*\(\s*', ' (', he).replace(' )', ')')
            out[code] = {'he': he, 'en': (r.get('שם_ישוב_לועזי') or '').strip().title()}
        return out
    return _cached_json('localities.json', 30, fetch)


def catalogue(chain_ids):
    """Branch lists per chain. A chain whose site can't be reached is skipped, not fatal."""
    def fetch_for(cid):
        return lambda: chains.CHAINS[cid].branches(detailed=True)
    out = {}
    for cid in chain_ids:
        try:
            out[cid] = _cached_json(f'branchlist-{cid}.json', 1, fetch_for(cid))
        except Exception as e:
            print(f'!! {cid}: could not get the branch list ({e}); skipping this chain', file=sys.stderr)
    return out


# ---------------------------------------------------------------- per-branch work (runs in worker processes)
_PRODUCTS = None


def process_branch(job):
    """Download, parse and match one branch. Returns a small summary dict."""
    global _PRODUCTS
    cid, sid, force = job
    if _PRODUCTS is None:
        _PRODUCTS = load_products()
    path = os.path.join(OUT_PRICES, f'{cid}-{sid}.json')
    if not force and os.path.exists(path) and dt.date.fromtimestamp(os.path.getmtime(path)) == dt.date.today():
        d = json.load(open(path, encoding='utf-8'))
        return {'chain': cid, 'id': sid, 'ok': True, 'items': d['items'], 'matched': len(d['prices']), 'fetched': d['fetched'], 'cached': True}
    t0 = time.time()
    try:
        items = None
        for attempt in range(2):
            try:
                items = chains.parse_prices(chains.CHAINS[cid].price_file(sid))
                break
            except Exception:
                if attempt:
                    raise
                time.sleep(3)
        if len(items) < 300:
            raise RuntimeError(f'only {len(items)} items; file looks incomplete')
        prices = {}
        for p in _PRODUCTS:
            m = match.match_product(p, items)
            if m:
                m.pop('candidates', None)
                prices[p['id']] = m
        fetched = now_il()
        with open(path, 'w', encoding='utf-8') as f:
            json.dump({'chain': cid, 'id': sid, 'fetched': fetched, 'items': len(items), 'prices': prices}, f, ensure_ascii=False, separators=(',', ':'))
        return {'chain': cid, 'id': sid, 'ok': True, 'items': len(items), 'matched': len(prices), 'fetched': fetched, 'secs': round(time.time() - t0, 1)}
    except Exception as e:
        return {'chain': cid, 'id': sid, 'ok': False, 'error': str(e)[:200]}


# ---------------------------------------------------------------- outputs
def estimate_missing(by_chain_prices, chain_ids):
    """Fill ingredients a branch's file lacks with the median of the other branches (marked estimated)."""
    for pid, by_chain in by_chain_prices.items():
        known = sorted(m['price'] for m in by_chain.values())
        if not known:
            continue
        n = len(known)
        mid = known[n // 2] if n % 2 else (known[n // 2 - 1] + known[n // 2]) / 2
        for cid in chain_ids:
            if cid not in by_chain:
                by_chain[cid] = {'price': round(mid, 2), 'estimated': True}


def write_default_bundle(default_branches, cat, locs):
    out = {'generated': now_il(), 'stores': {}, 'prices': {}}
    for cid, sid in default_branches.items():
        path = os.path.join(OUT_PRICES, f'{cid}-{sid}.json')
        if not os.path.exists(path):
            continue
        d = json.load(open(path, encoding='utf-8'))
        b = cat.get(cid, {}).get(str(sid), {})
        en, he = CHAIN_NAMES[cid]
        out['stores'][cid] = {'name': en, 'he': he, 'branchId': str(sid), 'branch': b.get('name', ''),
                              'city': b.get('city', ''), 'fetched': d['fetched'], 'items': d['items']}
        for pid, m in d['prices'].items():
            out['prices'].setdefault(pid, {})[cid] = m
    if not out['stores']:
        print('!! no price files for the default branches; data/prices.js not updated', file=sys.stderr)
        return
    estimate_missing(out['prices'], list(out['stores']))
    with open(os.path.join(OUT, 'prices.js'), 'w', encoding='utf-8') as f:
        f.write("// Generated by backend/update_prices.py. Prices for the default branches. Do not edit.\n")
        f.write("(typeof window !== 'undefined' ? window : globalThis).SAL_LIVE_PRICES = "
                + json.dumps(out, ensure_ascii=False, indent=1) + ';\n')


def write_catalogue(cat, locs, results, default_branches):
    status = {(r['chain'], r['id']): r for r in results}
    # Keep branches processed on earlier runs (e.g. when this run used --city).
    branches = {}
    cities = {}
    all_prices = {}
    for cid, blist in cat.items():
        branches[cid] = []
        for sid, b in sorted(blist.items(), key=lambda x: int(x[0])):
            path = os.path.join(OUT_PRICES, f'{cid}-{sid}.json')
            r = status.get((cid, sid))
            if r and not r['ok']:
                has = False
            else:
                has = os.path.exists(path)
            if not has:
                continue  # no usable price file: don't offer this branch
            if ONLINE_ONLY.search(f"{b['name']} {b['address']}"):
                continue  # online-order warehouses aren't stores people can walk into
            d = json.load(open(path, encoding='utf-8'))
            if len(d['prices']) < MIN_MATCHED:
                continue  # pharmacies (Shufersal BE), kiosks and tiny express shops: not a full grocery
            fetched = d['fetched']
            code = b['city'] if b['city'] in locs else ''
            branches[cid].append({'id': sid, 'name': b['name'], 'address': b['address'], 'city': code, 'fetched': fetched,
                                  'items': d['items'], 'matched': len(d['prices'])})
            if code:
                cities[code] = locs[code]
            for pid, m in d['prices'].items():
                all_prices.setdefault(pid, []).append(m['price'])
    data = {
        'generated': now_il(),
        'chains': {cid: {'name': CHAIN_NAMES[cid][0], 'he': CHAIN_NAMES[cid][1]} for cid in cat},
        'cities': cities,
        'branches': branches,
        'defaults': default_branches,
        # Nationwide median price of each ingredient's standard pack: the app's last-resort
        # estimate when none of the chosen branches has a match for it.
        'medians': {pid: round(statistics.median(v), 2) for pid, v in all_prices.items()},
    }
    with open(os.path.join(OUT, 'branches.js'), 'w', encoding='utf-8') as f:
        f.write("// Generated by backend/update_prices.py. Cities and branches with price files. Do not edit.\n")
        f.write("(typeof window !== 'undefined' ? window : globalThis).SAL_BRANCHES = "
                + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
    return data


def report(default_branches, products):
    for cid, sid in default_branches.items():
        path = os.path.join(OUT_PRICES, f'{cid}-{sid}.json')
        if not os.path.exists(path):
            print(f'{cid}: no file for branch {sid}')
            continue
        d = json.load(open(path, encoding='utf-8'))
        for p in products:
            m = d['prices'].get(p['id'])
            if m:
                size = f"{m['itemSize']:g}" if m.get('itemSize') else 'kg'
                print(f"{cid:10} {p['id']:15} ₪{m['price']:7.2f}  (sample ₪{p['base']:.2f})  ← {m['item']} [{size}] ₪{m['itemPrice']}")
            else:
                print(f"{cid:10} {p['id']:15} -- no match")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--city', help='only branches in this city (Hebrew name or locality code)')
    ap.add_argument('--chains', nargs='+', choices=list(chains.CHAINS), default=list(chains.CHAINS))
    ap.add_argument('--limit', type=int, help='at most N branches per chain')
    ap.add_argument('--workers', type=int, default=6)
    ap.add_argument('--force', action='store_true', help="re-download even if today's file exists")
    ap.add_argument('--report', action='store_true')
    a = ap.parse_args()

    cfg = json.load(open(os.path.join(HERE, 'config.json'), encoding='utf-8'))
    default_branches = cfg['branches']
    products = load_products()
    if a.report:
        report(default_branches, products)
        return

    os.makedirs(OUT_PRICES, exist_ok=True)
    locs = localities()
    cat = catalogue(a.chains)
    if not cat:
        sys.exit('No chain could be reached.')

    jobs = []
    for cid in cat:
        ids = sorted(cat[cid], key=int)
        if a.city:
            want = a.city.strip()
            ids = [i for i in ids if cat[cid][i]['city'] == want or locs.get(cat[cid][i]['city'], {}).get('he') == want]
        if a.limit:
            ids = ids[:a.limit]
        if str(default_branches.get(cid)) not in ids and not a.city and not a.limit:
            ids.append(str(default_branches[cid]))
        jobs += [(cid, i, a.force) for i in ids]
    # Always include the default branches so data/prices.js stays fresh.
    for cid, sid in default_branches.items():
        if cid in cat and (cid, str(sid), a.force) not in jobs:
            jobs.append((cid, str(sid), a.force))

    print(f'Processing {len(jobs)} branches with {a.workers} workers...')
    t0 = time.time()
    results = []
    with cf.ProcessPoolExecutor(max_workers=a.workers) as ex:
        for n, r in enumerate(ex.map(process_branch, jobs), 1):
            results.append(r)
            if not r['ok']:
                print(f"  !! {r['chain']} {r['id']}: {r['error']}")
            if n % 25 == 0 or n == len(jobs):
                print(f'  {n}/{len(jobs)} done ({time.time() - t0:.0f}s)')

    ok = [r for r in results if r['ok']]
    by_chain = {}
    for r in ok:
        by_chain.setdefault(r['chain'], []).append(r['matched'])
    for cid, ms in by_chain.items():
        print(f'{cid}: {len(ms)} branches, matched {min(ms)}–{max(ms)} of {len(products)} ingredients')
    print(f'{len(results) - len(ok)} branches failed')

    data = write_catalogue(cat, locs, results, default_branches)
    write_default_bundle(default_branches, cat, locs)
    print(f"Wrote data/branches.js ({sum(len(v) for v in data['branches'].values())} branches in {len(data['cities'])} cities), "
          f'data/prices/*.json and data/prices.js in {time.time() - t0:.0f}s')


if __name__ == '__main__':
    main()
