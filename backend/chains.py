"""
Download official price files from Israeli supermarket chains.

Under Israel's Food Act (price transparency), large chains publish their full
price lists (PriceFull), promotions (PromoFull) and branch lists (Stores) as
public files every day. Each chain hosts them differently, so each one gets a
small adapter here. Standard library only.

Every adapter offers:
    branches()             -> {store_id: "branch name, city"}
    price_file(store_id)   -> raw bytes of the newest PriceFull file for that branch
"""
import datetime as dt
import functools
import gzip
import html
import http.cookiejar
import json
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
import io

UA = 'Mozilla/5.0 (Sal meal planner; price-transparency reader)'
TIMEOUT = 120


def _opener(cookies=False):
    handlers = [urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())] if cookies else []
    op = urllib.request.build_opener(*handlers)
    op.addheaders = [('User-Agent', UA)]
    return op


def decompress(data: bytes) -> bytes:
    if data[:2] == b'\x1f\x8b':
        return gzip.decompress(data)
    if data[:2] == b'PK':
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            return z.read(z.namelist()[0])
    return data


def parse_xml(data: bytes) -> ET.Element:
    """Parse XML that may be UTF-8, UTF-16 or windows-1255, with or without a BOM."""
    data = decompress(data)
    if data[:2] in (b'\xff\xfe', b'\xfe\xff'):
        text = data.decode('utf-16')
    else:
        try:
            text = data.decode('utf-8-sig')
        except UnicodeDecodeError:
            text = data.decode('cp1255')
    text = re.sub(r'^\s*<\?xml[^>]*\?>', '', text)
    return ET.fromstring(text)


def _lower_tags(root):
    for el in root.iter():
        if isinstance(el.tag, str):
            el.tag = el.tag.lower()
    return root


def parse_stores(data: bytes, detailed=False) -> dict:
    """{store_id: label}, or with detailed=True {store_id: {name, address, city}}.
    `city` is usually the official locality code (e.g. '3000' = Jerusalem)."""
    root = _lower_tags(parse_xml(data))
    out = {}
    for st in root.iter():
        if st.tag not in ('store', 'branch'):
            continue
        sid = (st.findtext('storeid') or '').strip()
        if not sid.isdigit():
            continue
        name = re.sub(r'\s+', ' ', (st.findtext('storename') or '').strip())
        city = (st.findtext('city') or '').strip()
        address = re.sub(r'\s+', ' ', (st.findtext('address') or '').strip())
        if detailed:
            out[str(int(sid))] = {'name': name, 'address': address, 'city': city}
        else:
            out[str(int(sid))] = name if not city or city.isdigit() or city in name else f'{name}, {city}'
    return out


def parse_prices(data: bytes) -> list:
    """Return a list of item dicts from a PriceFull file."""
    root = _lower_tags(parse_xml(data))
    items = []
    for it in root.iter():
        if it.tag not in ('item', 'product'):
            continue
        g = lambda k: (it.findtext(k) or '').strip()
        try:
            price = float(g('itemprice'))
        except ValueError:
            continue
        def num(k):
            try:
                return float(g(k))
            except ValueError:
                return 0.0
        items.append({
            'code': g('itemcode'),
            'name': html.unescape(g('itemname') or g('manufactureritemdescription')),
            'maker': g('manufacturername') or g('manufacturename'),
            'qty': num('quantity'),
            'unit': g('unitqty') or g('unitofmeasure'),
            'weighted': g('bisweighted') in ('1', 'true'),
            'price': price,
            'unit_price': num('unitofmeasureprice'),
            'unit_of_measure': g('unitofmeasure'),
            'updated': g('priceupdatedate') or g('priceupdatetime'),
            'item_type': g('itemtype'),
        })
    return items


# ---------------------------------------------------------------- Shufersal
class Shufersal:
    id = 'shufersal'
    BASE = 'https://prices.shufersal.co.il'

    def _list(self, cat, store=0):
        op = _opener()
        rows = []
        for page in range(1, 40):
            url = f'{self.BASE}/FileObject/UpdateCategory?catID={cat}&storeId={store}&page={page}'
            s = op.open(url, timeout=TIMEOUT).read().decode('utf-8', 'replace')
            found = [html.unescape(u) for u in re.findall(r'href="(https://pricesprodpublic[^"]+)"', s)]
            rows += found
            if store or not found or f'page={page + 1}' not in s:
                break
        return rows

    def stores_raw(self):
        return _opener().open(self._list(5)[0], timeout=TIMEOUT).read()

    def price_file(self, store_id):
        links = self._list(2, int(store_id))
        if not links:
            raise RuntimeError(f'Shufersal: no PriceFull file for branch {store_id}')
        links.sort(key=lambda u: re.search(r'-(\d{8}-\d{6})', u).group(1), reverse=True)
        return _opener().open(links[0], timeout=TIMEOUT).read()


# ------------------------------------------------- publishedprices.co.il (Rami Levy, ...)
class PublishedPrices:
    BASE = 'https://url.publishedprices.co.il'

    def __init__(self, chain_id, username):
        self.id = chain_id
        self.username = username
        self._session = None

    def _login(self):
        if self._session:
            return self._session
        op = _opener(cookies=True)
        h = op.open(self.BASE + '/login', timeout=TIMEOUT).read().decode()
        tok = re.search(r'name="csrftoken"\s+content="([^"]+)"', h).group(1)
        form = {'username': self.username, 'password': '', 'csrftoken': tok, 'r': '', 'Submit': 'Sign in'}
        h = op.open(self.BASE + '/login/user', data=urllib.parse.urlencode(form).encode(), timeout=TIMEOUT).read().decode()
        tok = re.search(r'name="csrftoken"\s+content="([^"]+)"', h).group(1)
        self._session = (op, tok)
        return self._session

    def _ls(self, query):
        op, tok = self._login()
        form = {'sEcho': 1, 'iDisplayStart': 0, 'iDisplayLength': 100000, 'sSearch': query, 'cd': '/', 'csrftoken': tok}
        d = op.open(self.BASE + '/file/json/dir', data=urllib.parse.urlencode(form).encode(), timeout=TIMEOUT).read()
        return [x['name'] for x in json.loads(d)['aaData']]

    def _get(self, name):
        op, _ = self._login()
        return op.open(self.BASE + '/file/d/' + urllib.parse.quote(name), timeout=TIMEOUT).read()

    def stores_raw(self):
        files = sorted(self._ls('Stores'))
        if not files:
            raise RuntimeError(f'{self.id}: no Stores file')
        return self._get(files[-1])

    def price_file(self, store_id):
        sid = f'{int(store_id):03d}'
        files = []
        for attempt in range(3):  # the portal's listing is occasionally incomplete
            files = [f for f in self._ls('PriceFull') if re.search(rf'-{sid}-\d{{8}}', f)]
            if files:
                break
            self._session = None
        if not files:
            raise RuntimeError(f'{self.id}: no PriceFull file for branch {store_id}')
        files.sort(key=lambda f: re.search(r'-(\d{8}-?\d{4,6})', f).group(1), reverse=True)
        return self._get(files[0])


# ---------------------------------------------------------------- Carrefour
class Carrefour:
    id = 'carrefour'
    BASE = 'https://prices.carrefour.co.il'

    @functools.lru_cache(maxsize=8)
    def _files(self, day):
        s = _opener().open(f'{self.BASE}/?date={day:%Y%m%d}', timeout=TIMEOUT).read().decode('utf-8', 'replace')
        m = re.search(r"const path = '([^']*)';\s*const files = (\[.*?\]);", s, re.S)
        if not m:
            return '', []
        return m.group(1), [f['name'] for f in json.loads(m.group(2))]

    def _latest(self, pattern):
        today = dt.date.today()
        for back in range(0, 4):
            path, files = self._files(today - dt.timedelta(days=back))
            hits = sorted(f for f in files if re.search(pattern, f))
            if hits:
                return f'{self.BASE}/{path}/{hits[-1]}'
        raise RuntimeError(f'Carrefour: no file matching {pattern}')

    def stores_raw(self):
        return _opener().open(self._latest(r'^Stores'), timeout=TIMEOUT).read()

    def price_file(self, store_id):
        url = self._latest(rf'^PriceFull\d+-\d+-{int(store_id):03d}-')
        return _opener().open(url, timeout=TIMEOUT).read()


class _Branches:
    def branches(self, detailed=False):
        return parse_stores(self.stores_raw(), detailed)


for _cls in (Shufersal, PublishedPrices, Carrefour):
    _cls.branches = _Branches.branches

CHAINS = {
    'shufersal': Shufersal(),
    'ramilevy': PublishedPrices('ramilevy', 'RamiLevi'),
    'carrefour': Carrefour(),
}
