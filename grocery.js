/*
 * GROCERY LIST AGGREGATION
 * ------------------------
 * Aggregates ingredient quantities across a week's selected recipes, scaled
 * by how many people actually eat each meal (a per-week "Adults"/"Toddlers"
 * headcount set in the planner UI, defaulting to 2/2), plus the fixed daily
 * items.
 *
 * Scaling assumptions (per spec, now headcount-driven instead of hardcoded):
 *   - Adult lunch: one full serving per adult per day (toddlers not counted
 *     here - they eat their own toddler-lunch main instead).
 *   - Snacks (snack1/snack2) & dinner (+ optional dinner side): shared by
 *     everyone, scaled by (adultCount + toddlerCount * 0.5) adult-equivalent
 *     servings - adults get a full serving and each toddler is counted as a
 *     half-portion (reduces to the old "~3 adult-equivalent servings" figure
 *     at the default 2 adults / 2 toddlers). This is a GROCERY QUANTITY
 *     assumption only - it does NOT affect the adult macro panel, which
 *     still reflects just one adult serving of the recipe regardless of how
 *     many adult-equivalent servings are shopped for.
 *   - Toddler lunch's "main" is selectable per day from TODDLER_MAIN_RECIPES
 *     (defaults to Broccoli Bites) and is scaled the same way as adult
 *     lunch: one serving per toddler per day, demand summed across
 *     the week per recipe. Several options (Broccoli Bites, Veggie Mini
 *     Muffins, Lentil Patties) happen to be batch-yield recipes, but no
 *     special-casing is needed - the linear per-occurrence scaling below
 *     naturally accumulates into "make N batches" quantities when a
 *     batch-style recipe is selected on multiple days (see the leftover-
 *     sharing note further down for why this sum is correct).
 *   - Toddler lunch's fixed fruit and vegetable portions (both default to
 *     1/4 cup, configurable in data/fixed-items.js) scale by toddlerCount
 *     (both toddlers eat their own portion each day).
 *   - Breakfast (whole milk + blueberries + granola) is an adult-macro item
 *     for the adult macro panel (see data/fixed-items.js: "Breakfast is
 *     counted in adult macros; toddler lunch is NOT"), but toddlers DO
 *     share breakfast in practice, so its grocery *quantities* scale by
 *     (adultCount + toddlerCount * 0.5) adult-equivalent servings, same as
 *     dinner/snacks - this only affects how much milk/blueberries/granola
 *     is shopped for, not the adult macro calculation.
 *   - Granola is still fixed/not selectable (breakfast is identical every
 *     day), so it keeps its own "make a fresh batch this week" checkbox
 *     (checked by default); when checked, enough batches are included to
 *     cover (adultCount + toddlerCount * 0.5) servings/day for all 7 days
 *     (rounded up to whole batches), rather than always exactly one batch.
 *
 * Dinner/lunch leftover sharing: dinner and adult-lunch recipes now come
 * from one shared catalog, and the planner defaults each day's adult lunch
 * to the PREVIOUS day's dinner recipe (eating dinner leftovers for lunch).
 * No special-casing is needed here to avoid "double shopping" for a
 * leftover-shared recipe: each meal slot's demand (adultCount +
 * toddlerCount*0.5 adult-equivalent for a dinner occurrence, adultCount for
 * a lunch occurrence) is scaled by demand/recipe.servings and the
 * per-ingredient grams are summed across all slots that use that recipe.
 * Because this scaling is linear, summing a dinner occurrence's
 * contribution and the following day's lunch occurrence's contribution for
 * the SAME recipe is mathematically identical to computing (dinnerDemand +
 * lunchDemand) / recipe.servings once - i.e. the combined-batch quantity
 * the spec calls for falls out of the existing per-occurrence scaling
 * automatically, whether or not the two occurrences happen to be the same
 * recipe.
 */

// Preferred unit to display aggregated quantities in, per ingredient.
// Falls back to the first declared unit (excluding 'g'/'oz' generic) if unset.
const PREFERRED_DISPLAY_UNIT = {
  oats: 'cup', almonds: 'cup', 'olive oil': 'cup', honey: 'cup', 'flax seeds': 'cup',
  cinnamon: 'tbsp', quinoa: 'cup', broccoli: 'cup', 'cheddar cheese': 'cup', egg: 'each',
  breadcrumbs: 'cup', 'whole milk': 'cup', blueberries: 'cup', 'green peas': 'cup',
  carrots: 'cup', 'green beans': 'cup', lentils: 'cup', chickpeas: 'cup', tofu: 'oz',
  paneer: 'oz', 'greek yogurt': 'cup', 'black beans': 'cup', 'cottage cheese': 'cup',
  'mixed vegetables': 'cup', rice: 'cup', pasta: 'cup', bread: 'slice', tortillas: 'each',
  'mixed nuts': 'cup', 'peanut butter': 'cup', hummus: 'cup', 'feta cheese': 'cup',
  'mozzarella cheese': 'cup', 'parmesan cheese': 'cup', tomato: 'cup', onion: 'cup',
  garlic: 'clove', ginger: 'tbsp', 'heavy cream': 'cup', 'sour cream': 'cup',
  'sweet potato': 'cup', spinach: 'cup', cucumber: 'cup', 'bell pepper': 'cup',
  corn: 'cup', 'dried cranberries': 'cup', walnuts: 'cup', 'whole wheat crackers': 'oz',
  grapes: 'cup', 'string cheese': 'stick', 'pita chips': 'oz', banana: 'each',
  apple: 'each', 'mixed fruit': 'cup', edamame: 'cup', basil: 'tbsp',
  'crushed tomatoes': 'cup', 'vegetable oil': 'tbsp', butter: 'tbsp', salsa: 'cup',
  'lime juice': 'tbsp', 'soy sauce': 'tbsp', 'sesame oil': 'tbsp', 'chili powder': 'tsp',
  cumin: 'tsp', turmeric: 'tsp', 'garam masala': 'tsp', paprika: 'tsp', 'onion powder': 'tsp',
  seitan: 'oz', 'protein powder': 'scoop',
  granola: 'cup', 'whole wheat flour': 'cup', zucchini: 'cup',
  'baking powder': 'tsp', 'pita bread': 'each',
  strawberries: 'cup', orange: 'each', mango: 'each', pineapple: 'cup',
  celery: 'cup', 'vegetable broth': 'cup', 'nutritional yeast': 'tbsp', dill: 'tbsp',
  shallots: 'each', mushrooms: 'cup', 'port wine': 'cup', thyme: 'tsp',
  'ground coriander': 'tsp', 'ground ginger': 'tsp', 'chili pepper': 'each',
  'basmati rice': 'cup', 'mustard seeds': 'tbsp', 'ground cloves': 'tsp'
};

function addGrams(bucket, name, grams) {
  bucket[name] = (bucket[name] || 0) + grams;
}

/**
 * Build the aggregated grocery list.
 * @param {Array} weekPlan - 7 entries: { lunchId, snack1Id, snack2Id, dinnerId, toddlerMainId, toddlerFruit, toddlerVegetable }
 * @param {Object} recipesById - map of recipe id -> recipe object
 * @param {Object} options - { makeGranolaBatch: bool, adultCount: number, toddlerCount: number }
 *   adultCount/toddlerCount default to 2/2 (the original hardcoded assumption) if omitted.
 * @returns {Object} category -> [{ name, qty, unit, grams }]
 */
function buildGroceryList(weekPlan, recipesById, options) {
  const gramsByIngredient = {};
  const opts = options || {};
  const adultCount = Number.isFinite(opts.adultCount) ? opts.adultCount : 2;
  const toddlerCount = Number.isFinite(opts.toddlerCount) ? opts.toddlerCount : 2;

  weekPlan.forEach(day => {
    const lunch = recipesById[day.lunchId];
    const snack1 = recipesById[day.snack1Id];
    const snack2 = recipesById[day.snack2Id];
    const dinner = recipesById[day.dinnerId];
    const dinnerSide = day.dinnerSideId ? recipesById[day.dinnerSideId] : null;
    const toddlerMain = recipesById[day.toddlerMainId];

    // Adult-only: one full serving per adult per day.
    [{ recipe: lunch, targetServings: adultCount },
     { recipe: toddlerMain, targetServings: toddlerCount }] // toddlerCount toddlers eat this day's toddler-main recipe
      .forEach(({ recipe, targetServings }) => {
        if (!recipe) return;
        const scale = targetServings / recipe.servings;
        recipe.ingredients.forEach(ing => {
          addGrams(gramsByIngredient, ing.name, ingredientToGrams(ing.name, ing.qty, ing.unit) * scale);
        });
      });

    // Shared by everyone (grocery quantities only): adults + toddler half-portions.
    const adultEquivalent = adultCount + toddlerCount * 0.5;
    [snack1, snack2, dinner, dinnerSide].forEach(recipe => {
      if (!recipe) return;
      const scale = adultEquivalent / recipe.servings;
      recipe.ingredients.forEach(ing => {
        addGrams(gramsByIngredient, ing.name, ingredientToGrams(ing.name, ing.qty, ing.unit) * scale);
      });
    });

    // Fixed daily items. Breakfast quantities scale like dinner/snacks
    // (adults + toddler half-portions, since toddlers share breakfast in
    // practice) even though breakfast counts only toward adult macros;
    // toddler fruit/vegetable are per-toddler.
    addGrams(gramsByIngredient, 'whole milk', ingredientToGrams('whole milk', 1, 'cup') * adultEquivalent);
    addGrams(gramsByIngredient, 'blueberries', ingredientToGrams('blueberries', 0.25, 'cup') * adultEquivalent);
    const fruit = day.toddlerFruit || TODDLER_LUNCH_FIXED.defaultFruit;
    addGrams(gramsByIngredient, fruit, ingredientToGrams(fruit, TODDLER_LUNCH_FIXED.fruitQty, TODDLER_LUNCH_FIXED.fruitUnit) * toddlerCount);
    const veg = day.toddlerVegetable || TODDLER_LUNCH_FIXED.defaultVegetable;
    addGrams(gramsByIngredient, veg, ingredientToGrams(veg, TODDLER_LUNCH_FIXED.vegetableQty, TODDLER_LUNCH_FIXED.vegetableUnit) * toddlerCount);
  });

  // Batch items (granola) - only if the user wants a fresh batch this week.
  // Scales the number of batches to cover (adultCount + toddlerCount * 0.5)
  // adult-equivalent servings/day for all 7 days, rounded up to whole batches.
  if (opts.makeGranolaBatch !== false) {
    const neededServings = (adultCount + toddlerCount * 0.5) * 7;
    const batchesNeeded = Math.max(0, Math.ceil(neededServings / GRANOLA_RECIPE.servings));
    GRANOLA_RECIPE.ingredients.forEach(ing => {
      addGrams(gramsByIngredient, ing.name, ingredientToGrams(ing.name, ing.qty, ing.unit) * batchesNeeded);
    });
  }

  // Convert grams back into display-friendly units, grouped by category.
  const categories = {};
  Object.keys(gramsByIngredient).sort().forEach(name => {
    const entry = INGREDIENT_DB[name];
    if (!entry) return;
    const grams = gramsByIngredient[name];
    if (grams <= 0.001) return;
    const displayUnit = PREFERRED_DISPLAY_UNIT[name] || Object.keys(entry.units)[0] || 'g';
    const unitGrams = (entry.units && entry.units[displayUnit] !== undefined)
      ? entry.units[displayUnit]
      : GENERIC_UNIT_GRAMS[displayUnit] || 1;
    const qty = grams / unitGrams;
    const category = entry.category || 'Other';
    if (!categories[category]) categories[category] = [];
    categories[category].push({
      name,
      qty: Math.ceil(qty - 1e-9),
      unit: displayUnit,
      grams: Math.round(grams)
    });
  });

  return categories;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildGroceryList, PREFERRED_DISPLAY_UNIT };
}
