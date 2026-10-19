# Copilot instructions: recipe-adding agent

This repo is a static, client-side-only family meal planner (no build step, no
backend; `index.html` + `app.js` + `nutrition.js` + `grocery.js` +
`data/*.js`). This file tells an AI session how to add a new recipe the user
pastes into chat (text, URL, or rough idea) and commit it correctly.

## 1. Recipe data format (`data/recipes.js`)

Three arrays, each exported at the bottom via
`module.exports = { DINNER_RECIPES, ADULT_LUNCH_RECIPES, SNACK_RECIPES }`:

```js
{
  id: 'kebab-case-unique-id',       // unique across ALL recipes in the file
  name: 'Display Name',
  mealType: 'dinner' | 'lunch' | 'snack',
  servings: 5,
  prepMin: 15,
  cookMin: 15,
  lactoVegetarian: true,            // always true for anything added here
  ingredients: [
    { name: 'ingredient key', qty: 2, unit: 'cup' }   // name must match an
    // data/ingredients.js key (or a new one you add), unit must be one this
    // ingredient supports in its `units` map (cup/tbsp/tsp/oz/g/kg/lb/ml/
    // each/slice/clove/stick - whichever that ingredient defines)
  ],
  instructions: [
    'Step one.',
    'Step two.'
  ]
}
```

**Never hand-enter calories/protein/carbs/fat/fiber on the recipe.** Nutrition
is always computed at runtime from `ingredients` (see `nutrition.js`), so the
displayed macros and the grocery list stay consistent by construction.

Dinner recipes go in `DINNER_RECIPES`, adult-lunch recipes in
`ADULT_LUNCH_RECIPES`, snacks in `SNACK_RECIPES`. (See constraint/merge notes
below — dinner and lunch share one runtime pool regardless of which array a
recipe starts in.)

## 2. Ingredient resolution (`data/ingredients.js`)

For every ingredient in a new recipe:

1. **Look it up first.** Check `INGREDIENT_DB` keys case-insensitively, and
   consider common synonyms/forms (e.g. "scallions" ~ "green onion"→`onion`,
   "garbanzo beans"→`chickpeas`, "courgette"→no match, add new). Reuse an
   existing entry whenever the pasted ingredient is clearly the same food
   (e.g. "diced tomatoes" → `tomato`, "corn tortillas" → `tortillas`) rather
   than creating near-duplicate entries.
2. **If missing, resolve via Open Food Facts** (the same approach used by the
   app's in-browser "Add New Ingredient" feature): query
   `https://world.openfoodfacts.org/cgi/search.pl?search_terms=<name>&search_simple=1&action=process&json=1`
   (or the v2 product API), pick the best-matching product (prefer a plain/
   generic result over a heavily branded one), and pull `nutriments` fields
   per 100g: `energy-kcal_100g`, `proteins_100g`, `carbohydrates_100g`,
   `fat_100g`, `fiber_100g`, plus whatever of calcium/iron/vitamin D/vitamin
   C/vitamin A/potassium/vitamin B12 are present. Missing fields default to
   `0`. Add the result to `data/ingredients.js` in the standard shape:
   ```js
   'new ingredient': {
     category: 'Produce' | 'Dairy' | 'Protein-Legumes' | 'Pantry' | 'Other',
     per100g: { calories, protein, carbs, fat, fiber, calcium, iron, vitaminD, vitaminC, vitaminA, potassium, vitaminB12 },
     units: { /* at least the unit(s) the new recipe actually uses, e.g. each: 150, cup: 16, tbsp: 1 */ }
   }
   ```
   Estimate reasonable unit-to-gram conversions (a typical "each"/"cup"/
   "tbsp" weight for that food) the same way the rest of the file does —
   these are approximations, not lab-exact.
3. **Only if the OFF lookup fails or returns no usable match** (network
   error, no results, or nothing with usable nutriment data — OFF's public
   API has in the past rate-limited/blocked anonymous requests from some
   environments), fall back to well-known standard/USDA-style approximate
   values for that food, used the same way manual entry works in-app. State
   clearly in your response that the OFF lookup failed and manual/estimated
   values were used instead, and why.

## 3. Hard constraints — validate before adding

- **Lacto-vegetarian only** for adult lunch/dinner: no meat, poultry, fish,
  or eggs as a main ingredient (dairy/cheese/yogurt/paneer are fine). Snacks
  follow the same rule.
- **Dinner**: `servings` 4-6, and `prepMin + cookMin < 60`.
- **Snack**: minimal prep (no-cook or near-no-cook), and computed calories
  per serving between 100-250 kcal (compute from ingredients ÷ servings
  before accepting — don't guess).
- **Adult lunch**: no hard serving/time limits of its own, but see the merge
  note below — in practice it should still look like a reasonable lunch
  (lacto-vegetarian, sensible ingredient list).

If a pasted recipe violates any of these (wrong protein source, dinner over
60 min or outside 4-6 servings, snack outside 100-250 kcal, etc.), **stop and
ask the user how to proceed** (adjust servings/time, confirm it's fine as a
different meal type, etc.) rather than silently forcing it in or silently
"fixing" the numbers.

## 4. Dinner/lunch merged pool

`app.js` combines `DINNER_RECIPES` and `ADULT_LUNCH_RECIPES` into one shared
`MAIN_DISH_RECIPES` array at runtime, used for *both* the dinner and adult
lunch dropdowns (so a dinner's leftovers can be picked as the next day's
lunch, and vice versa). Practically this means: a recipe you add to either
array just needs to satisfy the dinner constraints above (4-6 servings, <60
min total) to safely appear in both dropdowns — put it in `DINNER_RECIPES`
unless the user specifically frames it as lunch-only.

## 5. Workflow

1. Parse the pasted recipe (text/URL/idea) into the structured format above.
2. Resolve every ingredient per §2 (reuse existing entries where possible;
   add new ones to `data/ingredients.js` as needed).
3. Compute servings-adjusted nutrition from the ingredient list (never
   hand-enter macros) and check it against §3's constraints.
4. If a constraint fails, stop and ask the user instead of adding it anyway.
5. Assign a unique kebab-case `id`, pick the right array (`DINNER_RECIPES` /
   `ADULT_LUNCH_RECIPES` / `SNACK_RECIPES`), and append the recipe object,
   matching existing formatting/ingredient-name conventions in the file.
6. Commit with a descriptive message (e.g. `Add recipe: <name>`) and push to
   `main` — unless the user says otherwise.
