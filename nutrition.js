/*
 * NUTRITION ENGINE
 * ----------------
 * Converts recipe ingredient lists into macro/micronutrient totals.
 * All recipe- and meal-level nutrition is DERIVED from INGREDIENT_DB so the
 * grocery list and nutrition panels always agree with each other.
 */

const NUTRIENT_KEYS = [
  'calories', 'protein', 'carbs', 'fat', 'fiber',
  'calcium', 'iron', 'vitaminD', 'vitaminC', 'vitaminA', 'potassium', 'vitaminB12'
];

function zeroNutrients() {
  const n = {};
  NUTRIENT_KEYS.forEach(k => { n[k] = 0; });
  return n;
}

function addNutrients(a, b, scale) {
  const s = scale === undefined ? 1 : scale;
  NUTRIENT_KEYS.forEach(k => { a[k] += (b[k] || 0) * s; });
  return a;
}

// Standard US volume ratios, used to derive cup/tbsp/tsp/ml from each other.
const CUP_TO_TBSP = 16;
const CUP_TO_TSP = 48;
const CUP_TO_ML = 236.588;

// All ingredients offer these 9 "common" units in the UI. Mass units
// (g/oz/lb/kg) always resolve via GENERIC_UNIT_GRAMS. Volume units
// (cup/tbsp/tsp/ml) are derived per-ingredient from whichever one of
// cup/tbsp/tsp that ingredient declares (see resolveUnitGrams below) - see
// data/ingredients.js for the per-ingredient "volume anchor" convention.
// `each` (a whole/count-based item, e.g. 1 egg) has NO universal conversion
// factor - it's purely per-ingredient (1 egg != 1 tortilla in grams) - so it
// only resolves for ingredients that explicitly declare `each` (or an
// equivalent count unit aliased to `each`, e.g. garlic's `clove`) in
// data/ingredients.js. For ingredients with no `each` declared (e.g. olive
// oil, oats), it still appears in the dropdown for consistency, but
// resolveUnitGrams() intentionally returns undefined rather than guessing a
// fallback weight, and callers treat that the same as any other
// unresolvable unit (0g, logged warning).
const COMMON_UNITS = ['cup', 'tbsp', 'tsp', 'g', 'oz', 'lb', 'ml', 'kg', 'each'];

// Returns the ingredient's cup-to-gram conversion, derived from whichever of
// cup/tbsp/tsp is declared directly on the entry (its "volume anchor").
function getCupGramsForEntry(entry) {
  if (!entry || !entry.units) return undefined;
  if (entry.units.cup !== undefined) return entry.units.cup;
  if (entry.units.tbsp !== undefined) return entry.units.tbsp * CUP_TO_TBSP;
  if (entry.units.tsp !== undefined) return entry.units.tsp * CUP_TO_TSP;
  return undefined;
}

// Resolves the gram weight of one `unit` of a given ingredient DB entry.
// Checks the entry's own declared units first, then derives cup/tbsp/tsp/ml
// from whichever volume unit the entry declares, then falls back to the
// fixed (density-independent) mass-unit factors in GENERIC_UNIT_GRAMS.
function resolveUnitGrams(entry, unit) {
  if (entry && entry.units && entry.units[unit] !== undefined) return entry.units[unit];
  if (unit === 'cup' || unit === 'tbsp' || unit === 'tsp' || unit === 'ml') {
    const cupGrams = getCupGramsForEntry(entry);
    if (cupGrams !== undefined) {
      if (unit === 'cup') return cupGrams;
      if (unit === 'tbsp') return cupGrams / CUP_TO_TBSP;
      if (unit === 'tsp') return cupGrams / CUP_TO_TSP;
      if (unit === 'ml') return cupGrams / CUP_TO_ML;
    }
  }
  return GENERIC_UNIT_GRAMS[unit];
}

// Convert a {name, qty, unit} ingredient line into grams.
function ingredientToGrams(name, qty, unit) {
  const entry = INGREDIENT_DB[name];
  if (!entry) {
    console.warn(`Unknown ingredient "${name}" - treated as 0g/0 nutrition.`);
    return 0;
  }
  const unitGrams = resolveUnitGrams(entry, unit);
  if (unitGrams === undefined) {
    console.warn(`No gram conversion for unit "${unit}" on ingredient "${name}".`);
    return 0;
  }
  return qty * unitGrams;
}

// Returns the nutrient totals (not per-serving) for a single ingredient line.
function ingredientNutrients(name, qty, unit) {
  const entry = INGREDIENT_DB[name];
  const result = zeroNutrients();
  if (!entry) return result;
  const grams = ingredientToGrams(name, qty, unit);
  const factor = grams / 100;
  NUTRIENT_KEYS.forEach(k => { result[k] = (entry.per100g[k] || 0) * factor; });
  return result;
}

// Returns total nutrients (for the whole recipe, i.e. all servings combined).
function recipeTotalNutrients(recipe) {
  const total = zeroNutrients();
  recipe.ingredients.forEach(ing => {
    addNutrients(total, ingredientNutrients(ing.name, ing.qty, ing.unit));
  });
  return total;
}

// Returns nutrients per single serving of the recipe.
function recipePerServingNutrients(recipe) {
  const total = recipeTotalNutrients(recipe);
  const perServing = zeroNutrients();
  NUTRIENT_KEYS.forEach(k => { perServing[k] = total[k] / recipe.servings; });
  return perServing;
}

// Nutrients contributed by `servings` servings of a recipe.
function recipeNutrientsForServings(recipe, servings) {
  const perServing = recipePerServingNutrients(recipe);
  const result = zeroNutrients();
  addNutrients(result, perServing, servings);
  return result;
}

// Breakfast (fixed): 1 serving granola + 1 cup whole milk + 1/4 cup blueberries.
function breakfastNutrients() {
  const total = zeroNutrients();
  addNutrients(total, recipeNutrientsForServings(GRANOLA_RECIPE, 1));
  addNutrients(total, ingredientNutrients('whole milk', 1, 'cup'));
  addNutrients(total, ingredientNutrients('blueberries', 0.25, 'cup'));
  return total;
}

// Toddler lunch (fixed, NOT counted in adult macros): 1 serving of the
// selected toddler main recipe (defaults to Broccoli Bites) + 1/4 cup fruit
// + 1/4 cup vegetable (both selectable).
function toddlerLunchNutrients(mainRecipe, vegetableName) {
  const total = zeroNutrients();
  const main = mainRecipe || BROCCOLI_BITES_RECIPE;
  addNutrients(total, recipeNutrientsForServings(main, 1));
  addNutrients(total, ingredientNutrients('mixed fruit', TODDLER_LUNCH_FIXED.fruitQty, TODDLER_LUNCH_FIXED.fruitUnit));
  addNutrients(total, ingredientNutrients(vegetableName || TODDLER_LUNCH_FIXED.defaultVegetable, TODDLER_LUNCH_FIXED.vegetableQty, TODDLER_LUNCH_FIXED.vegetableUnit));
  return total;
}

// Compute full adult-day nutrition for one day's selections.
// selections: { lunchId, snack1Id, snack2Id, dinnerId, dinnerSideId }
// dinnerSideId is optional (null/undefined when "None" is selected) and, when
// present, contributes one serving on top of the main dinner recipe.
function computeDayAdultNutrients(selections, recipesById) {
  const total = zeroNutrients();
  addNutrients(total, breakfastNutrients());
  const lunch = recipesById[selections.lunchId];
  const snack1 = recipesById[selections.snack1Id];
  const snack2 = recipesById[selections.snack2Id];
  const dinner = recipesById[selections.dinnerId];
  const dinnerSide = selections.dinnerSideId ? recipesById[selections.dinnerSideId] : null;
  if (lunch) addNutrients(total, recipeNutrientsForServings(lunch, 1));
  if (snack1) addNutrients(total, recipeNutrientsForServings(snack1, 1));
  if (snack2) addNutrients(total, recipeNutrientsForServings(snack2, 1));
  if (dinner) addNutrients(total, recipeNutrientsForServings(dinner, 1));
  if (dinnerSide) addNutrients(total, recipeNutrientsForServings(dinnerSide, 1));
  return total;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    NUTRIENT_KEYS,
    COMMON_UNITS,
    zeroNutrients,
    addNutrients,
    getCupGramsForEntry,
    resolveUnitGrams,
    ingredientToGrams,
    ingredientNutrients,
    recipeTotalNutrients,
    recipePerServingNutrients,
    recipeNutrientsForServings,
    breakfastNutrients,
    toddlerLunchNutrients,
    computeDayAdultNutrients
  };
}
