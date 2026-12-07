/*
 * INGREDIENT NUTRITION DATABASE
 * -----------------------------
 * Values are per 100g and are reasonable USDA-style APPROXIMATIONS, not
 * lab-exact figures. They are intended to give a realistic, internally
 * consistent estimate of macro/micronutrient intake for meal planning -
 * not for medical or clinical use.
 *
 * Each entry:
 *   category: grocery-list grouping (Produce / Dairy / Protein-Legumes / Pantry / Other)
 *   per100g:  { calories, protein, carbs, fat, fiber, calcium, iron,
 *               vitaminD, vitaminC, vitaminA, potassium, vitaminB12 }
 *     - calories: kcal, protein/carbs/fat/fiber: g, calcium/potassium: mg,
 *       iron/vitaminC/vitaminA: mg or mcg as noted, vitaminD/vitaminB12: mcg
 *       (calcium mg, iron mg, vitaminD mcg, vitaminC mg, vitaminA mcg RAE,
 *        potassium mg, vitaminB12 mcg)
 *   units: gram weight for each unit this ingredient declares explicitly
 *          (usually whatever units the recipe catalog actually measures it
 *          in - cup, tbsp, tsp, oz, g, ml, each, slice, clove, stick).
 *
 * Every ingredient supports all 8 "common" units (cup, tbsp, tsp, g, oz, lb,
 * ml, kg) even though most entries only declare a few of them directly:
 *   - Mass units (g/oz/lb/kg) are always inter-convertible via fixed factors
 *     that don't depend on the ingredient (see GENERIC_UNIT_GRAMS below), so
 *     they never need to be declared per-ingredient.
 *   - Volume units (cup/tbsp/tsp/ml) depend on the ingredient's density, so
 *     each entry only needs to declare ONE of cup/tbsp/tsp (its "volume
 *     anchor") - the rest are derived automatically from standard
 *     cup/tbsp/tsp/ml ratios by resolveUnitGrams() in nutrition.js. A few
 *     ingredients with no natural volume measure (egg, bread, tortillas,
 *     garlic, etc.) have a judgment-call cup estimate added inline below so
 *     every ingredient still has a volume anchor.
 */

const INGREDIENT_DB = {
  oats: {
    category: 'Pantry',
    per100g: { calories: 389, protein: 16.9, carbs: 66.3, fat: 6.9, fiber: 10.6, calcium: 54, iron: 4.7, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 429, vitaminB12: 0 },
    units: { cup: 90, tbsp: 5.6, g: 1 }
  },
  almonds: {
    category: 'Protein-Legumes',
    per100g: { calories: 579, protein: 21.2, carbs: 21.6, fat: 49.9, fiber: 12.5, calcium: 269, iron: 3.7, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 733, vitaminB12: 0 },
    units: { cup: 92, g: 1, oz: 28.35 }
  },
  'olive oil': {
    category: 'Pantry',
    per100g: { calories: 884, protein: 0, carbs: 0, fat: 100, fiber: 0, calcium: 1, iron: 0.6, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 1, vitaminB12: 0 },
    units: { cup: 216, tbsp: 13.5, tsp: 4.5, g: 1 }
  },
  honey: {
    category: 'Pantry',
    per100g: { calories: 304, protein: 0.3, carbs: 82.4, fat: 0, fiber: 0.2, calcium: 6, iron: 0.4, vitaminD: 0, vitaminC: 0.5, vitaminA: 0, potassium: 52, vitaminB12: 0 },
    units: { cup: 339, tbsp: 21, tsp: 7, g: 1 }
  },
  'flax seeds': {
    category: 'Pantry',
    per100g: { calories: 534, protein: 18.3, carbs: 28.9, fat: 42.2, fiber: 27.3, calcium: 255, iron: 5.7, vitaminD: 0, vitaminC: 0.6, vitaminA: 0, potassium: 813, vitaminB12: 0 },
    units: { cup: 168, tbsp: 10.5, tsp: 3.5, g: 1 }
  },
  cinnamon: {
    category: 'Pantry',
    per100g: { calories: 247, protein: 4, carbs: 80.6, fat: 1.2, fiber: 53.1, calcium: 1002, iron: 8.3, vitaminD: 0, vitaminC: 3.8, vitaminA: 15, potassium: 431, vitaminB12: 0 },
    units: { tbsp: 6.6, tsp: 2.2, g: 1 }
  },
  quinoa: {
    category: 'Protein-Legumes',
    per100g: { calories: 120, protein: 4.4, carbs: 21.3, fat: 1.9, fiber: 2.8, calcium: 17, iron: 1.5, vitaminD: 0, vitaminC: 0, vitaminA: 1, potassium: 172, vitaminB12: 0 },
    units: { cup: 185, g: 1 }
  },
  broccoli: {
    category: 'Produce',
    per100g: { calories: 35, protein: 2.4, carbs: 7.2, fat: 0.4, fiber: 3.3, calcium: 40, iron: 0.7, vitaminD: 0, vitaminC: 65, vitaminA: 31, potassium: 293, vitaminB12: 0 },
    units: { cup: 156, g: 1 }
  },
  'cheddar cheese': {
    category: 'Dairy',
    per100g: { calories: 403, protein: 24.9, carbs: 1.3, fat: 33.1, fiber: 0, calcium: 721, iron: 0.7, vitaminD: 0.6, vitaminC: 0, vitaminA: 265, potassium: 98, vitaminB12: 0.8 },
    units: { cup: 113, g: 1, oz: 28.35, tbsp: 7 }
  },
  egg: {
    category: 'Protein-Legumes',
    per100g: { calories: 143, protein: 12.6, carbs: 0.7, fat: 9.5, fiber: 0, calcium: 56, iron: 1.8, vitaminD: 2, vitaminC: 0, vitaminA: 149, potassium: 138, vitaminB12: 1.1 },
    // cup: judgment call - USDA estimates ~243g for 1 cup of beaten/whole eggs
    // (~4-5 large eggs); unlocks tbsp/tsp/ml for this ingredient too.
    units: { each: 50, g: 1, cup: 243 }
  },
  breadcrumbs: {
    category: 'Pantry',
    per100g: { calories: 395, protein: 13.4, carbs: 72.3, fat: 5.3, fiber: 4.9, calcium: 130, iron: 4.4, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 152, vitaminB12: 0 },
    units: { cup: 108, tbsp: 6.8, g: 1 }
  },
  'whole milk': {
    category: 'Dairy',
    per100g: { calories: 61, protein: 3.2, carbs: 4.8, fat: 3.3, fiber: 0, calcium: 113, iron: 0.03, vitaminD: 1.3, vitaminC: 0, vitaminA: 46, potassium: 150, vitaminB12: 0.45 },
    units: { cup: 244, g: 1, ml: 1 }
  },
  blueberries: {
    category: 'Produce',
    per100g: { calories: 57, protein: 0.7, carbs: 14.5, fat: 0.3, fiber: 2.4, calcium: 6, iron: 0.3, vitaminD: 0, vitaminC: 9.7, vitaminA: 3, potassium: 77, vitaminB12: 0 },
    units: { cup: 148, g: 1 }
  },
  'green peas': {
    category: 'Produce',
    per100g: { calories: 84, protein: 5.4, carbs: 15.6, fat: 0.4, fiber: 5.5, calcium: 27, iron: 1.5, vitaminD: 0, vitaminC: 14.2, vitaminA: 38, potassium: 244, vitaminB12: 0 },
    units: { cup: 160, g: 1 }
  },
  carrots: {
    category: 'Produce',
    per100g: { calories: 35, protein: 0.8, carbs: 8.2, fat: 0.2, fiber: 3, calcium: 30, iron: 0.3, vitaminD: 0, vitaminC: 3.6, vitaminA: 852, potassium: 235, vitaminB12: 0 },
    units: { cup: 128, g: 1, each: 61 }
  },
  'green beans': {
    category: 'Produce',
    per100g: { calories: 35, protein: 1.8, carbs: 7.9, fat: 0.1, fiber: 3.2, calcium: 37, iron: 1.0, vitaminD: 0, vitaminC: 9.7, vitaminA: 35, potassium: 209, vitaminB12: 0 },
    units: { cup: 100, g: 1 }
  },
  lentils: {
    category: 'Protein-Legumes',
    per100g: { calories: 116, protein: 9.0, carbs: 20.1, fat: 0.4, fiber: 7.9, calcium: 19, iron: 3.3, vitaminD: 0, vitaminC: 1.5, vitaminA: 1, potassium: 369, vitaminB12: 0 },
    units: { cup: 198, g: 1 }
  },
  chickpeas: {
    category: 'Protein-Legumes',
    per100g: { calories: 164, protein: 8.9, carbs: 27.4, fat: 2.6, fiber: 7.6, calcium: 49, iron: 2.9, vitaminD: 0, vitaminC: 1.3, vitaminA: 1, potassium: 291, vitaminB12: 0 },
    units: { cup: 164, g: 1 }
  },
  tofu: {
    category: 'Protein-Legumes',
    per100g: { calories: 144, protein: 15.7, carbs: 2.8, fat: 8.7, fiber: 0.9, calcium: 201, iron: 2.7, vitaminD: 0, vitaminC: 0.1, vitaminA: 0, potassium: 121, vitaminB12: 0 },
    units: { cup: 124, g: 1, oz: 28.35 }
  },
  paneer: {
    category: 'Protein-Legumes',
    per100g: { calories: 265, protein: 18.3, carbs: 1.2, fat: 20.8, fiber: 0, calcium: 208, iron: 0.2, vitaminD: 0, vitaminC: 0, vitaminA: 170, potassium: 82, vitaminB12: 0.5 },
    units: { cup: 150, g: 1, oz: 28.35 }
  },
  'greek yogurt': {
    category: 'Dairy',
    per100g: { calories: 73, protein: 10, carbs: 3.9, fat: 2, fiber: 0, calcium: 111, iron: 0.05, vitaminD: 0, vitaminC: 0, vitaminA: 27, potassium: 141, vitaminB12: 0.53 },
    units: { cup: 245, g: 1, tbsp: 15 }
  },
  'black beans': {
    category: 'Protein-Legumes',
    per100g: { calories: 132, protein: 8.9, carbs: 23.7, fat: 0.5, fiber: 8.7, calcium: 27, iron: 2.1, vitaminD: 0, vitaminC: 0, vitaminA: 1, potassium: 355, vitaminB12: 0 },
    units: { cup: 172, g: 1 }
  },
  'cottage cheese': {
    category: 'Dairy',
    per100g: { calories: 90, protein: 12.4, carbs: 3.8, fat: 2.5, fiber: 0, calcium: 83, iron: 0.1, vitaminD: 0, vitaminC: 0, vitaminA: 37, potassium: 104, vitaminB12: 0.4 },
    units: { cup: 225, g: 1 }
  },
  'mixed vegetables': {
    category: 'Produce',
    per100g: { calories: 65, protein: 2.9, carbs: 13, fat: 0.3, fiber: 4, calcium: 27, iron: 0.8, vitaminD: 0, vitaminC: 8, vitaminA: 300, potassium: 180, vitaminB12: 0 },
    units: { cup: 182, g: 1 }
  },
  rice: {
    category: 'Pantry',
    per100g: { calories: 130, protein: 2.7, carbs: 28.2, fat: 0.3, fiber: 0.4, calcium: 10, iron: 1.2, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 35, vitaminB12: 0 },
    units: { cup: 158, g: 1 }
  },
  pasta: {
    category: 'Pantry',
    per100g: { calories: 131, protein: 5.1, carbs: 25, fat: 1.1, fiber: 1.8, calcium: 7, iron: 1.3, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 45, vitaminB12: 0 },
    units: { cup: 140, g: 1 }
  },
  bread: {
    category: 'Pantry',
    per100g: { calories: 247, protein: 13, carbs: 41, fat: 3.4, fiber: 7, calcium: 107, iron: 2.5, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 248, vitaminB12: 0 },
    // cup: judgment call - USDA estimate for cubed bread (~30g/cup, loosely packed).
    units: { slice: 28, g: 1, cup: 30 }
  },
  tortillas: {
    category: 'Pantry',
    per100g: { calories: 312, protein: 8.2, carbs: 50.6, fat: 7.2, fiber: 3, calcium: 133, iron: 3.3, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 150, vitaminB12: 0 },
    // cup: judgment call - tortillas aren't usually cup-measured; estimated
    // as ~30g/cup for torn/chopped pieces, loosely packed.
    units: { each: 45, g: 1, cup: 30 }
  },
  'mixed nuts': {
    category: 'Protein-Legumes',
    per100g: { calories: 607, protein: 20, carbs: 21, fat: 54, fiber: 7, calcium: 82, iron: 3.5, vitaminD: 0, vitaminC: 1, vitaminA: 1, potassium: 650, vitaminB12: 0 },
    units: { cup: 137, oz: 28.35, g: 1 }
  },
  'peanut butter': {
    category: 'Protein-Legumes',
    per100g: { calories: 588, protein: 25, carbs: 20, fat: 50, fiber: 6, calcium: 43, iron: 1.9, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 558, vitaminB12: 0 },
    units: { cup: 258, tbsp: 16, g: 1 }
  },
  hummus: {
    category: 'Protein-Legumes',
    per100g: { calories: 166, protein: 7.9, carbs: 14.3, fat: 9.6, fiber: 6, calcium: 38, iron: 1.6, vitaminD: 0, vitaminC: 1.3, vitaminA: 1, potassium: 173, vitaminB12: 0 },
    units: { cup: 246, tbsp: 15, g: 1 }
  },
  'feta cheese': {
    category: 'Dairy',
    per100g: { calories: 264, protein: 14.2, carbs: 4.1, fat: 21.3, fiber: 0, calcium: 493, iron: 0.65, vitaminD: 0, vitaminC: 0, vitaminA: 95, potassium: 62, vitaminB12: 1.69 },
    units: { cup: 150, g: 1, oz: 28.35 }
  },
  'mozzarella cheese': {
    category: 'Dairy',
    per100g: { calories: 280, protein: 22.2, carbs: 2.2, fat: 17.1, fiber: 0, calcium: 505, iron: 0.4, vitaminD: 0, vitaminC: 0, vitaminA: 179, potassium: 95, vitaminB12: 1.2 },
    units: { cup: 113, g: 1, oz: 28.35 }
  },
  'parmesan cheese': {
    category: 'Dairy',
    per100g: { calories: 431, protein: 38.5, carbs: 4.1, fat: 29, fiber: 0, calcium: 1184, iron: 1, vitaminD: 0, vitaminC: 0, vitaminA: 165, potassium: 92, vitaminB12: 1.6 },
    units: { cup: 100, tbsp: 5, g: 1 }
  },
  tomato: {
    category: 'Produce',
    per100g: { calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2, fiber: 1.2, calcium: 10, iron: 0.3, vitaminD: 0, vitaminC: 14, vitaminA: 42, potassium: 237, vitaminB12: 0 },
    units: { cup: 180, each: 123, g: 1 }
  },
  onion: {
    category: 'Produce',
    per100g: { calories: 40, protein: 1.1, carbs: 9.3, fat: 0.1, fiber: 1.7, calcium: 23, iron: 0.2, vitaminD: 0, vitaminC: 7.4, vitaminA: 0, potassium: 146, vitaminB12: 0 },
    units: { cup: 160, each: 110, g: 1 }
  },
  garlic: {
    category: 'Produce',
    per100g: { calories: 149, protein: 6.4, carbs: 33.1, fat: 0.5, fiber: 2.1, calcium: 181, iron: 1.7, vitaminD: 0, vitaminC: 31.2, vitaminA: 0, potassium: 401, vitaminB12: 0 },
    // cup: judgment call - USDA estimate for chopped garlic (~136g/cup).
    // each: 1 garlic clove, same weight as `clove` - alias so "each" works too.
    units: { clove: 3, each: 3, g: 1, cup: 136 }
  },
  ginger: {
    category: 'Produce',
    per100g: { calories: 80, protein: 1.8, carbs: 17.8, fat: 0.8, fiber: 2, calcium: 16, iron: 0.6, vitaminD: 0, vitaminC: 5, vitaminA: 0, potassium: 415, vitaminB12: 0 },
    units: { tbsp: 6, tsp: 2, g: 1 }
  },
  'heavy cream': {
    category: 'Dairy',
    per100g: { calories: 340, protein: 2.1, carbs: 2.8, fat: 36, fiber: 0, calcium: 65, iron: 0, vitaminD: 0.5, vitaminC: 0.5, vitaminA: 194, potassium: 79, vitaminB12: 0.3 },
    units: { tbsp: 15, cup: 240, g: 1 }
  },
  'sour cream': {
    category: 'Dairy',
    per100g: { calories: 198, protein: 2.4, carbs: 4.6, fat: 19.4, fiber: 0, calcium: 111, iron: 0.1, vitaminD: 0.1, vitaminC: 0.8, vitaminA: 162, potassium: 141, vitaminB12: 0.2 },
    units: { tbsp: 12, cup: 230, g: 1 }
  },
  'sweet potato': {
    category: 'Produce',
    per100g: { calories: 90, protein: 2, carbs: 20.7, fat: 0.2, fiber: 3.3, calcium: 38, iron: 0.7, vitaminD: 0, vitaminC: 19.6, vitaminA: 961, potassium: 475, vitaminB12: 0 },
    units: { cup: 133, each: 130, g: 1 }
  },
  spinach: {
    category: 'Produce',
    per100g: { calories: 23, protein: 2.9, carbs: 3.6, fat: 0.4, fiber: 2.2, calcium: 99, iron: 2.7, vitaminD: 0, vitaminC: 28.1, vitaminA: 469, potassium: 558, vitaminB12: 0 },
    units: { cup: 30, g: 1 }
  },
  cucumber: {
    category: 'Produce',
    per100g: { calories: 15, protein: 0.7, carbs: 3.6, fat: 0.1, fiber: 0.5, calcium: 16, iron: 0.3, vitaminD: 0, vitaminC: 2.8, vitaminA: 5, potassium: 147, vitaminB12: 0 },
    units: { cup: 120, g: 1 }
  },
  'bell pepper': {
    category: 'Produce',
    per100g: { calories: 31, protein: 1, carbs: 6, fat: 0.3, fiber: 2.1, calcium: 7, iron: 0.4, vitaminD: 0, vitaminC: 127.7, vitaminA: 157, potassium: 211, vitaminB12: 0 },
    units: { cup: 150, each: 120, g: 1 }
  },
  corn: {
    category: 'Produce',
    per100g: { calories: 96, protein: 3.4, carbs: 21, fat: 1.5, fiber: 2.4, calcium: 2, iron: 0.5, vitaminD: 0, vitaminC: 6.8, vitaminA: 9, potassium: 270, vitaminB12: 0 },
    units: { cup: 165, g: 1 }
  },
  'dried cranberries': {
    category: 'Pantry',
    per100g: { calories: 325, protein: 0.1, carbs: 82.4, fat: 1.1, fiber: 5.7, calcium: 10, iron: 0.5, vitaminD: 0, vitaminC: 0.3, vitaminA: 0, potassium: 40, vitaminB12: 0 },
    units: { cup: 120, tbsp: 8, g: 1 }
  },
  walnuts: {
    category: 'Protein-Legumes',
    per100g: { calories: 654, protein: 15.2, carbs: 13.7, fat: 65.2, fiber: 6.7, calcium: 98, iron: 2.9, vitaminD: 0, vitaminC: 1.3, vitaminA: 1, potassium: 441, vitaminB12: 0 },
    units: { cup: 100, tbsp: 7, g: 1 }
  },
  'whole wheat crackers': {
    category: 'Pantry',
    per100g: { calories: 420, protein: 9, carbs: 70, fat: 12, fiber: 8, calcium: 30, iron: 3, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 180, vitaminB12: 0 },
    // cup: judgment call - light, crushed-cracker estimate (~85g/cup).
    units: { oz: 28.35, g: 1, cup: 85 }
  },
  grapes: {
    category: 'Produce',
    per100g: { calories: 69, protein: 0.7, carbs: 18.1, fat: 0.2, fiber: 0.9, calcium: 10, iron: 0.4, vitaminD: 0, vitaminC: 3.2, vitaminA: 3, potassium: 191, vitaminB12: 0 },
    units: { cup: 151, g: 1 }
  },
  'string cheese': {
    category: 'Dairy',
    per100g: { calories: 280, protein: 22, carbs: 2.2, fat: 17.1, fiber: 0, calcium: 505, iron: 0.4, vitaminD: 0, vitaminC: 0, vitaminA: 179, potassium: 95, vitaminB12: 1.2 },
    // cup: judgment call - shredded-cheese estimate consistent with other
    // mozzarella-style cheeses in this DB (~113g/cup).
    units: { stick: 28, g: 1, cup: 113 }
  },
  'pita chips': {
    category: 'Pantry',
    per100g: { calories: 452, protein: 11, carbs: 66, fat: 15, fiber: 5, calcium: 20, iron: 3, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 150, vitaminB12: 0 },
    // cup: judgment call - light chip estimate (~30g/cup).
    units: { oz: 28.35, g: 1, cup: 30 }
  },
  banana: {
    category: 'Produce',
    per100g: { calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3, fiber: 2.6, calcium: 5, iron: 0.3, vitaminD: 0, vitaminC: 8.7, vitaminA: 3, potassium: 358, vitaminB12: 0 },
    units: { each: 118, cup: 150, g: 1 }
  },
  strawberries: {
    category: 'Produce',
    per100g: { calories: 32, protein: 0.7, carbs: 7.7, fat: 0.3, fiber: 2, calcium: 16, iron: 0.4, vitaminD: 0, vitaminC: 59, vitaminA: 1, potassium: 153, vitaminB12: 0 },
    units: { cup: 152, g: 1 }
  },
  orange: {
    category: 'Produce',
    per100g: { calories: 47, protein: 0.9, carbs: 11.8, fat: 0.1, fiber: 2.4, calcium: 40, iron: 0.1, vitaminD: 0, vitaminC: 53.2, vitaminA: 11, potassium: 181, vitaminB12: 0 },
    units: { each: 131, cup: 180, g: 1 }
  },
  mango: {
    category: 'Produce',
    per100g: { calories: 60, protein: 0.8, carbs: 15, fat: 0.4, fiber: 1.6, calcium: 11, iron: 0.2, vitaminD: 0, vitaminC: 36.4, vitaminA: 54, potassium: 168, vitaminB12: 0 },
    units: { each: 207, cup: 165, g: 1 }
  },
  pineapple: {
    category: 'Produce',
    per100g: { calories: 50, protein: 0.5, carbs: 13.1, fat: 0.1, fiber: 1.4, calcium: 13, iron: 0.3, vitaminD: 0, vitaminC: 47.8, vitaminA: 2, potassium: 109, vitaminB12: 0 },
    units: { cup: 165, g: 1 }
  },
  apple: {
    category: 'Produce',
    per100g: { calories: 52, protein: 0.3, carbs: 13.8, fat: 0.2, fiber: 2.4, calcium: 6, iron: 0.1, vitaminD: 0, vitaminC: 4.6, vitaminA: 3, potassium: 107, vitaminB12: 0 },
    units: { each: 182, cup: 125, g: 1 }
  },
  'mixed fruit': {
    category: 'Produce',
    per100g: { calories: 65, protein: 0.7, carbs: 16.5, fat: 0.3, fiber: 2.2, calcium: 10, iron: 0.3, vitaminD: 0, vitaminC: 15, vitaminA: 20, potassium: 180, vitaminB12: 0 },
    units: { cup: 150, g: 1 }
  },
  edamame: {
    category: 'Protein-Legumes',
    per100g: { calories: 121, protein: 11.9, carbs: 8.9, fat: 5.2, fiber: 5.2, calcium: 63, iron: 2.3, vitaminD: 0, vitaminC: 9.7, vitaminA: 3, potassium: 436, vitaminB12: 0 },
    units: { cup: 155, g: 1 }
  },
  basil: {
    category: 'Produce',
    per100g: { calories: 23, protein: 3.2, carbs: 2.6, fat: 0.6, fiber: 1.6, calcium: 177, iron: 3.2, vitaminD: 0, vitaminC: 18, vitaminA: 264, potassium: 295, vitaminB12: 0 },
    units: { tbsp: 2.5, cup: 24, g: 1 }
  },
  'crushed tomatoes': {
    category: 'Pantry',
    per100g: { calories: 32, protein: 1.6, carbs: 7.1, fat: 0.3, fiber: 1.9, calcium: 30, iron: 1.2, vitaminD: 0, vitaminC: 10, vitaminA: 42, potassium: 297, vitaminB12: 0 },
    units: { cup: 245, g: 1 }
  },
  'vegetable oil': {
    category: 'Pantry',
    per100g: { calories: 884, protein: 0, carbs: 0, fat: 100, fiber: 0, calcium: 0, iron: 0, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 0, vitaminB12: 0 },
    units: { tbsp: 14, tsp: 4.7, g: 1 }
  },
  butter: {
    category: 'Dairy',
    per100g: { calories: 717, protein: 0.9, carbs: 0.1, fat: 81.1, fiber: 0, calcium: 24, iron: 0, vitaminD: 1.5, vitaminC: 0, vitaminA: 684, potassium: 24, vitaminB12: 0.17 },
    units: { tbsp: 14, g: 1 }
  },
  salsa: {
    category: 'Pantry',
    per100g: { calories: 36, protein: 1.5, carbs: 8, fat: 0.2, fiber: 1.9, calcium: 13, iron: 0.5, vitaminD: 0, vitaminC: 8, vitaminA: 26, potassium: 230, vitaminB12: 0 },
    units: { cup: 230, tbsp: 16, g: 1 }
  },
  'lime juice': {
    category: 'Produce',
    per100g: { calories: 25, protein: 0.4, carbs: 8.4, fat: 0.1, fiber: 0.4, calcium: 8, iron: 0.1, vitaminD: 0, vitaminC: 29.1, vitaminA: 0, potassium: 102, vitaminB12: 0 },
    units: { tbsp: 15, tsp: 5, g: 1 }
  },
  'soy sauce': {
    category: 'Pantry',
    per100g: { calories: 60, protein: 10.5, carbs: 5.6, fat: 0.1, fiber: 0.8, calcium: 20, iron: 2, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 298, vitaminB12: 0 },
    units: { tbsp: 18, tsp: 6, g: 1 }
  },
  'sesame oil': {
    category: 'Pantry',
    per100g: { calories: 884, protein: 0, carbs: 0, fat: 100, fiber: 0, calcium: 0, iron: 0, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 0, vitaminB12: 0 },
    units: { tbsp: 13.6, tsp: 4.5, g: 1 }
  },
  'chili powder': {
    category: 'Pantry',
    per100g: { calories: 282, protein: 13.5, carbs: 49.7, fat: 14.3, fiber: 34.8, calcium: 278, iron: 17.3, vitaminD: 0, vitaminC: 0, vitaminA: 1156, potassium: 1950, vitaminB12: 0 },
    units: { tbsp: 7.5, tsp: 2.5, g: 1 }
  },
  cumin: {
    category: 'Pantry',
    per100g: { calories: 375, protein: 17.8, carbs: 44.2, fat: 22.3, fiber: 10.5, calcium: 931, iron: 66.4, vitaminD: 0, vitaminC: 7.7, vitaminA: 64, potassium: 1788, vitaminB12: 0 },
    units: { tbsp: 6, tsp: 2, g: 1 }
  },
  turmeric: {
    category: 'Pantry',
    per100g: { calories: 312, protein: 9.7, carbs: 67.1, fat: 3.3, fiber: 22.7, calcium: 183, iron: 41.4, vitaminD: 0, vitaminC: 0.7, vitaminA: 0, potassium: 2080, vitaminB12: 0 },
    units: { tbsp: 6.8, tsp: 2.3, g: 1 }
  },
  'garam masala': {
    category: 'Pantry',
    per100g: { calories: 350, protein: 10, carbs: 60, fat: 15, fiber: 20, calcium: 300, iron: 20, vitaminD: 0, vitaminC: 5, vitaminA: 50, potassium: 1200, vitaminB12: 0 },
    units: { tbsp: 6, tsp: 2, g: 1 }
  },
  paprika: {
    category: 'Pantry',
    per100g: { calories: 282, protein: 14.1, carbs: 54, fat: 13, fiber: 34.9, calcium: 177, iron: 21.1, vitaminD: 0, vitaminC: 0, vitaminA: 1550, potassium: 2280, vitaminB12: 0 },
    units: { tbsp: 6.8, tsp: 2.3, g: 1 }
  },
  'onion powder': {
    category: 'Pantry',
    per100g: { calories: 341, protein: 10.4, carbs: 79.1, fat: 1.0, fiber: 15, calcium: 170, iron: 4, vitaminD: 0, vitaminC: 5, vitaminA: 0, potassium: 1000, vitaminB12: 0 },
    units: { tbsp: 7, tsp: 2.3, g: 1 }
  },
  // High protein-per-calorie additions used to raise adult daily protein toward the 140g target
  // without inflating calories, per USDA-style approximations for commercial seitan / whey isolate.
  seitan: {
    category: 'Protein-Legumes',
    per100g: { calories: 370, protein: 75, carbs: 14, fat: 1.9, fiber: 0.6, calcium: 28, iron: 4.7, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 120, vitaminB12: 0 },
    units: { cup: 170, oz: 28.35, g: 1 }
  },
  'protein powder': {
    category: 'Protein-Legumes',
    per100g: { calories: 370, protein: 80, carbs: 7, fat: 3.5, fiber: 0, calcium: 120, iron: 0.5, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 200, vitaminB12: 1.5 },
    units: { scoop: 30, tbsp: 7.5, g: 1 }
  },
  // Added for "Black Bean Tacos". Open Food Facts lookup was attempted
  // (search.pl for "avocado") but the public API returned an anonymous-
  // access/rate-limit error from this environment, so these use standard
  // USDA-style approximate values as the documented manual fallback.
  avocado: {
    category: 'Produce',
    per100g: { calories: 160, protein: 2, carbs: 8.5, fat: 14.7, fiber: 6.7, calcium: 12, iron: 0.55, vitaminD: 0, vitaminC: 10, vitaminA: 7, potassium: 485, vitaminB12: 0 },
    units: { each: 150, cup: 150, g: 1 }
  },
  cilantro: {
    category: 'Produce',
    per100g: { calories: 23, protein: 2.1, carbs: 3.7, fat: 0.5, fiber: 2.8, calcium: 67, iron: 1.77, vitaminD: 0, vitaminC: 27, vitaminA: 337, potassium: 521, vitaminB12: 0 },
    units: { cup: 16, tbsp: 1, g: 1 }
  },
  // Added for the toddler-lunch-main catalog (Yogurt & Granola Parfait uses
  // store-bought/pre-made granola as a standalone ingredient; this is a
  // generic standard granola estimate, separate from the homemade Granola
  // recipe's own derived-from-ingredients nutrition).
  granola: {
    category: 'Pantry',
    per100g: { calories: 471, protein: 10, carbs: 64, fat: 20, fiber: 7, calcium: 59, iron: 2.5, vitaminD: 0, vitaminC: 0.5, vitaminA: 2, potassium: 300, vitaminB12: 0 },
    units: { cup: 120, tbsp: 7.5, g: 1 }
  },
  'whole wheat flour': {
    category: 'Pantry',
    per100g: { calories: 340, protein: 13.2, carbs: 72.6, fat: 2.5, fiber: 10.7, calcium: 34, iron: 3.9, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 405, vitaminB12: 0 },
    units: { cup: 120, tbsp: 7.5, g: 1 }
  },
  zucchini: {
    category: 'Produce',
    per100g: { calories: 17, protein: 1.2, carbs: 3.1, fat: 0.3, fiber: 1, calcium: 16, iron: 0.4, vitaminD: 0, vitaminC: 17.9, vitaminA: 10, potassium: 261, vitaminB12: 0 },
    units: { cup: 124, each: 196, g: 1 }
  },
  'baking powder': {
    category: 'Pantry',
    per100g: { calories: 53, protein: 0, carbs: 27.7, fat: 0, fiber: 0.2, calcium: 5876, iron: 11.9, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 20, vitaminB12: 0 },
    units: { tsp: 4.6, tbsp: 13.8, g: 1 }
  },
  'pita bread': {
    category: 'Pantry',
    per100g: { calories: 275, protein: 9.1, carbs: 55.7, fat: 1.2, fiber: 2.2, calcium: 52, iron: 2.4, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 146, vitaminB12: 0 },
    // cup: judgment call - cubed/torn pita estimate, same as sliced bread (~30g/cup).
    units: { each: 60, g: 1, cup: 30 }
  },
  // Added for "Vegetarian Skillet Chili" (NYT Cooking import). No USDA FDC
  // API key was available in this chat session, so these use standard
  // USDA-style approximate values as the documented manual fallback.
  'dried oregano': {
    category: 'Pantry',
    per100g: { calories: 265, protein: 9, carbs: 68.9, fat: 4.3, fiber: 42.5, calcium: 1597, iron: 36.8, vitaminD: 0, vitaminC: 2.3, vitaminA: 0, potassium: 1260, vitaminB12: 0 },
    units: { tbsp: 3, tsp: 1, g: 1 }
  },
  sugar: {
    category: 'Pantry',
    per100g: { calories: 387, protein: 0, carbs: 100, fat: 0, fiber: 0, calcium: 1, iron: 0.1, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 2, vitaminB12: 0 },
    units: { cup: 200, tbsp: 12.5, tsp: 4.2, g: 1 }
  },
  salt: {
    category: 'Pantry',
    per100g: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, calcium: 0, iron: 0, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 0, vitaminB12: 0 },
    units: { tsp: 6, tbsp: 18, g: 1 }
  },
  // Added for "Chickpea Noodle Soup" (NYT Cooking import). No USDA FDC API
  // key was available in this chat session, so these use standard
  // USDA-style approximate values as the documented manual fallback.
  celery: {
    category: 'Produce',
    per100g: { calories: 16, protein: 0.7, carbs: 3, fat: 0.2, fiber: 1.6, calcium: 40, iron: 0.2, vitaminD: 0, vitaminC: 3.1, vitaminA: 22, potassium: 260, vitaminB12: 0 },
    units: { cup: 101, each: 40, g: 1 }
  },
  'vegetable broth': {
    category: 'Pantry',
    per100g: { calories: 3, protein: 0.2, carbs: 0.5, fat: 0.1, fiber: 0, calcium: 4, iron: 0.1, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 20, vitaminB12: 0 },
    units: { cup: 240, g: 1, ml: 1 }
  },
  'nutritional yeast': {
    category: 'Pantry',
    per100g: { calories: 325, protein: 45, carbs: 36, fat: 6, fiber: 20, calcium: 20, iron: 4.5, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 1850, vitaminB12: 44 },
    units: { cup: 80, tbsp: 5, tsp: 1.7, g: 1 }
  },
  dill: {
    category: 'Produce',
    per100g: { calories: 43, protein: 3.5, carbs: 7, fat: 1.1, fiber: 2.1, calcium: 208, iron: 6.6, vitaminD: 0, vitaminC: 85, vitaminA: 386, potassium: 738, vitaminB12: 0 },
    units: { cup: 9, tbsp: 1, g: 1 }
  },
  // Added for "Mushroom Ragu Pasta" (NYT Cooking import). No USDA FDC API
  // key was available in this chat session, so these use standard
  // USDA-style approximate values as the documented manual fallback.
  shallots: {
    category: 'Produce',
    per100g: { calories: 72, protein: 2.5, carbs: 16.8, fat: 0.1, fiber: 3.2, calcium: 37, iron: 1.2, vitaminD: 0, vitaminC: 8, vitaminA: 1, potassium: 334, vitaminB12: 0 },
    units: { each: 25, cup: 90, g: 1 }
  },
  mushrooms: {
    category: 'Produce',
    per100g: { calories: 22, protein: 3.1, carbs: 3.3, fat: 0.3, fiber: 1, calcium: 3, iron: 0.5, vitaminD: 0.2, vitaminC: 2.1, vitaminA: 0, potassium: 318, vitaminB12: 0.04 },
    units: { cup: 70, g: 1 }
  },
  'port wine': {
    category: 'Pantry',
    per100g: { calories: 156, protein: 0.1, carbs: 12, fat: 0, fiber: 0, calcium: 8, iron: 0.4, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 95, vitaminB12: 0 },
    units: { cup: 236, tbsp: 14.75, g: 1 }
  },
  thyme: {
    category: 'Produce',
    per100g: { calories: 101, protein: 5.6, carbs: 24.5, fat: 1.7, fiber: 14, calcium: 405, iron: 17.45, vitaminD: 0, vitaminC: 160, vitaminA: 311, potassium: 609, vitaminB12: 0 },
    units: { tsp: 1, tbsp: 3, g: 1 }
  },
  // Added for "Masoor Dal (Spiced Red Lentils)" (NYT Cooking import). No
  // USDA FDC API key was available in this chat session, so these use
  // standard USDA-style approximate values as the documented manual
  // fallback.
  'ground coriander': {
    category: 'Pantry',
    per100g: { calories: 298, protein: 12.4, carbs: 55, fat: 17.8, fiber: 41.9, calcium: 709, iron: 16.3, vitaminD: 0, vitaminC: 21, vitaminA: 21, potassium: 1267, vitaminB12: 0 },
    units: { tsp: 1.8, tbsp: 5.3, g: 1 }
  },
  'ground ginger': {
    category: 'Pantry',
    per100g: { calories: 335, protein: 9, carbs: 71.6, fat: 4.2, fiber: 14.1, calcium: 114, iron: 19.8, vitaminD: 0, vitaminC: 0.8, vitaminA: 0, potassium: 1342, vitaminB12: 0 },
    units: { tsp: 1.8, tbsp: 5.4, g: 1 }
  },
  'chili pepper': {
    category: 'Produce',
    per100g: { calories: 40, protein: 1.9, carbs: 8.8, fat: 0.4, fiber: 1.5, calcium: 14, iron: 1, vitaminD: 0, vitaminC: 144, vitaminA: 48, potassium: 322, vitaminB12: 0 },
    // cup: judgment call - USDA estimate for chopped hot chili peppers (~90g/cup).
    units: { each: 5, g: 1, cup: 90 }
  },
  // Added for "Bright Rice" (NYT Cooking import, dinner side dish). No
  // USDA FDC API key was available in this chat session, so these use
  // standard USDA-style approximate values as the documented manual
  // fallback. 'basmati rice' is tracked as dry/uncooked (unlike the
  // existing 'rice' entry, which represents cooked rice), since this
  // recipe's rice is cooked directly in the pan with measured broth.
  'basmati rice': {
    category: 'Pantry',
    per100g: { calories: 356, protein: 7.5, carbs: 78, fat: 0.7, fiber: 1.3, calcium: 11, iron: 0.6, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 95, vitaminB12: 0 },
    units: { cup: 185, g: 1 }
  },
  'mustard seeds': {
    category: 'Pantry',
    per100g: { calories: 508, protein: 26.1, carbs: 28.1, fat: 36.2, fiber: 12.2, calcium: 266, iron: 9.2, vitaminD: 0, vitaminC: 3, vitaminA: 1, potassium: 738, vitaminB12: 0 },
    units: { tsp: 3.3, tbsp: 10, g: 1 }
  },
  'ground cloves': {
    category: 'Pantry',
    per100g: { calories: 274, protein: 6, carbs: 65.5, fat: 13, fiber: 33.9, calcium: 632, iron: 11.8, vitaminD: 0, vitaminC: 0.2, vitaminA: 10, potassium: 1020, vitaminB12: 0 },
    units: { tsp: 2.1, tbsp: 6.3, g: 1 }
  }
};

// Mass-unit conversions that apply to ANY ingredient regardless of density
// (1g, 1kg, 1oz, 1lb always weigh the same, unlike volume units). `ml` is
// included as a last-resort fallback (water-density assumption) but in
// practice every ingredient above declares a cup/tbsp/tsp volume anchor, so
// resolveUnitGrams() in nutrition.js derives a proper density-aware `ml`
// value before ever falling back to this generic one.
const GENERIC_UNIT_GRAMS = { g: 1, kg: 1000, oz: 28.35, lb: 453.6, ml: 1 };

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { INGREDIENT_DB, GENERIC_UNIT_GRAMS };
}
