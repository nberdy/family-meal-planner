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

// Convert a {name, qty, unit} ingredient line into grams.
function ingredientToGrams(name, qty, unit) {
  const entry = INGREDIENT_DB[name];
  if (!entry) {
    console.warn(`Unknown ingredient "${name}" - treated as 0g/0 nutrition.`);
    return 0;
  }
  const unitGrams = (entry.units && entry.units[unit] !== undefined)
    ? entry.units[unit]
    : GENERIC_UNIT_GRAMS[unit];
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
    zeroNutrients,
    addNutrients,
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
