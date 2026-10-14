/*
 * FIXED DAILY ITEMS
 * -----------------
 * Breakfast and toddler lunch are identical every day of the week and are
 * NOT part of the recipe dropdown catalogs. Breakfast is counted in adult
 * macros; toddler lunch is NOT counted in adult macros (per spec).
 */

// Granola is batch-made: this is the full batch recipe (21 servings).
// 1 breakfast serving = 1/21 of this batch.
const GRANOLA_BATCH = {
  id: 'granola-batch',
  name: 'Granola (batch)',
  servings: 21,
  ingredients: [
    { name: 'oats', qty: 8, unit: 'cup' },
    { name: 'almonds', qty: 4, unit: 'cup' },
    { name: 'olive oil', qty: 1, unit: 'cup' },
    { name: 'honey', qty: 1, unit: 'cup' },
    { name: 'flax seeds', qty: 0.25, unit: 'cup' },
    { name: 'cinnamon', qty: 2, unit: 'tbsp' }
  ],
  instructions: [
    'Preheat oven to 300F (150C) and line a large baking sheet with parchment.',
    'In a large bowl, combine oats, almonds, flax seeds, and cinnamon.',
    'Warm olive oil and honey together, then pour over the dry mix and stir until evenly coated.',
    'Spread in an even layer and bake 35-40 minutes, stirring every 10 minutes, until golden.',
    'Cool completely (it crisps as it cools) and store in an airtight container; makes 21 servings.'
  ]
};

// Broccoli bites are batch-made: 24 pieces per batch, toddler serving = 3 pieces (1/8 of batch).
const BROCCOLI_BITES_BATCH = {
  id: 'broccoli-bites-batch',
  name: 'Broccoli Bites (batch)',
  servings: 24, // pieces
  servingSize: 3, // pieces per toddler serving
  ingredients: [
    { name: 'quinoa', qty: 1, unit: 'cup' },
    { name: 'broccoli', qty: 1, unit: 'cup' },
    { name: 'cheddar cheese', qty: 0.5, unit: 'cup' },
    { name: 'egg', qty: 1, unit: 'each' },
    { name: 'breadcrumbs', qty: 0.25, unit: 'cup' },
    { name: 'onion powder', qty: 0.25, unit: 'tsp' },
    { name: 'paprika', qty: 0.25, unit: 'tsp' }
  ],
  instructions: [
    'Preheat oven to 375F (190C) and grease a mini-muffin tin (makes 24 pieces).',
    'Mix cooked quinoa, finely chopped steamed broccoli, shredded cheddar, egg, breadcrumbs, onion powder, and paprika in a bowl.',
    'Scoop into muffin tin cavities, pressing down firmly.',
    'Bake 18-20 minutes until set and lightly golden. Cool slightly before removing.'
  ]
};

// Breakfast: fixed every day, counted in adult macros.
const BREAKFAST_FIXED = {
  name: 'Granola, Milk & Blueberries',
  items: [
    { name: 'granola (1 serving)', fromBatch: GRANOLA_BATCH, batchServings: 1 },
    { name: 'whole milk', qty: 1, unit: 'cup' },
    { name: 'blueberries', qty: 0.25, unit: 'cup' }
  ]
};

// Toddler lunch: fixed every day, NOT counted in adult macros.
// Vegetable is selectable from a short list; defaults to green peas.
const TODDLER_VEGETABLE_OPTIONS = ['green peas', 'carrots', 'green beans'];
const TODDLER_LUNCH_FIXED = {
  name: 'Broccoli Bites, Fruit & Vegetable',
  defaultVegetable: 'green peas',
  items: [
    { name: 'broccoli bites (3 pieces)', fromBatch: BROCCOLI_BITES_BATCH, batchServings: 3 },
    { name: 'mixed fruit', qty: 1, unit: 'cup' }
    // vegetable (1/2 cup) is added dynamically based on the selected vegetable
  ],
  vegetableQty: 0.5,
  vegetableUnit: 'cup'
};

// Saturday dinner is always locked to takeout pizza - excluded from nutrition totals.
const TAKEOUT_PIZZA = { id: 'takeout-pizza', name: 'Takeout Pizza', locked: true, excludedFromNutrition: true };

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    GRANOLA_BATCH,
    BROCCOLI_BITES_BATCH,
    BREAKFAST_FIXED,
    TODDLER_LUNCH_FIXED,
    TODDLER_VEGETABLE_OPTIONS,
    TAKEOUT_PIZZA
  };
}
