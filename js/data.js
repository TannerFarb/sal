/*
 * Sal (סל) — sample data for Israeli supermarkets.
 *
 * PRICES ARE ILLUSTRATIVE. They are realistic-looking estimates, not live data.
 * See README.md for how to replace them with the chains' official price files
 * (published under Israel's Food Price Transparency regulations).
 */
(function (g) {
  'use strict';

  // ---------- Stores ----------
  // mult = rough price level relative to the base price.
  // kosherStore = the store itself operates under kashrut supervision.
  const STORES = [
    { id: 'ramilevy',  name: 'Rami Levy',     he: 'רמי לוי',      mult: 0.91, kosherStore: true,  color: '#1f6fd1' },
    { id: 'osherad',   name: 'Osher Ad',      he: 'אושר עד',      mult: 0.92, kosherStore: true,  color: '#7a3fc0' },
    { id: 'victory',   name: 'Victory',       he: 'ויקטורי',       mult: 0.95, kosherStore: true,  color: '#d1531f' },
    { id: 'yochananof',name: 'Yochananof',    he: 'יוחננוף',       mult: 0.97, kosherStore: true,  color: '#13945a' },
    { id: 'shufersal', name: 'Shufersal',     he: 'שופרסל',        mult: 1.05, kosherStore: true,  color: '#d11f3c' },
    { id: 'tivtaam',   name: 'Tiv Taam',      he: 'טיב טעם',       mult: 1.14, kosherStore: false, color: '#b08a00' },
  ];

  // ---------- Products ----------
  // unit: 'g' | 'ml' | 'pcs' | 'bunch'
  // pack: size of one package in `unit` (for byWeight items, 1000 = price per kg)
  // w: sold by weight (pay for exactly what you need)
  // t: content tags -> meat, fish, dairy, egg, gluten, nuts, sesame, soy, honey
  // k: kashrut level -> 0 not kosher, 1 kosher (Rabbanut), 2 kosher mehadrin
  // ctrl: price-controlled in Israel (same price everywhere)
  const PRODUCTS = [];
  function P(id, en, he, cat, unit, pack, price, o) {
    o = o || {};
    PRODUCTS.push({
      id, en, he, cat, unit, pack, base: price,
      w: !!o.w, pc: o.pc || 0, t: o.t || [], k: o.k === undefined ? 2 : o.k, ctrl: !!o.ctrl,
    });
  }

  // Produce (sold by weight, price per kg)
  P('tomato',      'Tomatoes',        'עגבניות',      'produce', 'g', 1000, 7.9,  { w: 1, pc: 150 });
  P('cucumber',    'Cucumbers',       'מלפפונים',     'produce', 'g', 1000, 6.9,  { w: 1, pc: 120 });
  P('onion',       'Onions',          'בצל',          'produce', 'g', 1000, 4.9,  { w: 1, pc: 150 });
  P('potato',      'Potatoes',        'תפוחי אדמה',   'produce', 'g', 1000, 4.9,  { w: 1, pc: 200 });
  P('sweet_potato','Sweet potatoes',  'בטטה',         'produce', 'g', 1000, 8.9,  { w: 1, pc: 300 });
  P('carrot',      'Carrots',         'גזר',          'produce', 'g', 1000, 4.9,  { w: 1, pc: 100 });
  P('pepper',      'Bell peppers',    'פלפלים',       'produce', 'g', 1000, 12.9, { w: 1, pc: 180 });
  P('eggplant',    'Eggplant',        'חצילים',       'produce', 'g', 1000, 7.9,  { w: 1, pc: 350 });
  P('zucchini',    'Zucchini',        'קישואים',      'produce', 'g', 1000, 8.9,  { w: 1, pc: 200 });
  P('lemon',       'Lemons',          'לימונים',      'produce', 'g', 1000, 9.9,  { w: 1, pc: 100 });
  P('banana',      'Bananas',         'בננות',        'produce', 'g', 1000, 8.9,  { w: 1, pc: 130 });
  P('apple',       'Apples',          'תפוחים',       'produce', 'g', 1000, 11.9, { w: 1, pc: 180 });
  P('avocado',     'Avocado',         'אבוקדו',       'produce', 'g', 1000, 14.9, { w: 1, pc: 200 });
  P('garlic',      'Garlic',          'שום',          'produce', 'g', 200, 6.9, { pc: 50 });
  P('parsley',     'Parsley',         'פטרוזיליה',    'produce', 'bunch', 1, 3.9);
  P('cilantro',    'Cilantro',        'כוסברה',       'produce', 'bunch', 1, 3.9);
  P('mushroom',    'Mushrooms',       'פטריות',       'produce', 'g', 250, 8.9);

  // Dairy & eggs
  P('eggs',        'Eggs (L)',        'ביצים L',      'dairy', 'pcs', 12, 13.9, { t: ['egg'], ctrl: 1 });
  P('milk',        'Milk 3%',         'חלב 3%',       'dairy', 'ml', 1000, 6.9, { t: ['dairy'], ctrl: 1 });
  P('white_cheese','White cheese 5%', 'גבינה לבנה 5%','dairy', 'g', 250, 5.5,  { t: ['dairy'], ctrl: 1 });
  P('yellow_cheese','Yellow cheese',  'גבינה צהובה',  'dairy', 'g', 200, 13.9, { t: ['dairy'] });
  P('feta',        'Bulgarian cheese','גבינה בולגרית','dairy', 'g', 250, 19.9, { t: ['dairy'] });
  P('yogurt',      'Greek yogurt',    'יוגורט יווני', 'dairy', 'g', 500, 14.9,  { t: ['dairy'] });
  P('labane',      'Labaneh',         'לבנה',         'dairy', 'g', 250, 8.9,  { t: ['dairy'] });
  P('parmesan',    'Parmesan',        'פרמזן',        'dairy', 'g', 100, 16.9, { t: ['dairy'], k: 1 });
  P('sour_cream',  'Sour cream 15%',  'שמנת חמוצה',   'dairy', 'g', 200, 2.9,  { t: ['dairy'] });

  // Meat & fish
  P('chicken_breast','Chicken breast','חזה עוף',      'meat', 'g', 1000, 39.9, { w: 1, t: ['meat'] });
  P('chicken_thigh','Boneless thighs (pargit)','פרגיות','meat','g', 1000, 59.9, { w: 1, t: ['meat'] });
  P('drumsticks',  'Chicken drumsticks','שוקיים',     'meat', 'g', 1000, 24.9, { w: 1, t: ['meat'] });
  P('ground_beef', 'Ground beef',     'בשר בקר טחון', 'meat', 'g', 500, 34.9,  { t: ['meat'] });
  P('beef_stew',   'Beef stew cubes', 'בשר לגולאש',   'meat', 'g', 1000, 79.9, { w: 1, t: ['meat'] });
  P('salmon',      'Salmon fillet',   'פילה סלמון',   'meat', 'g', 1000, 89.9, { w: 1, t: ['fish'] });
  P('tilapia',     'Frozen tilapia fillet','פילה אמנון קפוא','meat','g', 800, 34.9, { t: ['fish'] });
  P('tuna',        'Tuna in oil (4×160g)','טונה בשמן','pantry','g', 640, 24.9, { t: ['fish'] });
  P('pork',        'Pork chops',      'צלעות חזיר',   'meat', 'g', 1000, 54.9, { w: 1, t: ['meat'], k: 0 });
  P('shrimp',      'Frozen shrimp',   'שרימפס קפוא',  'meat', 'g', 400, 49.9,  { t: ['fish'], k: 0 });

  // Bakery & grains
  P('bread',       'Sliced bread',    'לחם אחיד',     'bakery', 'g', 750, 8.9, { t: ['gluten'], ctrl: 1 });
  P('pita',        'Pitas (10)',      'פיתות',        'bakery', 'pcs', 10, 8.9, { t: ['gluten'] });
  P('challah',     'Challah',         'חלה',          'bakery', 'pcs', 1, 12.9, { t: ['gluten', 'egg'] });
  P('flour',       'Flour',           'קמח לבן',          'pantry', 'g', 1000, 5.9, { t: ['gluten'] });
  P('breadcrumbs', 'Breadcrumbs',     'פירורי לחם',   'pantry', 'g', 500, 7.9, { t: ['gluten'] });
  P('pasta',       'Pasta',           'פסטה',         'pantry', 'g', 500, 5.9, { t: ['gluten'] });
  P('ptitim',      'Ptitim',          'פתיתים',       'pantry', 'g', 500, 6.9, { t: ['gluten'] });
  P('oats',        'Rolled oats',     'שיבולת שועל',  'pantry', 'g', 500, 7.9, { t: ['gluten'] });
  P('rice',        'Rice',            'אורז',         'pantry', 'g', 1000, 8.9);
  P('quinoa',      'Quinoa',          'קינואה',       'pantry', 'g', 500, 16.9);

  // Legumes, cans, spreads, oils
  P('lentils',     'Brown lentils',   'עדשים חומות',  'pantry', 'g', 1000, 11.9);
  P('red_lentils', 'Red lentils',     'עדשים כתומות', 'pantry', 'g', 1000, 11.9);
  P('chickpeas',   'Dried chickpeas', 'גרגרי חומוס',  'pantry', 'g', 1000, 10.9);
  P('chickpeas_can','Canned chickpeas','גרגרי חומוס בשימורים','pantry','g', 560, 5.9);
  P('crushed_tom', 'Crushed tomatoes (can)','עגבניות מרוסקות','pantry','g', 800, 7.9);
  P('corn',        'Sweet corn (can)','תירס בשימורים','pantry', 'g', 340, 5.9);
  P('tahini',      'Raw tahini',      'טחינה גולמית', 'pantry', 'g', 500, 14.9, { t: ['sesame'] });
  P('hummus',      'Hummus spread',   'חומוס (ממרח)',   'dairy',  'g', 400, 9.9,  { t: ['sesame'] });
  P('tofu',        'Tofu',            'טופו',         'dairy',  'g', 300, 9.9,  { t: ['soy'] });
  P('soy_sauce',   'Soy sauce',       'רוטב סויה',    'pantry', 'ml', 250, 9.9, { t: ['soy', 'gluten'], k: 1 });
  P('olive_oil',   'Olive oil',       'שמן זית',      'pantry', 'ml', 750, 39.9);
  P('canola',      'Canola oil',      'שמן קנולה',    'pantry', 'ml', 1000, 12.9);
  P('silan',       'Date syrup (silan)','סילאן',      'pantry', 'g', 350, 11.9);
  P('honey',       'Honey',           'דבש',          'pantry', 'g', 500, 24.9, { t: ['honey'] });
  // Added for the second batch of recipes
  P('whole_chicken','Whole chicken, cut up','עוף שלם מפורק','meat', 'g', 1000, 21.9, { w: 1, t: ['meat'] });
  P('ground_chicken','Ground chicken', 'עוף טחון',     'meat', 'g', 1000, 39.9, { w: 1, t: ['meat'] });
  P('cottage',     'Cottage cheese 5%','קוטג׳ 5%',     'dairy', 'g', 250, 5.9,  { t: ['dairy'], ctrl: 1 });
  P('sweet_cream', 'Sweet cream 32%', 'שמנת מתוקה',   'dairy', 'ml', 250, 6.9, { t: ['dairy'] });
  P('peas_carrots','Frozen peas & carrots','אפונה וגזר קפואים','pantry','g', 800, 9.9);
  P('white_beans', 'Dried white beans','שעועית לבנה',  'pantry', 'g', 500, 7.9);
  P('split_peas',  'Split peas',      'אפונה יבשה',    'pantry', 'g', 500, 7.9);
  P('tomato_paste','Tomato paste',    'רסק עגבניות',   'pantry', 'g', 100, 3.5);
  P('thin_noodles','Thin egg noodles','אטריות דקות',   'pantry', 'g', 400, 8.0, { t: ['gluten', 'egg'] });
  P('sugar',       'Sugar',           'סוכר לבן',      'pantry', 'g', 1000, 6.9);
  P('walnuts',     'Walnuts',         'אגוזי מלך',    'pantry', 'g', 200, 14.9, { t: ['nuts'] });

  // ---------- Per-store prices ----------
  function hash01(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ((h >>> 0) % 10000) / 10000;
  }
  function roundShekel(p) {
    if (p < 10) return Math.round(p * 10) / 10;
    return Math.floor(p) + 0.9;
  }
  // PRICES[productId][storeId] = price (₪) or undefined if not sold there.
  const PRICES = {};
  for (const p of PRODUCTS) {
    PRICES[p.id] = {};
    for (const s of STORES) {
      if (p.k === 0 && s.kosherStore) continue; // non-kosher items only at non-kosher stores
      if (p.ctrl) { PRICES[p.id][s.id] = p.base; continue; }
      const noise = 0.9 + 0.2 * hash01(p.id + '@' + s.id);
      PRICES[p.id][s.id] = roundShekel(p.base * s.mult * noise);
    }
  }

  // ---------- Recipes (each serves 4) ----------
  // meal: 'breakfast' | 'main'
  // flags: noCook (fine for Shabbat morning), shabbatDinner, shabbatLunch
  const RECIPES = [
    // ----- Breakfasts -----
    { id: 'shakshuka', en: 'Shakshuka', he: 'שקשוקה', meal: 'breakfast', time: 30,
      ing: [['eggs', 8], ['tomato', 800], ['onion', 150], ['pepper', 200], ['garlic', 20], ['olive_oil', 30], ['pita', 4]],
      steps: ['Sauté sliced onion and pepper in olive oil for 8 minutes.', 'Add chopped garlic and diced tomatoes, season with salt, paprika and cumin; simmer 12 minutes until thick.', 'Make 8 wells, crack in the eggs, cover and cook 5–7 minutes until whites set.', 'Serve straight from the pan with warm pita.'] },
    { id: 'israeli_breakfast', en: 'Israeli breakfast plate', he: 'ארוחת בוקר ישראלית', meal: 'breakfast', time: 15,
      ing: [['eggs', 8], ['cucumber', 400], ['tomato', 400], ['white_cheese', 250], ['bread', 400], ['olive_oil', 20], ['lemon', 50]],
      steps: ['Finely dice cucumbers and tomatoes; dress with olive oil, lemon and salt (Israeli salad).', 'Fry or boil the eggs to taste.', 'Serve with white cheese and sliced bread.'] },
    { id: 'oatmeal', en: 'Banana-silan oatmeal', he: 'דייסת שיבולת שועל עם בננה וסילאן', meal: 'breakfast', time: 10,
      ing: [['oats', 320], ['milk', 800], ['banana', 400], ['silan', 60]],
      steps: ['Bring milk to a simmer, stir in oats with a pinch of salt.', 'Cook 5 minutes, stirring, until creamy.', 'Top with sliced banana and a drizzle of silan.'] },
    { id: 'yogurt_bowl', en: 'Yogurt bowl with apple, walnuts & honey', he: 'יוגורט עם תפוח, אגוזים ודבש', meal: 'breakfast', time: 5, noCook: true,
      ing: [['yogurt', 1000], ['apple', 400], ['walnuts', 80], ['honey', 60]],
      steps: ['Divide yogurt into bowls.', 'Top with diced apple and chopped walnuts.', 'Drizzle with honey.'] },
    { id: 'avocado_toast', en: 'Avocado toast with egg', he: 'טוסט אבוקדו עם ביצה', meal: 'breakfast', time: 15,
      ing: [['bread', 400], ['avocado', 400], ['eggs', 4], ['lemon', 50]],
      steps: ['Toast the bread.', 'Mash avocado with lemon juice, salt and pepper.', 'Fry or poach the eggs; spread avocado on toast and top with an egg.'] },
    { id: 'tofu_scramble', en: 'Tofu scramble with pita', he: 'טופו מקושקש עם פיתה', meal: 'breakfast', time: 15,
      ing: [['tofu', 600], ['onion', 150], ['pepper', 200], ['canola', 20], ['pita', 4]],
      steps: ['Sauté diced onion and pepper in oil for 5 minutes.', 'Crumble tofu into the pan, season with turmeric, salt and pepper.', 'Cook 5 minutes until hot and lightly golden. Serve in pita.'] },
    { id: 'labane_pita', en: 'Labaneh, za\'atar & salad in pita', he: 'פיתה עם לבנה, זעתר וסלט', meal: 'breakfast', time: 10, noCook: true,
      ing: [['labane', 500], ['pita', 8], ['cucumber', 300], ['tomato', 300], ['olive_oil', 30]],
      steps: ['Slice cucumbers and tomatoes.', 'Spread labaneh in each pita, drizzle olive oil and sprinkle za\'atar.', 'Stuff with the vegetables.'] },
    { id: 'hummus_pita', en: 'Hummus pita with salad', he: 'פיתה חומוס וסלט', meal: 'breakfast', time: 5, noCook: true,
      ing: [['hummus', 400], ['pita', 8], ['tomato', 300], ['cucumber', 300]],
      steps: ['Slice the vegetables.', 'Spread hummus in each pita and fill with salad.'] },
    { id: 'veggie_omelette', en: 'Vegetable omelette', he: 'חביתת ירקות', meal: 'breakfast', time: 15,
      ing: [['eggs', 8], ['pepper', 150], ['onion', 100], ['mushroom', 250], ['canola', 20], ['bread', 300]],
      steps: ['Sauté diced onion, pepper and mushrooms for 5 minutes.', 'Beat eggs with salt and pepper, pour over vegetables.', 'Cook on medium-low until set, fold and serve with bread.'] },
    { id: 'sweet_potato_hash', en: 'Sweet potato hash with eggs', he: 'מחבת בטטה וביצים', meal: 'breakfast', time: 25,
      ing: [['sweet_potato', 800], ['onion', 200], ['pepper', 200], ['eggs', 8], ['olive_oil', 30]],
      steps: ['Dice sweet potato small; fry in olive oil 10 minutes until tender.', 'Add onion and pepper, cook 5 more minutes; season with paprika.', 'Make wells, crack in eggs, cover and cook until set.'] },
    { id: 'quinoa_porridge', en: 'Quinoa porridge with banana & silan', he: 'דייסת קינואה עם בננה וסילאן', meal: 'breakfast', time: 20,
      ing: [['quinoa', 300], ['banana', 400], ['silan', 60]],
      steps: ['Rinse quinoa; simmer in 3 cups water with a pinch of cinnamon for 15 minutes.', 'Mash in half the banana for creaminess.', 'Top with remaining banana and silan.'] },
    { id: 'potato_hash', en: 'Potato & pepper breakfast hash', he: 'מחבת תפוחי אדמה ופלפלים', meal: 'breakfast', time: 25,
      ing: [['potato', 800], ['pepper', 250], ['onion', 150], ['olive_oil', 40], ['parsley', 1]],
      steps: ['Dice potatoes small and fry in olive oil 12 minutes until crisp.', 'Add sliced pepper and onion; cook 6 minutes more with paprika and salt.', 'Finish with chopped parsley.'] },
    { id: 'fruit_salad', en: 'Fruit salad with tahini & silan', he: 'סלט פירות עם טחינה וסילאן', meal: 'breakfast', time: 10, noCook: true,
      ing: [['apple', 400], ['banana', 400], ['lemon', 50], ['silan', 40], ['tahini', 60]],
      steps: ['Dice apples and bananas.', 'Toss with lemon juice to stop browning.', 'Drizzle with raw tahini and silan.'] },
    { id: 'avocado_salad', en: 'Avocado & Israeli salad plate', he: 'צלחת אבוקדו וסלט ישראלי', meal: 'breakfast', time: 10, noCook: true,
      ing: [['avocado', 600], ['tomato', 400], ['cucumber', 400], ['lemon', 50], ['olive_oil', 20]],
      steps: ['Cut tomatoes and cucumbers into pieces (on Shabbat, cut just before eating and not too fine); dress with olive oil, lemon and salt.', 'Slice avocado, season with salt and pepper, and serve alongside.'] },

    // ----- Mains -----
    { id: 'schnitzel', en: 'Chicken schnitzel with mashed potatoes', he: 'שניצל עוף עם פירה', meal: 'main', time: 45,
      ing: [['chicken_breast', 800], ['eggs', 2], ['breadcrumbs', 200], ['flour', 100], ['canola', 200], ['potato', 1000]],
      steps: ['Boil peeled potatoes 20 minutes; mash with a little oil, salt and pepper (no butter keeps it kosher with meat).', 'Butterfly and pound chicken breasts thin; season.', 'Dredge in flour, beaten egg, then breadcrumbs.', 'Shallow-fry 3 minutes per side until golden. Serve with the mash.'] },
    { id: 'drumsticks_potatoes', en: 'Roast drumsticks with potatoes', he: 'שוקיים בתנור עם תפוחי אדמה', meal: 'main', time: 70, shabbatDinner: true, shabbatLunch: true,
      ing: [['drumsticks', 1200], ['potato', 1000], ['onion', 300], ['olive_oil', 40], ['garlic', 20]],
      steps: ['Heat oven to 200°C.', 'Toss drumsticks, potato wedges, onion and garlic with olive oil, paprika, salt and pepper.', 'Roast 60 minutes, turning once, until golden.'] },
    { id: 'majadra', en: 'Majadra (rice & lentils)', he: 'מג\'דרה', meal: 'main', time: 50,
      ing: [['rice', 400], ['lentils', 300], ['onion', 600], ['canola', 60], ['cucumber', 300], ['tomato', 300]],
      steps: ['Cook lentils in water 15 minutes until just tender; drain.', 'Slowly fry sliced onions in oil 20 minutes until deep brown.', 'Sauté rice with cumin, add lentils, half the onions and 3 cups water; cook covered 18 minutes.', 'Top with remaining onions; serve with a chopped salad.'] },
    { id: 'lentil_soup', en: 'Red lentil soup', he: 'מרק עדשים כתומות', meal: 'main', time: 35,
      ing: [['red_lentils', 400], ['carrot', 300], ['onion', 200], ['potato', 300], ['lemon', 50], ['olive_oil', 30]],
      steps: ['Sauté onion and diced carrot in olive oil 5 minutes; add cumin and turmeric.', 'Add rinsed lentils, diced potato and 1.5 L water; simmer 25 minutes.', 'Blend partially, season and finish with lemon juice.'] },
    { id: 'falafel_bowl', en: 'Homemade falafel in pita', he: 'פלאפל ביתי בפיתה', meal: 'main', time: 40,
      ing: [['chickpeas', 500], ['parsley', 1], ['cilantro', 1], ['onion', 150], ['garlic', 20], ['canola', 500], ['pita', 8], ['tahini', 150], ['tomato', 300], ['cucumber', 300], ['lemon', 100]],
      steps: ['Soak chickpeas overnight (do not cook them); drain well.', 'Pulse with herbs, onion, garlic, cumin, salt and 1 tsp baking soda until coarse.', 'Shape balls and deep-fry 3–4 minutes until dark golden.', 'Thin tahini with lemon and water; serve in pita with salad.'] },
    { id: 'hummus_mushrooms', en: 'Hummus plate with mushrooms & egg', he: 'צלחת חומוס עם פטריות וביצה', meal: 'main', time: 20,
      ing: [['hummus', 800], ['mushroom', 500], ['onion', 200], ['eggs', 4], ['pita', 8], ['olive_oil', 20]],
      steps: ['Hard-boil the eggs, 10 minutes.', 'Sauté onion and mushrooms in olive oil until browned; season.', 'Spread hummus on plates, top with mushrooms and halved eggs; serve with pita.'] },
    { id: 'pasta_tomato', en: 'Pasta in tomato sauce with parmesan', he: 'פסטה ברוטב עגבניות ופרמזן', meal: 'main', time: 25,
      ing: [['pasta', 500], ['crushed_tom', 800], ['garlic', 20], ['olive_oil', 30], ['parmesan', 60]],
      steps: ['Gently fry sliced garlic in olive oil 1 minute.', 'Add crushed tomatoes, salt and a pinch of sugar; simmer 15 minutes.', 'Cook pasta, toss with sauce and top with grated parmesan.'] },
    { id: 'ptitim_veg', en: 'Ptitim (Israeli couscous) with vegetables', he: 'פתיתים עם ירקות', meal: 'main', time: 25,
      ing: [['ptitim', 500], ['carrot', 200], ['zucchini', 300], ['onion', 150], ['canola', 30]],
      steps: ['Sauté onion, diced carrot and zucchini in oil 5 minutes.', 'Add ptitim and toast 2 minutes.', 'Add 3½–4 cups boiling water and salt; cook covered on low 10 minutes.'] },
    { id: 'kufta', en: 'Meatballs in tomato sauce with rice', he: 'קציצות ברוטב עגבניות עם אורז', meal: 'main', time: 50,
      ing: [['ground_beef', 750], ['bread', 60], ['onion', 200], ['parsley', 1], ['eggs', 1], ['crushed_tom', 800], ['rice', 400]],
      steps: ['Soak 2 slices of bread in water and squeeze; mix with the beef, grated onion, chopped parsley, egg, salt, cumin and pepper; form balls.', 'Bring crushed tomatoes with a cup of water to a simmer; add meatballs.', 'Cook covered 30 minutes.', 'Meanwhile cook rice; serve together.'] },
    { id: 'goulash', en: 'Beef goulash with potatoes', he: 'גולאש בקר עם תפוחי אדמה', meal: 'main', time: 135,
      ing: [['beef_stew', 1000], ['potato', 800], ['onion', 300], ['carrot', 300], ['canola', 30]],
      steps: ['Brown beef cubes in oil in batches.', 'Add onions and cook until soft; add 2 tbsp sweet paprika.', 'Cover with water and simmer 90 minutes.', 'Add potato and carrot chunks; cook 30 minutes more.'] },
    { id: 'shawarma', en: 'Chicken shawarma in pita', he: 'שווארמה פרגיות בפיתה', meal: 'main', time: 35,
      ing: [['chicken_thigh', 1000], ['onion', 200], ['pita', 8], ['tahini', 100], ['tomato', 300], ['cucumber', 300], ['lemon', 100], ['canola', 30]],
      steps: ['Slice thighs into strips; marinate with shawarma spice, lemon and oil 15 minutes.', 'Fry with sliced onion over high heat until charred.', 'Mix tahini with lemon, water and salt.', 'Stuff pitas with chicken, salad and tahini.'] },
    { id: 'salmon_sweet_potato', en: 'Baked salmon with sweet potato', he: 'סלמון אפוי עם בטטה', meal: 'main', time: 40, shabbatDinner: true,
      ing: [['salmon', 700], ['sweet_potato', 1000], ['lemon', 100], ['olive_oil', 30], ['garlic', 15]],
      steps: ['Heat oven to 200°C. Roast sweet potato wedges with olive oil 20 minutes.', 'Season salmon with garlic, lemon zest, salt and pepper.', 'Add salmon to the tray and bake 12–15 minutes.'] },
    { id: 'chraime', en: 'Chraime (spicy fish in tomato) with rice', he: 'חריימה עם אורז', meal: 'main', time: 40, shabbatDinner: true,
      ing: [['tilapia', 800], ['pepper', 300], ['garlic', 30], ['crushed_tom', 400], ['cilantro', 1], ['canola', 50], ['rice', 400]],
      steps: ['Fry garlic and sliced peppers in oil with paprika, cumin and a little chili.', 'Add crushed tomatoes and a cup of water; simmer 10 minutes.', 'Lay in the fish, cover and cook 15 minutes. Top with cilantro.', 'Serve with rice.'] },
    { id: 'tuna_pasta_salad', en: 'Tuna pasta salad', he: 'סלט פסטה עם טונה', meal: 'main', time: 20, shabbatLunch: true,
      ing: [['tuna', 640], ['pasta', 500], ['corn', 340], ['cucumber', 200], ['lemon', 50], ['olive_oil', 40]],
      steps: ['Cook pasta, rinse under cold water.', 'Mix with drained tuna, corn and diced cucumber.', 'Dress with olive oil, lemon, salt and pepper. Keeps well in the fridge.'] },
    { id: 'stuffed_peppers', en: 'Rice-stuffed peppers', he: 'פלפלים ממולאים באורז', meal: 'main', time: 75, shabbatDinner: true, shabbatLunch: true,
      ing: [['pepper', 1600], ['rice', 300], ['onion', 200], ['crushed_tom', 400], ['parsley', 1], ['canola', 30]],
      steps: ['Sauté onion, mix with raw rice, chopped parsley, salt, pepper and half the tomatoes.', 'Cut tops off peppers, remove seeds and fill ¾ full.', 'Stand in a pot, pour remaining tomatoes and water halfway up.', 'Cover and simmer 60 minutes.'] },
    { id: 'sabich', en: 'Sabich in pita', he: 'סביח בפיתה', meal: 'main', time: 35,
      ing: [['eggplant', 1000], ['eggs', 4], ['hummus', 400], ['pita', 8], ['tahini', 80], ['tomato', 300], ['cucumber', 300], ['canola', 200]],
      steps: ['Slice eggplant into rounds, salt 10 minutes, pat dry and fry until golden.', 'Hard-boil the eggs and slice.', 'Spread hummus in pita, add eggplant, egg, salad and tahini.'] },
    { id: 'pashtida', en: 'Zucchini & cheese pashtida (savory bake)', he: 'פשטידת קישואים וגבינות', meal: 'main', time: 60,
      ing: [['zucchini', 1000], ['eggs', 6], ['feta', 250], ['yellow_cheese', 200], ['flour', 100], ['sour_cream', 200]],
      steps: ['Heat oven to 180°C. Grate zucchini and squeeze out the liquid.', 'Mix with eggs, crumbled Bulgarian cheese, sour cream, flour and half the yellow cheese.', 'Pour into a greased dish, top with remaining cheese.', 'Bake 40 minutes until golden and set.'] },
    { id: 'quinoa_salad', en: 'Quinoa & chickpea salad', he: 'סלט קינואה וגרגרי חומוס', meal: 'main', time: 25, shabbatLunch: true,
      ing: [['quinoa', 400], ['chickpeas_can', 560], ['cucumber', 300], ['tomato', 300], ['parsley', 1], ['lemon', 100], ['olive_oil', 40]],
      steps: ['Cook quinoa 15 minutes; cool.', 'Add drained chickpeas, diced vegetables and chopped parsley.', 'Dress with lemon, olive oil and salt. Keeps well in the fridge.'] },
    { id: 'chicken_soup', en: 'Chicken soup', he: 'מרק עוף', meal: 'main', time: 90, shabbatDinner: true,
      ing: [['drumsticks', 1000], ['carrot', 400], ['potato', 400], ['onion', 200], ['zucchini', 300], ['parsley', 1], ['rice', 300]],
      steps: ['Cover chicken with 3 L water, bring to a boil and skim.', 'Add whole onion, chunks of carrot, potato and zucchini.', 'Simmer 75 minutes; add parsley for the last 15. Season with salt and turmeric. Serve the chicken and vegetables with rice.'] },
    { id: 'cholent', en: 'Cholent (Shabbat stew)', he: 'חמין', meal: 'main', time: 120, shabbatLunch: true, shabbatOnly: true,
      ing: [['beef_stew', 800], ['potato', 800], ['chickpeas', 300], ['eggs', 4], ['onion', 300], ['sweet_potato', 400], ['silan', 30], ['canola', 30]],
      steps: ['Soak the chickpeas overnight.', 'Before Shabbat: brown the onion and beef in a large pot, then add the chickpeas, potatoes, sweet potato and whole raw eggs in their shells.', 'Season with paprika, salt, pepper and a little silan, and cover with water.', 'Cook for at least 1–2 hours before Shabbat, until the meat is at least half-cooked.', 'Move the pot to a plata, a covered flame (blech) or a slow cooker, with enough water for the whole night, and leave until lunch.'] },
    { id: 'tofu_stirfry', en: 'Tofu & vegetable stir-fry with rice', he: 'מוקפץ טופו וירקות עם אורז', meal: 'main', time: 30,
      ing: [['tofu', 600], ['pepper', 300], ['carrot', 200], ['soy_sauce', 50], ['rice', 400], ['canola', 30]],
      steps: ['Cook rice.', 'Cube and pan-fry tofu until golden; set aside.', 'Stir-fry sliced pepper and carrot 4 minutes, return tofu, add soy sauce.', 'Serve over rice.'] },
    { id: 'chickpea_stew', en: 'Chickpea & sweet potato stew with rice', he: 'תבשיל גרגרי חומוס ובטטה עם אורז', meal: 'main', time: 40,
      ing: [['chickpeas_can', 1120], ['sweet_potato', 800], ['crushed_tom', 800], ['onion', 200], ['garlic', 20], ['rice', 400], ['canola', 30]],
      steps: ['Sauté onion and garlic in oil with cumin, turmeric and paprika.', 'Add cubed sweet potato, drained chickpeas, crushed tomatoes and a cup of water.', 'Simmer covered 25 minutes until the sweet potato is soft.', 'Serve over rice.'] },
    { id: 'roast_veg_quinoa', en: 'Roasted vegetables with quinoa', he: 'ירקות צלויים עם קינואה', meal: 'main', time: 45, shabbatDinner: true,
      ing: [['eggplant', 500], ['zucchini', 500], ['pepper', 400], ['onion', 200], ['olive_oil', 50], ['quinoa', 400], ['lemon', 50]],
      steps: ['Heat oven to 220°C. Cut vegetables into chunks, toss with olive oil and salt.', 'Roast 30 minutes, turning once.', 'Cook quinoa 15 minutes.', 'Serve vegetables over quinoa with a squeeze of lemon.'] },
    { id: 'veg_soup', en: 'Vegetable soup with rice', he: 'מרק ירקות עם אורז', meal: 'main', time: 45,
      ing: [['carrot', 400], ['potato', 500], ['zucchini', 400], ['onion', 200], ['parsley', 1], ['rice', 200], ['olive_oil', 30]],
      steps: ['Sauté onion in olive oil 5 minutes.', 'Add diced carrot, potato and zucchini with 2 L water; season with salt and turmeric.', 'Simmer 25 minutes, add rice and cook 15 more.', 'Finish with chopped parsley.'] },
    // ----- Second batch: everyday Israeli family dishes -----
    { id: 'cottage_plate', en: 'Cottage cheese, salad & bread', he: 'קוטג׳, סלט ולחם', meal: 'breakfast', time: 10, noCook: true,
      ing: [['cottage', 500], ['bread', 400], ['cucumber', 300], ['tomato', 300], ['olive_oil', 15]],
      steps: ['Cut cucumbers and tomatoes into a salad and dress with olive oil and salt.', 'Serve with cottage cheese and sliced bread.'] },
    { id: 'toast', en: 'Cheese & tomato toasties', he: 'טוסטים עם גבינה ועגבנייה', meal: 'breakfast', time: 15,
      ing: [['bread', 600], ['yellow_cheese', 200], ['tomato', 200], ['cucumber', 300]],
      steps: ['Fill bread slices with yellow cheese and tomato slices.', 'Toast in a sandwich press or a dry pan until the cheese melts.', 'Serve with cucumber sticks.'] },
    { id: 'bolognese', en: 'Spaghetti bolognese', he: 'ספגטי בולונז', meal: 'main', time: 35,
      ing: [['ground_beef', 500], ['pasta', 500], ['crushed_tom', 800], ['onion', 200], ['garlic', 20], ['canola', 30]],
      steps: ['Fry chopped onion and garlic in oil until soft.', 'Add the ground beef and break it up; cook until browned.', 'Add crushed tomatoes, salt, pepper and oregano; simmer 20 minutes.', 'Cook the pasta and serve with the sauce.'] },
    { id: 'chicken_patties', en: 'Chicken patties with rice', he: 'קציצות עוף עם אורז', meal: 'main', time: 40,
      ing: [['ground_chicken', 1000], ['onion', 150], ['eggs', 2], ['breadcrumbs', 150], ['parsley', 1], ['canola', 150], ['rice', 400]],
      steps: ['Mix the ground chicken with grated onion, eggs, half the breadcrumbs, chopped parsley, salt and pepper.', 'Shape flat patties and coat in the remaining breadcrumbs.', 'Fry in shallow oil 4 minutes per side until golden and cooked through.', 'Meanwhile cook the rice; serve together.'] },
    { id: 'fasolia', en: 'Fasolia (white bean stew) with rice', he: 'פסולייה עם אורז', meal: 'main', time: 100,
      ing: [['white_beans', 500], ['tomato_paste', 200], ['onion', 200], ['garlic', 20], ['canola', 30], ['rice', 400]],
      steps: ['Soak the beans overnight, then drain.', 'Fry chopped onion and garlic in oil, add the tomato paste and fry 2 minutes.', 'Add the beans, cumin, paprika, salt and water to cover; simmer covered 80 minutes until soft.', 'Serve over rice.'] },
    { id: 'rice_peas_eggs', en: 'Rice with peas, carrots & fried eggs', he: 'אורז עם אפונה וגזר וביצי עין', meal: 'main', time: 30,
      ing: [['rice', 400], ['peas_carrots', 800], ['onion', 150], ['canola', 30], ['eggs', 8]],
      steps: ['Fry chopped onion in oil, add the rice and stir 2 minutes.', 'Add the frozen peas and carrots, salt and 3 cups of boiling water; cook covered on low 18 minutes.', 'Fry the eggs and serve on top of the rice.'] },
    { id: 'roast_chicken_rice', en: 'Oven chicken with rice', he: 'עוף בתנור עם אורז', meal: 'main', time: 90, shabbatDinner: true, shabbatLunch: true,
      ing: [['whole_chicken', 1600], ['rice', 400], ['onion', 300], ['garlic', 20], ['canola', 30]],
      steps: ['Heat the oven to 200°C.', 'Spread the rice and sliced onion in a deep roasting tin; add 3 cups of boiling water and salt.', 'Season the chicken pieces with garlic, paprika, salt and oil and lay them on top.', 'Cover with foil and bake 50 minutes, then uncover and bake 25 minutes more until golden.'] },
    { id: 'zucchini_fritters', en: 'Zucchini fritters with white cheese', he: 'לביבות קישואים עם גבינה לבנה', meal: 'main', time: 35,
      ing: [['zucchini', 1000], ['eggs', 4], ['flour', 150], ['white_cheese', 250], ['canola', 100], ['tomato', 300], ['cucumber', 300]],
      steps: ['Grate the zucchini, salt it and squeeze out the liquid well.', 'Mix with eggs, flour, salt and pepper.', 'Fry spoonfuls in shallow oil, 3 minutes per side.', 'Serve with white cheese and a chopped salad.'] },
    { id: 'pasta_rosa', en: 'Pasta in rosé sauce with mushrooms', he: 'פסטה ברוטב רוזה עם פטריות', meal: 'main', time: 25,
      ing: [['pasta', 500], ['sweet_cream', 250], ['crushed_tom', 400], ['mushroom', 250], ['garlic', 15], ['olive_oil', 20]],
      steps: ['Fry sliced mushrooms and garlic in olive oil until browned.', 'Add the crushed tomatoes and cook 5 minutes, then stir in the cream and season.', 'Cook the pasta and mix it into the sauce.'] },
    { id: 'tuna_patties', en: 'Tuna patties with salad', he: 'קציצות טונה עם סלט', meal: 'main', time: 40,
      ing: [['tuna', 640], ['potato', 400], ['eggs', 2], ['breadcrumbs', 100], ['onion', 100], ['canola', 150], ['cucumber', 300], ['tomato', 300]],
      steps: ['Boil the potatoes until soft and mash them.', 'Mix with drained tuna, eggs, grated onion, breadcrumbs, salt and pepper.', 'Shape patties and fry in shallow oil 3 minutes per side.', 'Serve with a chopped salad.'] },
    { id: 'split_pea_soup', en: 'Split pea soup', he: 'מרק אפונה', meal: 'main', time: 70,
      ing: [['split_peas', 500], ['carrot', 300], ['potato', 400], ['onion', 200], ['olive_oil', 30]],
      steps: ['Fry chopped onion in olive oil until soft.', 'Add rinsed split peas, diced carrot and potato and 2 litres of water.', 'Simmer 60 minutes until the peas fall apart; season with salt, pepper and cumin.'] },
    { id: 'veg_hamin', en: 'Vegetarian hamin (Shabbat stew)', he: 'חמין צמחוני', meal: 'main', time: 120, shabbatLunch: true, shabbatOnly: true,
      ing: [['chickpeas', 300], ['potato', 1000], ['sweet_potato', 400], ['eggs', 6], ['onion', 300], ['rice', 300], ['tomato_paste', 100], ['canola', 40]],
      steps: ['Soak the chickpeas overnight.', 'Before Shabbat: fry the onion in oil with the tomato paste, paprika and turmeric.', 'Add the chickpeas, potatoes, sweet potato and whole raw eggs in their shells; put the rice in a cooking bag on top. Cover with water and season.', 'Cook at least 1–2 hours before Shabbat, then move to a plata, covered flame (blech) or slow cooker with enough water for the night.'] },
    { id: 'kugel', en: 'Jerusalem kugel', he: 'קוגל ירושלמי', meal: 'main', time: 120, shabbatLunch: true, shabbatOnly: true,
      ing: [['thin_noodles', 500], ['sugar', 200], ['canola', 150], ['eggs', 4]],
      steps: ['Cook the noodles and drain well.', 'Caramelise the sugar in the oil until dark amber, then mix quickly into the noodles.', 'Cool slightly, mix in the eggs, plenty of black pepper and salt.', 'Bake in a greased tin at 180°C for 1 hour; before Shabbat, keep it warm on the plata.'] },
    // Non-kosher (only offered when kosher is off; ingredients only at Tiv Taam)
    { id: 'pork_chops', en: 'Pork chops with apples', he: 'צלעות חזיר עם תפוחים', meal: 'main', time: 35,
      ing: [['pork', 800], ['apple', 400], ['onion', 200], ['potato', 800], ['olive_oil', 30]],
      steps: ['Roast potato wedges at 200°C for 30 minutes.', 'Sear seasoned chops 4 minutes per side; rest.', 'In the same pan soften onion and apple slices; serve on top.'] },
    { id: 'shrimp_pasta', en: 'Garlic shrimp pasta', he: 'פסטה שרימפס ושום', meal: 'main', time: 20,
      ing: [['shrimp', 400], ['pasta', 500], ['garlic', 30], ['olive_oil', 40], ['lemon', 50], ['parsley', 1]],
      steps: ['Cook pasta.', 'Fry garlic in olive oil, add shrimp and cook 3 minutes.', 'Toss with pasta, lemon and parsley.'] },
  ];

  // ---------- Live prices ----------
  // data/prices.js (written by backend/update_prices.py) sets SAL_LIVE_PRICES for the default
  // branches. When the user picks other branches, the app calls applyLive() with their prices.
  // The exported STORES / PRICES / PRICE_INFO objects are updated in place, so every module that
  // holds a reference to them sees the new data.
  const COLORS = { shufersal: '#d11f3c', ramilevy: '#1f6fd1', carrefour: '#1c4fa0', victory: '#d1531f', osherad: '#7a3fc0', yochananof: '#13945a', tivtaam: '#b08a00' };
  const NON_KOSHER_CHAINS = ['tivtaam']; // chains that aren't under kashrut supervision as a store
  const OUT_STORES = [];
  const OUT_PRICES = {};
  const PRICE_INFO = {}; // PRICE_INFO[productId][storeId] = the real product that was matched

  function useSample() {
    OUT_STORES.splice(0, OUT_STORES.length, ...STORES);
    for (const p of PRODUCTS) { OUT_PRICES[p.id] = Object.assign({}, PRICES[p.id]); PRICE_INFO[p.id] = {}; }
  }

  // live = { stores: { chainId: {name, he, branch, branchId, fetched} }, prices: { productId: { chainId: {price, ...} } } }
  function applyLive(live) {
    OUT_STORES.splice(0, OUT_STORES.length, ...Object.entries(live.stores).map(([id, s]) => ({
      id, name: s.name, he: s.he, branch: s.branch, branchId: s.branchId, fetched: s.fetched,
      kosherStore: !NON_KOSHER_CHAINS.includes(id), color: COLORS[id] || '#555',
    })));
    for (const p of PRODUCTS) {
      OUT_PRICES[p.id] = {};
      PRICE_INFO[p.id] = {};
      const byChain = live.prices[p.id] || {};
      for (const s of OUT_STORES) {
        if (byChain[s.id]) { OUT_PRICES[p.id][s.id] = byChain[s.id].price; PRICE_INFO[p.id][s.id] = byChain[s.id]; }
      }
    }
  }

  const LIVE = g.SAL_LIVE_PRICES && Object.keys(g.SAL_LIVE_PRICES.stores || {}).length ? g.SAL_LIVE_PRICES : null;
  if (LIVE) applyLive(LIVE); else useSample();

  g.SAL_DATA = { STORES: OUT_STORES, PRODUCTS, PRICES: OUT_PRICES, RECIPES, PRICE_INFO, LIVE, SAMPLE_STORES: STORES, applyLive };
})(typeof window !== 'undefined' ? window : globalThis);
