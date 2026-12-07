/*
 * FIXED DAILY ITEMS
 * -----------------
 * Breakfast is identical every day and is NOT part of a planner dropdown
 * (its recipe, Granola, still lives in data/recipes.js as a full catalog
 * entry so it's browsable/editable). Toddler lunch's fruit/vegetable
 * portions default to 1/4 cup every day (quantities fixed per serving, but
 * the lists of selectable fruit/vegetable options are user-editable via
 * Settings), but both are selectable from
 * a short list; the toddler lunch "main" IS also selectable (see TODDLER_MAIN_RECIPES in
 * data/recipes.js, defaults to Broccoli Bites). Breakfast is counted in
 * adult macros; toddler lunch is NOT counted in adult macros (per spec).
 */

// Breakfast: fixed every day, counted in adult macros.
const BREAKFAST_FIXED = {
  name: 'Granola, Milk & Blueberries',
  items: [
    { name: 'granola (1 serving)', fromBatch: GRANOLA_RECIPE, batchServings: 1 },
    { name: 'whole milk', qty: 1, unit: 'cup' },
    { name: 'blueberries', qty: 0.25, unit: 'cup' }
  ]
};

// Toddler lunch: fruit/vegetable portions default to 1/4 cup every day
// (editable via Settings), NOT counted in adult macros, but both are
// selectable from a short list (fruit defaults to blueberries, vegetable
// defaults to green peas). Fruit/vegetable OPTION LISTS are also editable
// by the user (Settings modal) - any custom lists are persisted to
// localStorage by app.js and merged in at startup; these arrays hold the
// built-in defaults.
const TODDLER_VEGETABLE_OPTIONS = ['green peas', 'carrots', 'green beans'];
const TODDLER_FRUIT_OPTIONS = ['blueberries', 'strawberries', 'banana', 'apple', 'grapes', 'orange', 'mango', 'pineapple'];
const TODDLER_LUNCH_FIXED = {
  name: 'Toddler Main, Fruit & Vegetable',
  defaultFruit: 'blueberries',
  defaultVegetable: 'green peas',
  items: [
    // main (1 serving, selectable), fruit (1/4 cup, selectable), and
    // vegetable (1/4 cup, selectable) are all added dynamically
  ],
  fruitQty: 0.25,
  fruitUnit: 'cup',
  vegetableQty: 0.25,
  vegetableUnit: 'cup'
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    BREAKFAST_FIXED,
    TODDLER_LUNCH_FIXED,
    TODDLER_VEGETABLE_OPTIONS,
    TODDLER_FRUIT_OPTIONS
  };
}
