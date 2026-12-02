/*
 * Sal (סל) — approximate nutrition per 100 g (or 100 ml) of each ingredient, as bought.
 * [kcal, protein g, carbohydrate g, fat g]. Typical values from standard food tables, rounded.
 * Items sold with bone (drumsticks, whole chicken) or liquid (canned chickpeas, corn) are per 100 g
 * as bought. These are estimates for planning, not medical or dietary advice.
 */
(function (g) {
  'use strict';
  const N = {
    tomato: [18, 0.9, 3.9, 0.2], cucumber: [15, 0.7, 3.6, 0.1], onion: [40, 1.1, 9.3, 0.1],
    potato: [77, 2, 17, 0.1], sweet_potato: [86, 1.6, 20, 0.1], carrot: [41, 0.9, 10, 0.2],
    pepper: [31, 1, 6, 0.3], eggplant: [25, 1, 6, 0.2], zucchini: [17, 1.2, 3.1, 0.3],
    lemon: [29, 1.1, 9.3, 0.3], banana: [89, 1.1, 23, 0.3], apple: [52, 0.3, 14, 0.2],
    avocado: [160, 2, 9, 15], garlic: [149, 6.4, 33, 0.5], parsley: [36, 3, 6, 0.8],
    cilantro: [23, 2.1, 3.7, 0.5], mushroom: [22, 3.1, 3.3, 0.3],
    eggs: [143, 12.6, 0.7, 9.5], milk: [60, 3.3, 4.7, 3], white_cheese: [95, 9, 4, 5],
    yellow_cheese: [350, 26, 0, 28], feta: [250, 17, 1, 20], yogurt: [130, 6, 4, 10],
    labane: [160, 6, 4, 13], parmesan: [430, 38, 4, 29], sour_cream: [160, 3, 4, 15],
    cottage: [100, 11, 3.5, 5], sweet_cream: [300, 2, 3, 32],
    chicken_breast: [120, 23, 0, 2.6], chicken_thigh: [177, 19, 0, 11], drumsticks: [150, 13, 0, 10],
    whole_chicken: [150, 13, 0, 11], ground_chicken: [143, 17, 0, 8], ground_beef: [250, 17, 0, 20],
    beef_stew: [200, 19, 0, 14], salmon: [208, 20, 0, 13], tilapia: [96, 20, 0, 1.7],
    tuna: [190, 27, 0, 8], pork: [200, 20, 0, 13], shrimp: [85, 20, 0, 0.5],
    bread: [260, 9, 49, 3], pita: [275, 9, 55, 1.2], challah: [300, 9, 52, 6],
    flour: [364, 10, 76, 1], breadcrumbs: [395, 13, 72, 5], pasta: [371, 13, 75, 1.5],
    ptitim: [360, 12, 73, 1.5], oats: [389, 17, 66, 7], rice: [360, 7, 80, 0.6],
    quinoa: [368, 14, 64, 6], thin_noodles: [384, 14, 71, 4.4],
    lentils: [352, 25, 63, 1], red_lentils: [358, 24, 63, 2], chickpeas: [364, 19, 61, 6],
    chickpeas_can: [85, 4.5, 14, 1.5], white_beans: [333, 23, 60, 1], split_peas: [341, 25, 60, 1],
    crushed_tom: [32, 1.6, 7, 0.2], tomato_paste: [82, 4.3, 19, 0.5], corn: [80, 2.5, 17, 1],
    peas_carrots: [60, 3.5, 10, 0.4], tahini: [595, 17, 21, 54], hummus: [250, 7, 14, 18],
    tofu: [120, 12, 2, 7], soy_sauce: [53, 8, 5, 0], olive_oil: [820, 0, 0, 92], canola: [820, 0, 0, 92],
    silan: [300, 1, 75, 0], honey: [304, 0.3, 82, 0], sugar: [387, 0, 100, 0], walnuts: [654, 15, 14, 65],
  };
  // Grams per piece or bunch, for items counted rather than weighed.
  const GRAMS_EACH = { eggs: 50, pita: 90, challah: 500, parsley: 50, cilantro: 50 };

  // Nutrition per serving of a recipe (recipes serve 4).
  function perServing(recipe, PRODUCT) {
    const tot = [0, 0, 0, 0];
    for (const [pid, qty] of recipe.ing) {
      const n = N[pid];
      if (!n) continue;
      const p = PRODUCT[pid];
      let grams = (p.unit === 'pcs' || p.unit === 'bunch') ? qty * (GRAMS_EACH[pid] || 100) : qty;
      // Deep- or shallow-frying oil: most of it stays in the pan (assume about a fifth is absorbed).
      if ((pid === 'canola' || pid === 'olive_oil') && qty >= 150) grams = qty * 0.2;
      for (let i = 0; i < 4; i++) tot[i] += n[i] * grams / 100;
    }
    return { kcal: Math.round(tot[0] / 4), protein: Math.round(tot[1] / 4), carbs: Math.round(tot[2] / 4), fat: Math.round(tot[3] / 4) };
  }

  g.SAL_NUTRITION = { N, perServing };
})(typeof window !== 'undefined' ? window : globalThis);
