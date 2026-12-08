# Copilot instructions: recipe-adding agent

This repo is a static, client-side-only family meal planner (no build step, no
backend; `index.html` + `app.js` + `nutrition.js` + `grocery.js` +
`data/*.js`). This file tells an AI session how to add a new recipe the user
pastes into chat (text, URL, or rough idea) and commit it correctly.

## 1. Recipe data format (`data/recipes.js`)

This workflow is scoped to adult dinner/lunch/snack recipes. Each lives in one
of three arrays, each exported at the bottom via
`module.exports = { DINNER_RECIPES, ADULT_LUNCH_RECIPES, SNACK_RECIPES, ... }`:

```js
{
  id: 'kebab-case-unique-id',       // unique across ALL recipes in the file
  name: 'Display Name',
  mealType: 'dinner' | 'lunch' | 'snack',
  servings: 5,                      // REQUIRED - see hard rule below, never guess/default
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

**Note on other catalogs**: `data/recipes.js` also exports `BREAKFAST_RECIPES`
(`mealType: 'breakfast'`, fixed/not selectable — Granola) and
`TODDLER_MAIN_RECIPES` (`mealType: 'toddler'`, shown to users as "Children's
Mains"/"Children's Lunch Main" — the internal export name is unchanged) — the
children's lunch "main" is now a swappable per-day dropdown (defaults to
Broccoli Bites), following the same format/rules as above: `servings` still
required, nutrition still derived from `ingredients`, and children's-main
recipes should still generally be lacto-vegetarian unless there's a good
reason otherwise (e.g. Broccoli Bites contains egg and is deliberately
flagged `lactoVegetarian: false`). These two catalogs are out of scope for
this chat-based workflow unless the user explicitly asks to add a
children's-main or breakfast recipe.

**Dinner side dishes**: `data/recipes.js` also exports `DINNER_SIDE_RECIPES`
(`mealType: 'dinner-side'`) — an optional per-day "Dinner Side" dropdown next
to the main Dinner dropdown in the weekly grid, defaulting to "None" every
day (including Saturday — there is no Saturday special-casing anywhere in
this app anymore). When a side is picked, it contributes one extra serving
of nutrition to that day's adult totals (on top of the main dinner) and its
ingredients are added to the grocery list, scaled the same way as the main
dinner (adultCount + toddlerCount × 0.5 adult-equivalent servings ÷ the side
recipe's own `servings`). Side dishes use the same recipe object schema as
everything else (`servings` required, nutrition derived from `ingredients`,
full `instructions`) and must still be lacto-vegetarian, but — unlike main
`DINNER_RECIPES` — do **not** need to independently satisfy the 4-6
servings/<60 min constraints as a complete standalone meal (a side dish
supplements, rather than replaces, the main dinner). Add new side-dish
recipes to `DINNER_SIDE_RECIPES` the same way you'd add any other recipe.

## 2. Ingredient resolution (`data/ingredients.js`)

For every ingredient in a new recipe:

1. **Look it up first.** Check `INGREDIENT_DB` keys case-insensitively, and
   consider common synonyms/forms (e.g. "scallions" ~ "green onion"→`onion`,
   "garbanzo beans"→`chickpeas`, "courgette"→no match, add new). Reuse an
   existing entry whenever the pasted ingredient is clearly the same food
   (e.g. "diced tomatoes" → `tomato`, "corn tortillas" → `tortillas`) rather
   than creating near-duplicate entries.
2. **If missing, resolve via USDA FoodData Central (FDC)** (the same source
   used by the app's in-browser "Add New Ingredient" feature). This requires
   a free API key (https://fdc.nal.usda.gov/api-key-signup.html):
   - **In the browser app**, the key is read from `localStorage` (set once
     by the user via the ⚙️ Settings panel) — no action needed from you there.
   - **When operating via chat** (no browser context), you have no access to
     the user's saved browser key. If a lookup is needed, ask the user to
     paste their FDC API key into the conversation for that session's use
     only. **Never write the key to any committed file, commit message, or
     log** — use it only as an in-memory value for the API call(s) needed,
     then discard it.
   - Query: `GET https://api.nal.usda.gov/fdc/v1/foods/search?query=<name>&dataType=Foundation,SR%20Legacy&pageSize=10&api_key=<key>`.
     Prefer `Foundation`/`SR Legacy` results (generic ingredient data) over
     branded products when available. Pick the best-matching food from
     `foods[]`.
   - Map `foodNutrients[]` entries (matched by `nutrientId`, value is per
     100g) to our fields:
     - `1008` Energy → `calories` (kcal)
     - `1003` Protein → `protein` (g)
     - `1005` Carbohydrate, by difference → `carbs` (g)
     - `1004` Total lipid (fat) → `fat` (g)
     - `1079` Fiber, total dietary → `fiber` (g)
     - `1087` Calcium, Ca → `calcium` (mg)
     - `1089` Iron, Fe → `iron` (mg)
     - `1114` Vitamin D (D2 + D3) → `vitaminD` (mcg)
     - `1162` Vitamin C → `vitaminC` (mg)
     - `1106` Vitamin A, RAE → `vitaminA` (mcg)
     - `1092` Potassium, K → `potassium` (mg)
     - `1178` Vitamin B-12 → `vitaminB12` (mcg)

     Missing fields default to `0`. Add the result to `data/ingredients.js`
     in the standard shape:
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
3. **Only if the FDC lookup fails or returns no usable match** (no API key
   available for this session, network error, no results, or nothing with
   usable nutrient data), fall back to well-known standard/USDA-style
   approximate values for that food, used the same way manual entry works
   in-app. State clearly in your response that the FDC lookup wasn't
   possible/failed and manual/estimated values were used instead, and why.

## 3. Hard constraints — validate before adding

- **`servings` is REQUIRED and must come from the user — never guess, infer,
  or default it.** If the pasted recipe doesn't state a number of servings
  (e.g. it only gives a yield like "makes a big batch" or omits it entirely),
  **stop and ask the user for the serving count before adding the recipe.**
  Do not proceed with an assumed value (not even a "reasonable" one like 4).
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
2. **Check `servings` first.** If it's not explicitly stated, stop and ask
   the user for it before doing anything else — do not resolve ingredients
   or compute nutrition using a guessed value.
3. Resolve every ingredient per §2 (reuse existing entries where possible;
   add new ones to `data/ingredients.js` as needed).
4. Compute servings-adjusted nutrition from the ingredient list (never
   hand-enter macros) and check it against §3's constraints.
5. If a constraint fails, stop and ask the user instead of adding it anyway.
6. Assign a unique kebab-case `id`, pick the right array (`DINNER_RECIPES` /
   `ADULT_LUNCH_RECIPES` / `SNACK_RECIPES`), and append the recipe object,
   matching existing formatting/ingredient-name conventions in the file.
7. Commit with a descriptive message (e.g. `Add recipe: <name>`) and push to
   `main` — unless the user says otherwise.

## 6. NYT Cooking import

When the user pastes a `cooking.nytimes.com` URL (or a `nyti.ms` short link
that redirects there) instead of raw recipe text, use this chat session's
fetch capability to retrieve and parse the page, then follow the same
workflow as §5:

1. **Fetch the URL.** This only works via a chat/agent session with fetch
   capability — it is NOT a feature of the deployed static app itself (no
   backend, and NYT Cooking blocks client-side cross-origin fetches / has a
   login wall).
2. **Extract**:
   - Recipe name → `name`.
   - `Yield: N servings` line → `servings`. If the yield is ambiguous or not
     a plain serving count (e.g. "makes a big batch"), this is still the
     hard-required `servings` field — stop and ask the user to confirm/clarify
     per §3, don't guess.
   - Ingredients list → flatten any labeled sub-groups (e.g. "FOR THE PICKLED
     ONIONS" / "FOR THE CHILI") into one single `ingredients` array; the
     sub-group headers themselves aren't part of the schema.
   - Numbered "Preparation" steps → `instructions`.
   - Only a single "Total Time" is usually given (no separate prep/cook
     split). Split it into `prepMin`/`cookMin` using judgment based on the
     instructions (e.g. active chopping/assembly vs. simmer/bake time) and
     document the split as a comment above the recipe — as long as
     `prepMin + cookMin` still satisfies the dinner <60-min rule, the exact
     split is a reasonable judgment call.
3. **Parse free-text ingredient quantities** (e.g. "2 (15-ounce) cans beans,
   drained", "1 large onion, chopped", "large pinch of kosher salt") into
   `{name, qty, unit}` using judgment calls consistent with how prior
   imports handled this (e.g. "2 cans black beans" → `3 cup` in Black Bean
   Tacos; "15-ounce can" → `oz` qty using the generic oz→gram fallback works
   well for canned goods). Document each non-obvious conversion as an inline
   comment next to that ingredient line.
4. **Resolve every ingredient per §2** (reuse existing `data/ingredients.js`
   entries for the same/equivalent food first — e.g. "red onion" ~ `onion`,
   "diced tomatoes" ~ `tomato` — then USDA FDC lookup for anything missing,
   asking the user for their FDC API key in-session if not already available
   this conversation; never persist it to a committed file).
5. **Apply the same hard constraints from §3** before adding (lacto-vegetarian
   for lunch/dinner, dinner 4-6 servings/<60 min total, snack 100-250 kcal
   computed from ingredients) — stop and ask the user how to proceed if a
   fetched recipe doesn't meet them, same as any other pasted recipe.
6. **Always ignore NYT's own embedded nutrition estimate** ("Nutritional
   analysis per serving", powered by Edamam) if present on the page. Per the
   existing rule, nutrition is always computed from this app's own
   ingredient-derived engine (`nutrition.js` + `data/ingredients.js`), never
   taken from a third-party source's estimate.
7. Commit and push per §5's steps 6-7.
