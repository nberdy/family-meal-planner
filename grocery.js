/*
 * GROCERY LIST AGGREGATION
 * ------------------------
 * Aggregates ingredient quantities across a week's selected recipes, scaled
 * by how many people actually eat each meal, plus the fixed daily items.
 *
 * Scaling assumptions (per spec):
 *   - Adult lunch & snacks: 2 full adult servings per day.
 *   - Dinner: 2 adults + 2 toddler half-portions is treated as ~3
 *     adult-equivalent servings per day.
 *   - Toddler lunch's "main" is selectable per day from TODDLER_MAIN_RECIPES
 *     (defaults to Broccoli Bites) and is scaled the same way as adult
 *     lunch/snacks: 2 toddler servings per day, demand summed across the
 *     week per recipe. Several options (Broccoli Bites, Veggie Mini
 *     Muffins, Lentil Patties) happen to be batch-yield recipes, but no
 *     special-casing is needed - the linear per-occurrence scaling below
 *     naturally accumulates into "make N batches" quantities when a
 *     batch-style recipe is selected on multiple days (see the leftover-
 *     sharing note further down for why this sum is correct).
 *   - Granola is still fixed/not selectable (breakfast is identical every
 *     day), so it keeps its own "make a fresh batch this week" checkbox
 *     (checked by default) controlling whether the batch ingredients are
 *     included.
 *
 * Dinner/lunch leftover sharing: dinner and adult-lunch recipes now come
 * from one shared catalog, and the planner defaults each day's adult lunch
 * to the PREVIOUS day's dinner recipe (eating dinner leftovers for lunch).
 * No special-casing is needed here to avoid "double shopping" for a
 * leftover-shared recipe: each meal slot's demand (3 adult-equivalent for a
 * dinner occurrence, 2 for a lunch occurrence) is scaled by
 * demand/recipe.servings and the per-ingredient grams are summed across all
 * slots that use that recipe. Because this scaling is linear, summing a
 * dinner occurrence's contribution and the following day's lunch
 * occurrence's contribution for the SAME recipe is mathematically
 * identical to computing (dinnerDemand + lunchDemand) / recipe.servings
 * once - i.e. the combined-batch quantity the spec calls for falls out of
 * the existing per-occurrence scaling automatically, whether or not the two
 * occurrences happen to be the same recipe.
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
  strawberries: 'cup', orange: 'each', mango: 'each', pineapple: 'cup'
};

function addGrams(bucket, name, grams) {
  bucket[name] = (bucket[name] || 0) + grams;
}

/**
 * Build the aggregated grocery list.
 * @param {Array} weekPlan - 7 entries: { lunchId, snack1Id, snack2Id, dinnerId, toddlerMainId, toddlerFruit, toddlerVegetable }
 * @param {Object} recipesById - map of recipe id -> recipe object
 * @param {Object} options - { makeGranolaBatch: bool }
 * @returns {Object} category -> [{ name, qty, unit, grams }]
 */
function buildGroceryList(weekPlan, recipesById, options) {
  const gramsByIngredient = {};
  const opts = options || {};

  weekPlan.forEach(day => {
    const lunch = recipesById[day.lunchId];
    const snack1 = recipesById[day.snack1Id];
    const snack2 = recipesById[day.snack2Id];
    const dinner = recipesById[day.dinnerId];
    const toddlerMain = recipesById[day.toddlerMainId];

    [{ recipe: lunch, targetServings: 2 }, { recipe: snack1, targetServings: 2 }, { recipe: snack2, targetServings: 2 },
     { recipe: toddlerMain, targetServings: 2 }] // 2 toddlers eat this day's toddler-main recipe
      .forEach(({ recipe, targetServings }) => {
        if (!recipe) return;
        const scale = targetServings / recipe.servings;
        recipe.ingredients.forEach(ing => {
          addGrams(gramsByIngredient, ing.name, ingredientToGrams(ing.name, ing.qty, ing.unit) * scale);
        });
      });

    if (dinner) {
      const scale = 3 / dinner.servings; // 2 adults + 2 toddler half-portions
      dinner.ingredients.forEach(ing => {
        addGrams(gramsByIngredient, ing.name, ingredientToGrams(ing.name, ing.qty, ing.unit) * scale);
      });
    }

    // Fixed daily items.
    addGrams(gramsByIngredient, 'whole milk', ingredientToGrams('whole milk', 1, 'cup'));
    addGrams(gramsByIngredient, 'blueberries', ingredientToGrams('blueberries', 0.25, 'cup'));
    const fruit = day.toddlerFruit || TODDLER_LUNCH_FIXED.defaultFruit;
    addGrams(gramsByIngredient, fruit, ingredientToGrams(fruit, TODDLER_LUNCH_FIXED.fruitQty, TODDLER_LUNCH_FIXED.fruitUnit));
    const veg = day.toddlerVegetable || TODDLER_LUNCH_FIXED.defaultVegetable;
    addGrams(gramsByIngredient, veg, ingredientToGrams(veg, 0.5, 'cup'));
  });

  // Batch items (granola) - only if the user wants a fresh batch this week.
  if (opts.makeGranolaBatch !== false) {
    GRANOLA_RECIPE.ingredients.forEach(ing => {
      addGrams(gramsByIngredient, ing.name, ingredientToGrams(ing.name, ing.qty, ing.unit));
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
