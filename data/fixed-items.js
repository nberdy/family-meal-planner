/*
 * FIXED DAILY ITEMS
 * -----------------
 * Breakfast is identical every day and is NOT part of a planner dropdown
 * (its recipe, Granola, still lives in data/recipes.js as a full catalog
 * entry so it's browsable/editable). Toddler lunch's fruit and vegetable
 * portions are fixed every day (vegetable selectable from a short list);
 * the toddler lunch "main" IS selectable (see TODDLER_MAIN_RECIPES in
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

// Toddler lunch: fixed fruit/vegetable every day, NOT counted in adult
// macros. Vegetable is selectable from a short list; defaults to green peas.
const TODDLER_VEGETABLE_OPTIONS = ['green peas', 'carrots', 'green beans'];
const TODDLER_LUNCH_FIXED = {
  name: 'Toddler Main, Fruit & Vegetable',
  defaultVegetable: 'green peas',
  items: [
    { name: 'mixed fruit', qty: 1, unit: 'cup' }
    // main (1 serving, selectable) and vegetable (1/2 cup) are added dynamically
  ],
  vegetableQty: 0.5,
  vegetableUnit: 'cup'
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    BREAKFAST_FIXED,
    TODDLER_LUNCH_FIXED,
    TODDLER_VEGETABLE_OPTIONS
  };
}
