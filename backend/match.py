"""
Match Sal's generic ingredients (e.g. "crushed tomatoes, 800 g") to real
products in each chain's price file, and work out a comparable price.

How a match is chosen for one ingredient at one branch:
  1. Keep items whose name matches `inc` and doesn't match `exc`.
  2. Work out each item's size (from the name, or the Quantity/Unit fields).
  3. Keep items whose size is in the allowed range (`size`), or weighted items
     for produce sold by the kg.
  4. Drop prices that are implausible compared with the reference price
     (catches data errors in the feeds, e.g. "400 liters" of tomatoes).
  5. Pick the lowest price per gram / ml / unit.
The result is the price of Sal's standard pack size at that per-unit price,
plus the real product that was matched, so the shopping list can show it.
"""
import re

# id: rule
#   inc   regex the item name must match
#   exc   regex the item name must NOT match
#   kg    True = produce sold by weight; price is per kg
#   size  (min, max) acceptable package size in the product's unit (g / ml / pcs)
#   count regex that must appear for count-based items (eggs, pitas)
ORGANIC = r'אורגני|ביו\b'
# Pet food shows up in searches for salmon, tuna, chicken...
PETS = re.compile(r'פריסקיז|פרמיו|ויסקס|פדיגרי|פנסי פיסט|לה קט|פיין קט|דנטלייף|חתול|כלב')
RULES = {
    # ---------------- produce (by weight)
    'tomato':       {'inc': r'^עגבני(ה|ות)\b', 'exc': r'שרי|תמר|מרוסק|קצוץ|מקולפ|רסק|יבש|ממרח|רוטב|שימור|ארוז|מגי|' + ORGANIC, 'kg': True},
    'cucumber':     {'inc': r'^מלפפון\b', 'exc': r'בייבי|במלח|בחומץ|כבוש|ממרח|' + ORGANIC, 'kg': True},
    'onion':        {'inc': r'^בצל (יבש|לבן|צהוב)|^בצל$', 'exc': r'ירוק|מטוגן|קצוץ|אדום|' + ORGANIC, 'kg': True},
    'potato':       {'inc': r'^תפו?ח.? ?אדמה|^תפו["״]?א\b', 'exc': r'מקולפ|למיקרו|כסביה|בטטה|צ\'יפס|פירה|' + ORGANIC, 'kg': True},
    'sweet_potato': {'inc': r'^בטטה', 'exc': r'מקולפ|צ\'יפס|קפוא|' + ORGANIC, 'kg': True},
    'carrot':       {'inc': r'^גזר\b', 'exc': r'גמדי|בייבי|מגורר|מקולף|מיץ|' + ORGANIC, 'kg': True},
    'pepper':       {'inc': r'^פלפל (אדום|צהוב|כתום)', 'exc': r'חריף|צ\'ילי|שושקה|ממולא|קלוי|קלויה|בייבי|מיני|כבוש|' + ORGANIC, 'kg': True},
    'eggplant':     {'inc': r'^חציל', 'exc': r'סלט|קלוי|ממרח|בלאדי|' + ORGANIC, 'kg': True},
    'zucchini':     {'inc': r'^קישוא', 'exc': r'מגורר|' + ORGANIC, 'kg': True},
    'lemon':        {'inc': r'^לימון', 'exc': r'מיץ|ליים|כבוש|מלח|תרכיז|' + ORGANIC, 'kg': True},
    'banana':       {'inc': r'^בננ', 'exc': r'מיובש|צ\'יפס|' + ORGANIC, 'kg': True},
    'apple':        {'inc': r'^תפוח (עץ )?(גאלה|פינק|סמיט|זהוב|יונתן|אדום|ענבר|חרמון|גרני|מוטסו|סטארקינג)', 'exc': r'מיץ|רסק|מיובש|' + ORGANIC, 'kg': True},
    'avocado':      {'inc': r'^אבוקדו', 'exc': r'ממרח|קפוא|' + ORGANIC, 'kg': True},
    'garlic':       {'inc': r'^שום\b', 'exc': r'כתוש|קלוי|גבישי|אבקה|מיובש|ממרח|שמן|קפוא|שחור|' + ORGANIC, 'kg': True},
    'parsley':      {'inc': r'^פטרוזיליה', 'exc': r'שורש|מיובש|קפוא|קוביות|' + ORGANIC, 'size': (1, 1)},
    'cilantro':     {'inc': r'^כוסברה', 'exc': r'מיובש|קפוא|קוביות|זרעי|טחונה|' + ORGANIC, 'size': (1, 1)},
    'mushroom':     {'inc': r'^פטריות? (שמפיניון|לבנות|לבן)', 'exc': r'שימור|קפוא|פרוס|חתוכ|פורטבלו|' + ORGANIC, 'size': (200, 500)},

    # ---------------- dairy & eggs
    'eggs':         {'inc': r'ביצים|ביצה|ביצי משק', 'exc': r'קינדר|שוקו|הפתעה|חופש|אורגני|אומגה|קוויל|שליו|פסטה|אטריות|מבושל|סלט', 'size': (12, 12), 'count': r'\b12\b|תריסר'},
    'milk':         {'inc': r'^חלב .*3(\.0)?%|^חלב 3', 'exc': r'שוקו|סויה|שקדים|אורז|שיבולת|לקטוז|אורגני|עמיד|מועשר|דל|קפה', 'size': (900, 2000)},
    'white_cheese': {'inc': r'^גבינה לבנה.*5%|^גבינה לבנה 5', 'exc': r'עיזים|זיתים|שמנת|ללא לקטוז|אורגני', 'size': (200, 500)},
    'yellow_cheese':{'inc': r'^גבינה צהובה|^(עמק|גאודה|גבינת גאודה|אמנטל).*פרוס', 'exc': r'מגורר|טבעונ|ללא לקטוז|עיזים', 'size': (150, 500)},
    'feta':         {'inc': r'^(גבינה |גבינת )?בולגרית', 'exc': r'למריחה|תבלינ|עיזים|כבשים|ללא לקטוז|קוביות בשמן', 'size': (200, 500)},
    'yogurt':       {'inc': r'יוגורט יווני', 'exc': r'פירות|תות|אפרסק|וניל|דבש|מנגו|שקדים|טבעונ|חלבון|PRO', 'size': (400, 1000)},
    'labane':       {'inc': r'^לבנה\b', 'exc': r'כדורי|בשמן|עיזים|זעתר|שום', 'size': (200, 500)},
    'parmesan':     {'inc': r'^(גבינת |גבינה )?(פרמזן|פרמג\'יאנו|גראנה)|(פתיתי|מגורר).*פרמזן|פרמזן (מגורר|פתיתים|גוש)', 'exc': r'קרקר|רוטב|חטיף|ממרח|פסטו|רביולי|ניוקי|טורטליני|בטעם', 'size': (80, 300)},
    'sour_cream':   {'inc': r'^שמנת חמוצה', 'exc': r'בצל|שום|ללא לקטוז|[23]\d%', 'size': (180, 500)},

    # ---------------- meat & fish
    'chicken_breast': {'inc': r'חזה עוף', 'exc': r'שניצל|נקניק|פסטרמה|מתובל|מעושן|פרוס|קפוא|בציפוי|מוקפץ|אורגני|כבד', 'kg': True},
    'chicken_thigh':  {'inc': r'פרגית|פרגיות', 'exc': r'נקניק|קבב|המבורגר|שניצל|ממולא|רבעי|שיפוד|מתובל|קפוא|בציפוי|שווארמה|מרינד|אורגני', 'kg': True},
    'drumsticks':     {'inc': r'^שוקיים|^שוק עוף|^שוקי עוף', 'exc': r'מתובל|קפוא|הודו|אורגני|מעושנ', 'kg': True},
    'ground_beef':    {'inc': r'בשר (בקר )?טחון|טחון בקר', 'exc': r'עוף|הודו|קפוא|כבש|טבעונ|צמחי', 'size': (400, 1000)},
    'beef_stew':      {'inc': r'גולאש|בשר לבישול|צלי כתף|כתף בקר', 'exc': r'מעושנ|פרוס|נקניק|מפולפל|פסטרמה|קרפצ|קפוא|עוף|הודו|תבלין|מרק', 'kg': True},
    'salmon':         {'inc': r'פילה סלמון|נתחי.*סלמון|מנות סלמון|סלמון (טרי|נורבגי|פילה)', 'exc': r'קציצ|קוביות|במיץ|בשמן|ברוטב|שימור|מעושן|קפוא|נורבגי פרוס|גראבלקס|סשימי|שימורים|ממרח|קציצ', 'kg': True},
    'tilapia':        {'inc': r'פילה (אמנון|מושט|נסיכת)|אמנון פילה', 'exc': r'בציפוי|מתובל|מעושן', 'size': (400, 1000)},
    'tuna':           {'inc': r'טונה.*שמן', 'exc': r'צ\'ילי|לימון|פלפל|שום|עם |סלט|במים|ברוטב|מעושנ|סטייק|פילה טונה אדומה|ממרח|לחתולים|חתול', 'size': (300, 800)},

    # ---------------- bakery & grains
    'bread':       {'inc': r'^לחם אחיד', 'exc': r'קל|מלא', 'size': (700, 800)},
    'pita':        {'inc': r'^פיתות?\b', 'exc': r'מלאה|כוסמין|קטנות|ללא גלוטן|מיני|צ\'יפס|קפוא', 'size': (8, 12), 'count': r'\b(8|10|12)\b'},
    'challah':     {'inc': r'^חלה\b|^חלות\b', 'exc': r'מתוקה|מיני|קטנה|כוסמין|קפוא', 'size': (1, 1)},
    'flour':       {'inc': r'^קמח (לבן|חיטה|רגיל)|^קמח \d', 'exc': r'מלא|כוסמין|תופח|ללא גלוטן|תירס|אורז|שקדים|לפיצה|לעוגות', 'size': (900, 1100)},
    'breadcrumbs': {'inc': r'פירורי לחם', 'exc': r'ללא גלוטן|פנקו', 'size': (300, 1000)},
    'pasta':       {'inc': r'^(פסטה|ספגטי|פנה|פוזילי|ספירלות|קונכיות)', 'exc': r'מלאה|ללא גלוטן|כוסמין|רוטב|ממולא|טריה|עדשים|חומוס|ירקות|קטנה', 'size': (400, 1000)},
    'ptitim':      {'inc': r'פתיתים', 'exc': r'מלאים|כוסמין|ללא גלוטן|תירס|ירקות', 'size': (400, 1000)},
    'oats':        {'inc': r'שיבולת שועל|קוואקר', 'exc': r'משקה|חלב|דייסה מוכנה|טבעונ|עוגיות|גרנולה|חטיף|מהיר|קמח|בטעם', 'size': (400, 1000)},
    'rice':        {'inc': r'^אורז (לבן|פרסי|יסמין|בסמטי|עגול|ארוך|מוצ\'י)|^אורז\b', 'exc': r'מלא|פריך|פריכיות|חטיף|קמח|משקה|פודינג|אדום|שחור|בשקיות|מוכן|מבושל|נודלס|אטריות|מיקרו', 'size': (900, 1100)},
    'quinoa':      {'inc': r'^קינואה', 'exc': r'קמח|פריכיות|תבשיל|מבושל|מוכן|חטיף', 'size': (400, 1000)},

    # ---------------- legumes, cans, spreads, oils
    'lentils':     {'inc': r'עדשים (חומות|ירוקות|שחורות)', 'exc': r'מבושל|שימור|קופסה|פסטה|תבשיל', 'size': (400, 1000)},
    'red_lentils': {'inc': r'עדשים (כתומות|אדומות)', 'exc': r'מבושל|שימור|פסטה|מרק|תבשיל', 'size': (400, 1000)},
    'chickpeas':   {'inc': r'חומוס (גרגרים|יבש|ספרדי)|גרגרי חומוס (יבש|טעם הטבע|להכנת)', 'exc': r'מבושל|שימור|קופסה|מוכן|מוקפא|קפוא|קלוי|ממרח|פסטה', 'size': (400, 1000)},
    'chickpeas_can': {'inc': r'גרגרי חומוס|חומוס (גרגרים|מבושל)|חומוס בשימור', 'exc': r'להכנת|מוקפא|קפוא|טעם הטבע|יבש|קלוי|ממרח|פסטה|קמח', 'size': (400, 600)},
    'crushed_tom': {'inc': r'^עגבניות (מרוסקות|מקולפות|חתוכות)', 'exc': r'בזיל|שום|פיקנטי|צ\'ילי|אורגני|עם', 'size': (380, 850)},
    'corn':        {'inc': r'^תירס', 'exc': r'ואקום|בווא|קפוא|קלחי|קלח|פופקורן|שלישיית|קמח|פתיתי|חטיף|מתוק בקופסה קטנה|גמדי|קונפלקס', 'size': (300, 600)},
    'tahini':      {'inc': r'^טחינה (גולמית|משולשת|100|אתיופית)|^טחינה\b', 'exc': r'מוכנה|סלט|חלבה|מלאה|שום|לימון|ממרח|קקאו|אורגני', 'size': (400, 1000)},
    'hummus':      {'inc': r'^(סלט )?חומוס( עם טחינה| אסלי| אחלה| צבר| ביתי|$| \d)', 'exc': r'גרגרי|יבש|פיקנטי|צנובר|פטריות|מסבחה|חריף|גרגרים|מבושל|ענק|קמח', 'size': (300, 800)},
    'tofu':        {'inc': r'^טופו', 'exc': r'מעושן|מתובל|ממרח|רוטב|קציצ|נקניק|רך', 'size': (250, 500)},
    'soy_sauce':   {'inc': r'רוטב סויה|^סויה (סוס|רוטב)', 'exc': r'דל|תריאקי|מתוק|שום|פטריות', 'size': (150, 600)},
    'olive_oil':   {'inc': r'^שמן זית', 'exc': r'מזוכך|פומאס|מאור|נרות|הדלקה|להדלקת|ספריי|מתובל|שום|צ\'ילי|רוזמרין|לימון|טרטופו', 'size': (700, 1000)},
    'canola':      {'inc': r'^שמן קנולה', 'exc': r'ספריי', 'size': (900, 2000)},
    'silan':       {'inc': r'סילאן|דבש תמרים', 'exc': r'ממרח|חטיף|עוגיות|שוקולד', 'size': (300, 600)},
    'honey':       {'inc': r'^דבש\b', 'exc': r'מלכות|מזון|פרופוליס|תמרים|סילאן|עוגה|עוגת|עוגיות|חרדל|ממרח|חטיף|תה', 'size': (300, 1000)},
    'walnuts':     {'inc': r'אגוזי? מלך', 'exc': r'סוכר|מסוכר|עוגה|ממרח|בשוקולד|חטיף', 'size': (100, 500)},
    # pork & shrimp are not sold at these (kosher) branches; leave them unmatched.
}

UNIT_G = {'גרם', 'גרמים', 'ג', "ג'", 'גר', "גר'"}
UNIT_KG = {'קילוגרם', 'קילו', 'ק"ג', 'קג', 'ק״ג', 'קילוגרמים'}
UNIT_ML = {'מ"ל', 'מל', 'מיליליטר', 'מ״ל', 'מיליליטרים'}
UNIT_L = {'ליטר', 'ליטרים', "ל'"}
UNIT_PCS = {'יחידות', 'יחידה', 'יח', "יח'", 'יח\''}

NAME_SIZE = re.compile(r'(\d+(?:\.\d+)?)\s*(ק"ג|ק״ג|קג|קילו|גרם|גר\'?|ג\'|ג(?=\b|$)|מ"ל|מ״ל|מל|ליטר|ל\'|ל(?=\b|$)|יח\'?|יחידות)')


def _norm_unit(u):
    u = (u or '').strip().strip('.').replace('׳', "'")
    u = re.sub(r'^\d+\s*', '', u)  # "100 גרם" -> "גרם", "1קילוגרם" -> "קילוגרם"
    if u in UNIT_G: return 'g', 1
    if u in UNIT_KG: return 'g', 1000
    if u in UNIT_ML: return 'ml', 1
    if u in UNIT_L: return 'ml', 1000
    if u in UNIT_PCS: return 'pcs', 1
    return None, None


def item_size(it):
    """Return (dimension, amount) with dimension in g / ml / pcs, or (None, None)."""
    m = None
    for m in NAME_SIZE.finditer(it['name']):
        pass  # take the last size mentioned in the name
    if m:
        dim, mult = _norm_unit(m.group(2))
        if dim:
            return dim, float(m.group(1)) * mult
    for u in (it.get('unit'), it.get('unit_of_measure')):
        dim, mult = _norm_unit(u)
        if dim and it['qty'] > 0:
            amt = it['qty'] * mult
            # Feeds sometimes say "400 liters" when they mean 400 ml/g.
            if mult == 1000 and it['qty'] >= 20:
                amt = it['qty']
            return dim, amt
    return None, None


def match_product(product, items):
    """Return the best match for one Sal product in one branch, or None."""
    rule = RULES.get(product['id'])
    if not rule:
        return None
    inc = re.compile(rule['inc'])
    exc = re.compile(rule['exc']) if rule.get('exc') else None
    cnt = re.compile(rule['count']) if rule.get('count') else None
    ref_per_unit = product['base'] / product['pack']  # sample price per g/ml/pcs (or per g for kg items)
    candidates = []
    for it in items:
        name = it['name']
        if not inc.search(name) or (exc and exc.search(name)) or PETS.search(name):
            continue
        if it['price'] <= 0:
            continue
        if rule.get('kg'):
            if it['weighted']:
                per_unit = it['price'] / 1000  # weighted items are priced per kg
                size = None
            else:
                dim, amt = item_size(it)
                # Pre-packed items must be a real cooking quantity, not a 150 g deli pack.
                if dim != 'g' or not amt or amt < (400 if product['cat'] == 'meat' else 150):
                    continue  # pre-packed produce must state a weight
                per_unit = it['price'] / amt
                size = amt
        else:
            lo, hi = rule['size']
            if product['unit'] in ('pcs', 'bunch'):
                if cnt:
                    if not cnt.search(name):
                        continue
                    amt = float(re.search(r'\d+', cnt.search(name).group(0)).group(0)) if re.search(r'\d+', cnt.search(name).group(0)) else 12
                else:
                    amt = 1
                if not (lo <= amt <= hi):
                    continue
            else:
                dim, amt = item_size(it)
                want = 'ml' if product['unit'] == 'ml' else 'g'
                if dim is None or amt is None:
                    continue
                if dim != want and not ({dim, want} == {'g', 'ml'}):
                    continue
                if not (lo <= amt <= hi):
                    continue
            per_unit = it['price'] / amt
            size = amt
        # Sanity check against the reference price: reject feed errors and odd items.
        if not (0.35 * ref_per_unit <= per_unit <= 3.0 * ref_per_unit):
            continue
        candidates.append((per_unit, it, size))
    if not candidates:
        return None
    candidates.sort(key=lambda c: c[0])
    per_unit, it, size = candidates[0]
    return {
        'price': round(per_unit * product['pack'], 2),   # price of Sal's standard pack
        'item': it['name'],
        'code': it['code'],
        'itemPrice': it['price'],
        'itemSize': size,
        'weighted': bool(rule.get('kg')) and it['weighted'],
        'candidates': len(candidates),
    }
