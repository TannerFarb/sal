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
ORGANIC = r'אורגני|אורגנ|ביו\b'
# Never food we want: pet food (shows up for salmon, tuna, chicken), soap, candles, cosmetics.
NONFOOD = r'פריסקיז|פרמיו|ויסקס|פדיגרי|פנסי פיסט|לה קט|פיין קט|דנטלייפ|חתול|כלב|סבונ|שמפו|קרמ |תחליב|נרות|למאור|מאור|דאודורנט'
# Rami Levy cuts names at ~20 characters, so "קפוא" (frozen) can arrive as "קפו" or "קפ" at the end.
FROZEN = r'קפוא|מוקפא|קפו?$|קפו\s'
# Hebrew final letters are normalised before matching (see norm()), so rules use regular letters
# (e.g. 'מעושנ' matches both 'מעושן' and 'מעושנת').
RULES = {
    # ---------------- produce (by weight)
    'tomato':       {'inc': r'^עגבני(ה|ות)\b', 'exc': r'שרי|תמר|מרוסק|קצוצ|מקולפ|רסק|יבש|ממרח|רוטב|שימור|ארוז|מגי|פרוס|במיצ|' + ORGANIC, 'kg': True},
    'cucumber':     {'inc': r'^מלפפונ\b', 'exc': r'בייבי|במלח|בחומצ|כבוש|ממרח|' + ORGANIC, 'kg': True},
    'onion':        {'inc': r'^בצל (יבש|לבנ|צהוב)|^בצל$', 'exc': r'ירוק|מטוגנ|קצוצ|אדומ|' + ORGANIC, 'kg': True},
    'potato':       {'inc': r'^תפו?ח.? ?אדמה|^תפו["״]?א\b', 'exc': r'מקולפ|למיקרו|כסביה|בטטה|צ\'יפס|פירה|' + ORGANIC, 'kg': True},
    'sweet_potato': {'inc': r'^בטטה', 'exc': r'מקולפ|צ\'יפס|' + FROZEN + '|' + ORGANIC, 'kg': True},
    'carrot':       {'inc': r'^גזר\b', 'exc': r'גמדי|בייבי|מגורר|מקולפ|מיצ|' + ORGANIC, 'kg': True},
    'pepper':       {'inc': r'^פלפל (אדומ|צהוב|כתומ)', 'exc': r'חריפ|צ\'ילי|שושקה|ממולא|קלוי|בייבי|מיני|כבוש|' + ORGANIC, 'kg': True},
    'eggplant':     {'inc': r'^חציל', 'exc': r'סלט|קלוי|ממרח|בלאדי|בלדי|כבוש|צנצנת|במלח|בחומצ|' + ORGANIC, 'kg': True},
    'zucchini':     {'inc': r'^קישוא', 'exc': r'מגורר|' + ORGANIC, 'kg': True},
    'lemon':        {'inc': r'^לימונ', 'exc': r'מיצ|ליימ|כבוש|מלח|תרכיז|' + ORGANIC, 'kg': True},
    'banana':       {'inc': r'^בננ', 'exc': r'מיובש|צ\'יפס|' + ORGANIC, 'kg': True},
    'apple':        {'inc': r'^תפוח (עצ )?(גאלה|פינק|סמית|זהוב|יונתנ|אדומ|ענבר|חרמונ|גרני|מוטסו|סטארקינג)', 'exc': r'מיצ|רסק|מיובש|' + ORGANIC, 'kg': True},
    'avocado':      {'inc': r'^אבוקדו', 'exc': r'ממרח|מוכנ לאכילה|' + FROZEN + '|' + ORGANIC, 'kg': True},
    'garlic':       {'inc': r'^שומ\b', 'exc': r'כתוש|קלוי|גבישי|אבקה|מיובש|ממרח|שמנ|שחור|ירוק|עלימ|' + FROZEN + '|' + ORGANIC, 'kg': True},
    'parsley':      {'inc': r'^פטרוזיליה', 'exc': r'שורש|מיובש|יבש|צנצנת|קוביות|\d+ ?גר|' + FROZEN + '|' + ORGANIC, 'size': (1, 1)},
    'cilantro':     {'inc': r'^כוסברה', 'exc': r'מיובש|יבש|צנצנת|קוביות|זרעי|טחונה|\d+ ?גר|' + FROZEN + '|' + ORGANIC, 'size': (1, 1)},
    'mushroom':     {'inc': r'^(פטריות? )?(שמפיניונ|פטריות? (לבנות|לבנ))', 'exc': r'שימור|פרוס|חתוכ|פורטבלו|' + FROZEN + '|' + ORGANIC, 'size': (200, 500)},

    # ---------------- dairy & eggs
    'eggs':         {'inc': r'ביצימ|ביצה|ביצי משק', 'exc': r'קינדר|שוקו|הפתעה|חופש|אומגה|קוויל|שליו|פסטה|אטריות|מבושל|סלט|\bS\b|S-|' + ORGANIC, 'size': (12, 12), 'count': r'(?<!\d)12(?!\d)|תריסר'},
    'milk':         {'inc': r'^חלב .*3(\.0)?%|^חלב 3', 'exc': r'שוקו|סויה|שקדימ|אורז|שיבולת|לקטוז|עמיד|מועשר|דל|קפה|' + ORGANIC, 'size': (900, 2000)},
    'white_cheese': {'inc': r'^גבינה לבנה.*5%|^גבינה לבנה 5', 'exc': r'עיזימ|זיתימ|שמנת|ללא לקטוז|' + ORGANIC, 'size': (200, 500), 'liquid_ok': True},
    'yellow_cheese':{'inc': r'^גבינה צהובה|^(עמק|גאודה|גבינת גאודה|אמנטל).*פרוס', 'exc': r'מגור|טבעונ|ללא לקטוז|עיזימ', 'size': (150, 500)},
    'feta':         {'inc': r'^(גבינה |גבינת )?בולגרית', 'exc': r'למריחה|תבלינ|עיזימ|כבשימ|ללא לקטוז|קוביות בשמנ', 'size': (200, 500)},
    'yogurt':       {'inc': r'יוגורט יווני', 'exc': r'פירות|תות|אפרסק|וניל|דבש|מנגו|שקדימ|טבעונ|חלבונ|PRO|צזיקי', 'size': (400, 1000), 'liquid_ok': True},
    'labane':       {'inc': r'^לבנה\b|^לאבנה|^(תנובה|טרה|שטראוס|יטבתה|גד) לבנה', 'exc': r'שעועית|אורז|לחמ|גבינה|כדורי|בשמנ|עיזימ|זעתר|שומ', 'size': (200, 500), 'liquid_ok': True},
    'parmesan':     {'inc': r'^(גבינת |גבינה )?(פרמזנ|פרמג\'יאנו|גראנה)|(פתיתי|מגורר).*פרמזנ|פרמזנ (מגורר|פתיתימ|גוש)', 'exc': r'קרקר|רוטב|חטיפ|ממרח|פסטו|רביולי|ניוקי|טורטליני|בטעמ|בסגנונ', 'size': (80, 300)},
    'sour_cream':   {'inc': r'^שמנת חמוצה', 'exc': r'בצל|שומ|ללא לקטוז|[23]\d%', 'size': (180, 500), 'liquid_ok': True},

    # ---------------- meat & fish
    'chicken_breast': {'inc': r'חזה עופ', 'exc': r'שניצל|נקניק|פסטרמה|מתובל|מעושנ|פרוס|טחונ|בציפוי|מוקפצ|כבד|' + FROZEN + '|' + ORGANIC, 'kg': True},
    'chicken_thigh':  {'inc': r'פרגית|פרגיות', 'exc': r'נקניק|קבב|המבורגר|שניצל|ממולא|רבעי|שיפוד|מתובל|בציפוי|שווארמה|מרינד|פסטרמה|מפורק|' + FROZEN + '|' + ORGANIC, 'kg': True},
    'drumsticks':     {'inc': r'^שוקיימ|^שוק עופ|^שוקי עופ', 'exc': r'מתובל|הוד|מעושנ|' + FROZEN + '|' + ORGANIC, 'kg': True},
    'ground_beef':    {'inc': r'בשר (בקר )?טחונ|טחונ בקר', 'exc': r'עופ|הוד|כבש|טבעונ|צמחי|סויה|לקציצות|' + FROZEN + '|' + ORGANIC, 'kg': True},
    'beef_stew':      {'inc': r'גולאש|בשר לבישול|צלי כתפ|כתפ בקר', 'exc': r'מעושנ|פרוס|נקניק|מפולפל|פסטרמה|קרפצ|עופ|הוד|תבלינ|מרק|\d+%|א\.מ\.|' + FROZEN, 'kg': True},
    'salmon':         {'inc': r'פילה סלמונ|נתחי.*סלמונ|מנות סלמונ|סלמונ (טרי|נורבגי|פילה)', 'exc': r'קציצ|קוביות|במיצ|בשמנ|ברוטב|שימור|מעושנ|נורבגי פרוס|גראבלקס|סשימי|ממרח|ללא עור לפי|' + FROZEN, 'kg': True},
    'tilapia':        {'inc': r'פילה (אמנונ|מושט|נסיכת)|אמנונ פילה', 'exc': r'בציפוי|מתובל|מעושנ', 'size': (400, 1000)},
    'tuna':           {'inc': r'טונה.*שמנ', 'exc': r'צ\'ילי|לימונ|פלפל|שומ|עמ |סלט|במימ|ברוטב|מעושנ|סטייק|פילה טונה אדומה|ממרח', 'size': (300, 800)},

    # ---------------- bakery & grains
    'bread':       {'inc': r'^לחמ אחיד', 'exc': r'קל|מלא|כוסמינ', 'size': (700, 800)},
    'pita':        {'inc': r'^פיתות?\b', 'exc': r'מלאה|כוסמינ|קטנות|ללא גלוטנ|מיני|צ\'יפס|' + FROZEN, 'size': (8, 12), 'count': r'(?<!\d)(8|10|12)(?!\d)'},
    'challah':     {'inc': r'^חלה\b|^חלות\b', 'exc': r'מתוקה|מיני|קטנה|כוסמינ|שניצל|שלישי|קונדיטור|' + FROZEN, 'size': (1, 1)},
    'flour':       {'inc': r'^קמח (לבנ|חיטה|רגיל)|^קמח \d', 'exc': r'מלא|כוסמינ|תופח|ללא גלוטנ|תירס|אורז|שקדימ|לפיצה|לעוגות', 'size': (900, 1100)},
    'breadcrumbs': {'inc': r'פירורי לחמ', 'exc': r'ללא גלוטנ|פנקו', 'size': (300, 1000)},
    'pasta':       {'inc': r'^(פסטה|ספגטי|פנה|פוזילי|ספירלות|קונכיות)', 'exc': r'מלאה|ללא גלוטנ|כוסמינ|רוטב|ממולא|טריה|עדשימ|חומוס|ירקות|קטנה', 'size': (400, 1000)},
    'ptitim':      {'inc': r'פתיתימ', 'exc': r'מלא|כוסמינ|ללא גלוטנ|תירס|ירקות|פרמזנ', 'size': (400, 1000)},
    'oats':        {'inc': r'שיבולת שועל|קוואקר', 'exc': r'משקה|חלב|אלט|אלפרו|מאצ\'ה|וויט|ליטר|\d%|דייסה מוכנה|טבעונ|עוגיות|גרנולה|חטיפ|מהיר|קמח|בטעמ|' + ORGANIC, 'size': (400, 1000)},
    'rice':        {'inc': r'^אורז (לבנ|פרסי|יסמינ|בסמטי|עגול|ארוכ|מוצ\'י)|^אורז\b', 'exc': r'מלא|פריכ|חטיפ|קמח|משקה|פודינג|אדומ|שחור|בשקיות|מוכנ|מבושל|נודלס|אטריות|מיקרו', 'size': (900, 1100)},
    'quinoa':      {'inc': r'^קינואה', 'exc': r'קמח|פריכיות|תבשיל|מבושל|מוכנ|חטיפ', 'size': (400, 1000)},

    # ---------------- legumes, cans, spreads, oils
    'lentils':     {'inc': r'עדשימ (חומות|ירוקות|שחורות)', 'exc': r'מבושל|שימור|קופסה|מי מלח|פסטה|תבשיל', 'size': (400, 1000)},
    'red_lentils': {'inc': r'עדשימ (כתומות|אדומות)', 'exc': r'מבושל|שימור|מי מלח|פסטה|מרק|תבשיל|' + ORGANIC, 'size': (400, 1000)},
    'chickpeas':   {'inc': r'(חומוס|גרגרי חומוס).*(יבש|סוגת|מיה|שורש|אוצרות|טעמ הטבע|הדר)|חומוס (גרגרימ|ספרדי)|גרגרי חומוס להכנת', 'exc': r'מבושל|שימור|קופסה|מוכנ|קלוי|ממרח|פסטה|קמח|' + FROZEN, 'size': (300, 1000)},
    'chickpeas_can': {'inc': r'שימורי (גרגרי )?חומוס|גרגרי חומוס|חומוס (מבושל|בשימור|בקופסה)', 'exc': r'להכנת|יבש|סוגת|מיה|שורש|אוצרות|טעמ הטבע|הדר|קלוי|ממרח|פסטה|קמח|' + FROZEN, 'size': (380, 600)},
    'crushed_tom': {'inc': r'^עגבניות (מרוסקות|מקולפות|חתוכות)', 'exc': r'בזיל|שומ|פיקנטי|צ\'ילי|עמ|\+|' + ORGANIC, 'size': (380, 850)},
    'corn':        {'inc': r'^תירס', 'exc': r'ואקומ|בווא|קלחי|קלח|פופקורנ|שלישיית|קמח|פתיתי|חטיפ|גמדי|קונפלקס|' + FROZEN, 'size': (300, 600)},
    'tahini':      {'inc': r'^טחינה (גולמית|משולשת|100|אתיופית)|^טחינה\b', 'exc': r'מוכנה|סלט|חלבה|מלאה|שומ|לימונ|ממרח|קקאו|' + ORGANIC, 'size': (400, 1000), 'liquid_ok': True},
    'hummus':      {'inc': r'^(סלט )?חומוס( עמ טחינה| אסלי| אחלה| צבר| ביתי|$| \d)', 'exc': r'גרגרי|יבש|פיקנטי|צנובר|פטריות|מסבחה|חריפ|גרגרימ|מבושל|ענק|קמח', 'size': (300, 800)},
    'tofu':        {'inc': r'^טופו', 'exc': r'מעושנ|מתובל|ממרח|רוטב|קציצ|נקניק|רכ\b|בזיל|קארי|פיקנטי|בטעמ', 'size': (250, 500)},
    'soy_sauce':   {'inc': r'רוטב סויה|^סויה (סוס|רוטב)', 'exc': r'דל|תריאקי|מתוק|שומ|פטריות', 'size': (150, 600), 'liquid_ok': True},
    'olive_oil':   {'inc': r'^שמנ זית(\s|$)', 'exc': r'מזוככ|פומאס|נרות|הדלקה|להדלקת|ספריי|מתובל|שומ|צ\'ילי|רוזמרינ|לימונ|טרטופו|זיתולה|תערובת', 'size': (700, 1000), 'liquid_ok': True},
    'canola':      {'inc': r'^שמנ קנולה', 'exc': r'ספריי', 'size': (900, 2000), 'liquid_ok': True},
    'silan':       {'inc': r'סילאנ|דבש תמרימ', 'exc': r'ממרח|חטיפ|עוגיות|שוקולד', 'size': (300, 600), 'liquid_ok': True},
    'honey':       {'inc': r'^דבש\b', 'exc': r'מלכות|מזונ|פרופוליס|תמרימ|סילאנ|עוגה|עוגת|עוגיות|חרדל|ממרח|חטיפ|תה', 'size': (300, 1000), 'liquid_ok': True},
    'walnuts':     {'inc': r'אגוזי? מלכ', 'exc': r'סוכר|מסוכר|עוגה|עוגיות|ממרח|בשוקולד|חטיפ|קליפה', 'size': (100, 500)},
    # ---------------- second batch of ingredients
    'whole_chicken': {'inc': r'^עופ (שלמ|טרי שלמ|מפורק|טרי מפורק)|^עופ שלמ', 'exc': r'ממולא|מתובל|גריל|צלוי|עופות|פרגית|' + FROZEN + '|' + ORGANIC, 'kg': True},
    'ground_chicken': {'inc': r'עופ טחונ|טחונ עופ|טחונ חזה עופ|בשר עופ טחונ', 'exc': r'הוד|קבב|נקניק|מתובל|' + FROZEN + '|' + ORGANIC, 'kg': True},
    'cottage':     {'inc': r'^קוטג|^גבינת קוטג', 'exc': r'ללא לקטוז|עיזימ|PRO|חלבונ|[1-4]%|9%|' + ORGANIC, 'size': (200, 300), 'liquid_ok': True},
    'sweet_cream': {'inc': r'^שמנת (מתוקה|לבישול)', 'exc': r'צמחית|ללא לקטוז|קצפת|בטעמ|חמוצה', 'size': (200, 600), 'liquid_ok': True},
    'peas_carrots': {'inc': r'אפונה (ו|עמ )?גזר|גזר (ו|עמ )?אפונה', 'exc': r'שימור|קופסה|תירס', 'size': (400, 1200)},
    'white_beans': {'inc': r'^שעועית לבנה', 'exc': r'שימור|במי|ברוטב|מבושל|קופסה|מוכנ|טטרה|פק\b|' + FROZEN, 'size': (300, 1000)},
    'split_peas':  {'inc': r'אפונה (יבשה|גרוסה|חצויה|צהובה|ירוקה גרוסה)', 'exc': r'שימור|קופסה|מרק מוכנ|' + FROZEN, 'size': (300, 1000)},
    'tomato_paste': {'inc': r'^רסק עגבניות', 'exc': r'ממרח|בזיל|שומ|פיקנטי|' + ORGANIC, 'size': (70, 300)},
    'thin_noodles': {'inc': r'אטריות (ביצימ )?(דקות|דקיקות)|אטריות ביצימ', 'exc': r'מלא|ללא גלוטנ|אורז|נודלס|רחבות|' + FROZEN, 'size': (200, 600)},
    'sugar':       {'inc': r'^סוכר (לבנ|מזוקק|\d)|^סוכר$', 'exc': r'חומ|דמררה|קנימ|אבקה|וניל|ענבימ|מוקטנ|קוביות|ממתיק', 'size': (900, 1100)},
    # pork & shrimp are not sold at these (kosher) branches; leave them unmatched.
}

_FINALS = str.maketrans('ךםןףץ', 'כמנפצ')


def norm(s):
    """Replace Hebrew final letters with regular ones, so a rule's 'מעושנ' matches 'מעושן' in a name."""
    return (s or '').translate(_FINALS)


_NONFOOD_RE = re.compile(norm(NONFOOD))
_COMPILED = {}


def _compiled(pid):
    if pid not in _COMPILED:
        r = RULES[pid]
        _COMPILED[pid] = (re.compile(norm(r['inc'])),
                          re.compile(norm(r['exc'])) if r.get('exc') else None,
                          re.compile(r['count']) if r.get('count') else None)
    return _COMPILED[pid]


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
    inc, exc, cnt = _compiled(product['id'])
    ref_per_unit = product['base'] / product['pack']  # sample price per g/ml/pcs (or per g for kg items)
    candidates = []
    for it in items:
        name = norm(it['name'])
        if not inc.search(name) or (exc and exc.search(name)) or _NONFOOD_RE.search(name):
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
                    found = re.search(r'\d+', cnt.search(name).group(0))
                    amt = float(found.group(0)) if found else 12  # "תריסר" = a dozen
                else:
                    amt = 1
                if not (lo <= amt <= hi):
                    continue
            else:
                dim, amt = item_size(it)
                want = 'ml' if product['unit'] == 'ml' else 'g'
                if dim is None or amt is None:
                    continue
                # Grams and millilitres are interchangeable only for liquids and soft dairy
                # (otherwise a 1-litre oat drink would count as 1 kg of oats).
                if dim != want and not (rule.get('liquid_ok') and {dim, want} == {'g', 'ml'}):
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
