/*
 * APP.JS - UI, state management, rendering, localStorage persistence.
 */

(function () {
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const STORAGE_KEY = 'familyMealPlanner.v1';
  const CUSTOM_INGREDIENTS_KEY = 'familyMealPlanner.customIngredients.v1';
  const CUSTOM_RECIPES_KEY = 'familyMealPlanner.customRecipes.v1';
  const RECIPE_OVERRIDES_KEY = 'familyMealPlanner.recipeOverrides.v1';
  const DELETED_RECIPES_KEY = 'familyMealPlanner.deletedRecipes.v1';
  const DELETED_INGREDIENTS_KEY = 'familyMealPlanner.deletedIngredients.v1';
  const TODDLER_FRUIT_OPTIONS_KEY = 'familyMealPlanner.toddlerFruitOptions.v1';
  const TODDLER_VEG_OPTIONS_KEY = 'familyMealPlanner.toddlerVegOptions.v1';
  const INGREDIENT_RENAMES_KEY = 'familyMealPlanner.ingredientRenames.v1';

  const MEAL_TYPE_LABELS = { dinner: 'Dinner', lunch: 'Adult Lunch', snack: 'Snack', toddler: "Children's Lunch Main", 'dinner-side': 'Dinner Side', breakfast: 'Breakfast' };
  // Dinner and adult-lunch recipes share one combined pool: every recipe in
  // this catalog is lacto-vegetarian, 4-6 servings, and <60 min total
  // prep+cook, so the same recipe can be used as a dinner one night and as
  // the "leftovers" adult lunch the next day. Catalog arrays are mutated in
  // place (push/splice) so this mapping stays valid even after custom
  // recipes are added/removed.
  const MAIN_DISH_RECIPES = [...DINNER_RECIPES, ...ADULT_LUNCH_RECIPES];
  const MEAL_CATALOGS = {
    dinner: MAIN_DISH_RECIPES, lunch: MAIN_DISH_RECIPES, snack: SNACK_RECIPES,
    toddler: TODDLER_MAIN_RECIPES, 'dinner-side': DINNER_SIDE_RECIPES, breakfast: BREAKFAST_RECIPES
  };

  // Pristine snapshot of the built-in catalog, captured before any saved
  // overrides are applied, so edited built-in recipes can be reverted.
  const ORIGINAL_RECIPES_BY_ID = {};
  [...MAIN_DISH_RECIPES, ...SNACK_RECIPES, ...TODDLER_MAIN_RECIPES, ...DINNER_SIDE_RECIPES, ...BREAKFAST_RECIPES].forEach(r => {
    ORIGINAL_RECIPES_BY_ID[r.id] = JSON.parse(JSON.stringify(r));
  });

  // ---------- Custom ingredient / recipe persistence ----------

  function loadCustomIngredients() {
    try { return JSON.parse(localStorage.getItem(CUSTOM_INGREDIENTS_KEY)) || {}; }
    catch (e) { console.warn('Failed to load custom ingredients.', e); return {}; }
  }
  function saveCustomIngredients(obj) {
    localStorage.setItem(CUSTOM_INGREDIENTS_KEY, JSON.stringify(obj));
  }
  function loadCustomRecipes() {
    try { return JSON.parse(localStorage.getItem(CUSTOM_RECIPES_KEY)) || []; }
    catch (e) { console.warn('Failed to load custom recipes.', e); return []; }
  }
  function saveCustomRecipes(arr) {
    localStorage.setItem(CUSTOM_RECIPES_KEY, JSON.stringify(arr));
  }
  // Edits to BUILT-IN recipes (not user-created ones) are stored separately,
  // keyed by recipe id, so the original catalog data in data/recipes.js never
  // needs to be touched and edits still survive a reload.
  function loadRecipeOverrides() {
    try { return JSON.parse(localStorage.getItem(RECIPE_OVERRIDES_KEY)) || {}; }
    catch (e) { console.warn('Failed to load recipe overrides.', e); return {}; }
  }
  function saveRecipeOverrides(obj) {
    localStorage.setItem(RECIPE_OVERRIDES_KEY, JSON.stringify(obj));
  }
  // Recipes (built-in OR custom) the user has deleted. Persisted so a
  // deleted built-in recipe stays removed from the catalog across reloads,
  // since data/recipes.js itself is never modified.
  function loadDeletedRecipeIds() {
    try { return JSON.parse(localStorage.getItem(DELETED_RECIPES_KEY)) || []; }
    catch (e) { console.warn('Failed to load deleted recipe ids.', e); return []; }
  }
  function saveDeletedRecipeIds(arr) {
    localStorage.setItem(DELETED_RECIPES_KEY, JSON.stringify(arr));
  }
  // Ingredients (built-in OR custom) the user has deleted via the
  // Ingredients tab. Persisted so a deleted built-in ingredient stays
  // removed from INGREDIENT_DB across reloads, since data/ingredients.js
  // itself is never modified.
  function loadDeletedIngredientNames() {
    try { return JSON.parse(localStorage.getItem(DELETED_INGREDIENTS_KEY)) || []; }
    catch (e) { console.warn('Failed to load deleted ingredient names.', e); return []; }
  }
  function saveDeletedIngredientNames(arr) {
    localStorage.setItem(DELETED_INGREDIENTS_KEY, JSON.stringify(arr));
  }
  // Toddler lunch fruit/vegetable OPTION LISTS the user has customized
  // (added/removed entries via Settings). If no customization has been
  // saved yet, null is returned and the built-in defaults in
  // data/fixed-items.js are used as-is.
  function loadCustomToddlerFruitOptions() {
    try {
      const raw = JSON.parse(localStorage.getItem(TODDLER_FRUIT_OPTIONS_KEY));
      return Array.isArray(raw) && raw.length ? raw : null;
    } catch (e) { console.warn('Failed to load custom toddler fruit options.', e); return null; }
  }
  function saveCustomToddlerFruitOptions(arr) {
    localStorage.setItem(TODDLER_FRUIT_OPTIONS_KEY, JSON.stringify(arr));
  }
  function loadCustomToddlerVegOptions() {
    try {
      const raw = JSON.parse(localStorage.getItem(TODDLER_VEG_OPTIONS_KEY));
      return Array.isArray(raw) && raw.length ? raw : null;
    } catch (e) { console.warn('Failed to load custom toddler vegetable options.', e); return null; }
  }
  function saveCustomToddlerVegOptions(arr) {
    localStorage.setItem(TODDLER_VEG_OPTIONS_KEY, JSON.stringify(arr));
  }
  // Ingredient renames {oldName: newName}. Persisted so a renamed
  // ingredient's new key is reapplied to every reference on every
  // subsequent load, since data/recipes.js and data/fixed-items.js are
  // never rewritten and keep producing the old name fresh each time.
  function loadIngredientRenames() {
    try { return JSON.parse(localStorage.getItem(INGREDIENT_RENAMES_KEY)) || {}; }
    catch (e) { console.warn('Failed to load ingredient renames.', e); return {}; }
  }
  function saveIngredientRenames(obj) {
    localStorage.setItem(INGREDIENT_RENAMES_KEY, JSON.stringify(obj));
  }

  // Rewrites every ingredient-name reference matching a key in `renames` to
  // its mapped value, across built-in/custom/overridden recipe catalogs,
  // the pristine revert snapshot, and the fixed breakfast/toddler-lunch
  // items and option lists.
  function applyIngredientRenamesToReferences(renames) {
    if (!renames || !Object.keys(renames).length) return;
    const translate = name => (Object.prototype.hasOwnProperty.call(renames, name) ? renames[name] : name);

    [...MAIN_DISH_RECIPES, ...SNACK_RECIPES, ...TODDLER_MAIN_RECIPES, ...DINNER_SIDE_RECIPES, ...BREAKFAST_RECIPES]
      .forEach(r => { r.ingredients.forEach(ing => { ing.name = translate(ing.name); }); });
    Object.values(ORIGINAL_RECIPES_BY_ID).forEach(r => {
      r.ingredients.forEach(ing => { ing.name = translate(ing.name); });
    });
    BREAKFAST_FIXED.items.forEach(it => { it.name = translate(it.name); });
    for (let i = 0; i < TODDLER_FRUIT_OPTIONS.length; i++) TODDLER_FRUIT_OPTIONS[i] = translate(TODDLER_FRUIT_OPTIONS[i]);
    for (let i = 0; i < TODDLER_VEGETABLE_OPTIONS.length; i++) TODDLER_VEGETABLE_OPTIONS[i] = translate(TODDLER_VEGETABLE_OPTIONS[i]);
    TODDLER_LUNCH_FIXED.defaultFruit = translate(TODDLER_LUNCH_FIXED.defaultFruit);
    TODDLER_LUNCH_FIXED.defaultVegetable = translate(TODDLER_LUNCH_FIXED.defaultVegetable);
  }

  // Merge any previously-saved custom ingredients/recipes into the in-memory
  // catalogs. Must run before RECIPES_BY_ID is built so new recipes are
  // immediately selectable in the planner dropdowns.
  function applyCustomData() {
    const customIngredients = loadCustomIngredients();
    Object.keys(customIngredients).forEach(name => {
      INGREDIENT_DB[name] = customIngredients[name];
    });
    // Ingredients the user deleted via the Ingredients tab stay removed even
    // though data/ingredients.js recreates them fresh on every page load.
    loadDeletedIngredientNames().forEach(name => { delete INGREDIENT_DB[name]; });

    const deletedIds = new Set(loadDeletedRecipeIds());

    const customRecipes = loadCustomRecipes();
    customRecipes.forEach(r => {
      if (deletedIds.has(r.id)) return; // user deleted this custom recipe
      const catalog = MEAL_CATALOGS[r.mealType];
      if (catalog && !catalog.some(existing => existing.id === r.id)) {
        catalog.push(r);
      }
    });

    const overrides = loadRecipeOverrides();
    Object.keys(overrides).forEach(id => {
      if (deletedIds.has(id)) return; // user deleted this edited built-in recipe
      const override = overrides[id];
      // Remove the original built-in entry wherever it currently lives, then
      // reinsert the edited version (its meal type may have changed).
      Object.values(MEAL_CATALOGS).forEach(catalog => {
        const idx = catalog.findIndex(r => r.id === id);
        if (idx >= 0) catalog.splice(idx, 1);
      });
      const target = MEAL_CATALOGS[override.mealType];
      if (target) target.push(override);
    });

    // Remove any remaining (un-edited) built-in recipes the user deleted.
    deletedIds.forEach(id => {
      Object.values(MEAL_CATALOGS).forEach(catalog => {
        const idx = catalog.findIndex(r => r.id === id);
        if (idx >= 0) catalog.splice(idx, 1);
      });
    });

    // Toddler lunch fruit/vegetable option lists - mutated in place (not
    // reassigned, since they're `const` and other modules close over the
    // same array references) so a saved customization fully replaces the
    // built-in default list.
    const customFruitOptions = loadCustomToddlerFruitOptions();
    if (customFruitOptions) {
      TODDLER_FRUIT_OPTIONS.splice(0, TODDLER_FRUIT_OPTIONS.length, ...customFruitOptions);
      if (!TODDLER_FRUIT_OPTIONS.includes(TODDLER_LUNCH_FIXED.defaultFruit)) {
        TODDLER_LUNCH_FIXED.defaultFruit = TODDLER_FRUIT_OPTIONS[0];
      }
    }
    const customVegOptions = loadCustomToddlerVegOptions();
    if (customVegOptions) {
      TODDLER_VEGETABLE_OPTIONS.splice(0, TODDLER_VEGETABLE_OPTIONS.length, ...customVegOptions);
      if (!TODDLER_VEGETABLE_OPTIONS.includes(TODDLER_LUNCH_FIXED.defaultVegetable)) {
        TODDLER_LUNCH_FIXED.defaultVegetable = TODDLER_VEGETABLE_OPTIONS[0];
      }
    }

    // Reapply any saved ingredient renames last, so every recipe/fixed-item
    // reference just merged above (built-in, custom, or overridden) ends up
    // pointing at the ingredient's current name.
    applyIngredientRenamesToReferences(loadIngredientRenames());
  }
  applyCustomData();

  function slugify(str) {
    return str.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'recipe';
  }
  function generateUniqueRecipeId(name) {
    const base = slugify(name);
    let id = base;
    let n = 2;
    while (RECIPES_BY_ID[id]) { id = `${base}-${n}`; n++; }
    return id;
  }

  const ADULT_CALORIE_TARGET = 2000;
  const ADULT_PROTEIN_TARGET = 140;

  // General adult RDA reference values (not sex-specific); midpoints used
  // where the spec gives a range.
  const RDA = {
    fiber: 28, calcium: 1000, iron: 8, vitaminD: 17.5, vitaminC: 82.5,
    vitaminA: 800, potassium: 3000, vitaminB12: 2.4
  };
  const MICRO_DISPLAY = {
    fiber: { label: 'Fiber', unit: 'g' },
    calcium: { label: 'Calcium', unit: 'mg' },
    iron: { label: 'Iron', unit: 'mg' },
    vitaminD: { label: 'Vitamin D', unit: 'mcg' },
    vitaminC: { label: 'Vitamin C', unit: 'mg' },
    vitaminA: { label: 'Vitamin A', unit: 'mcg RAE' },
    potassium: { label: 'Potassium', unit: 'mg' },
    vitaminB12: { label: 'Vitamin B12', unit: 'mcg' }
  };

  // Merge all recipe catalogs into a single id -> recipe lookup map.
  const RECIPES_BY_ID = {};
  [...MAIN_DISH_RECIPES, ...SNACK_RECIPES, ...TODDLER_MAIN_RECIPES, ...DINNER_SIDE_RECIPES, ...BREAKFAST_RECIPES].forEach(r => { RECIPES_BY_ID[r.id] = r; });

  // Shuffles a copy of the array (Fisher-Yates); used for weekly-plan
  // generation and defaults so selections vary and avoid repeats where the
  // catalog is large enough to support it.
  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Builds a week of meal selections. Dinner picks distinct recipes from the
  // shared main-dish pool for every day; each day's adult lunch defaults to
  // the PREVIOUS day's dinner (leftovers, wrapping Saturday -> Sunday),
  // except Sunday's lunch (no preceding dinner in the week) which gets its
  // own pick. Toddler lunch main defaults to the first entry in
  // toddlerMainPool (Broccoli Bites) every day, still overridable per day.
  // Snack 1 and Snack 2 default to "None" (null) every day rather than an
  // auto-picked recipe - the user opts in to a snack explicitly per slot.
  function buildWeek(mainPool, vegPool, toddlerMainPool, fruitPool) {
    const dinnerIds = [];
    for (let i = 0; i <= 6; i++) {
      dinnerIds[i] = mainPool[i % mainPool.length].id;
    }
    // Sunday lunch has no preceding dinner to inherit from - give it its own
    // pick, preferring a recipe not already used as a dinner this week.
    let sundayLunchId = mainPool.find(r => !dinnerIds.includes(r.id))?.id || mainPool[0].id;

    const week = [];
    for (let i = 0; i < 7; i++) {
      week.push({
        lunchId: i === 0 ? sundayLunchId : dinnerIds[i - 1],
        snack1Id: null, // defaults to "None" every day
        snack2Id: null, // defaults to "None" every day
        dinnerId: dinnerIds[i],
        dinnerSideId: null, // optional, defaults to "None" every day
        toddlerMainId: toddlerMainPool[i % toddlerMainPool.length].id,
        toddlerVegetable: vegPool[i % vegPool.length],
        toddlerFruit: fruitPool[i % fruitPool.length]
      });
    }
    return week;
  }

  function buildDefaultWeek() {
    // Toddler lunch main defaults to Broccoli Bites every day (not cycled
    // through the full catalog, unlike the adult slots) - passing a
    // single-element pool makes `toddlerMainPool[i % toddlerMainPool.length]`
    // always resolve to Broccoli Bites while still fitting buildWeek's
    // generic per-day pool pattern. Fruit defaults to blueberries the same
    // way (single-element pool).
    return buildWeek(MAIN_DISH_RECIPES, TODDLER_VEGETABLE_OPTIONS, [TODDLER_MAIN_RECIPES[0]], [TODDLER_LUNCH_FIXED.defaultFruit]);
  }

  // Builds a randomized week for the "Generate Weekly Plan" button, drawing
  // from the current catalog (built-in + any user-added recipes).
  function generateRandomWeek() {
    return buildWeek(
      shuffleArray(MAIN_DISH_RECIPES),
      shuffleArray(TODDLER_VEGETABLE_OPTIONS),
      shuffleArray(TODDLER_MAIN_RECIPES),
      shuffleArray(TODDLER_FRUIT_OPTIONS)
    );
  }

  function defaultState() {
    return {
      week: buildDefaultWeek(),
      makeGranolaBatch: true,
      adultCount: 2,
      toddlerCount: 2
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      if (!parsed.week || parsed.week.length !== 7) return defaultState();
      // Migrate older saved plans: drop the retired Saturday-lock flag, and
      // repair any slot that's missing/invalid (e.g. a pre-existing plan's
      // locked-pizza `dinnerId: null`, or no `toddlerMainId` before the
      // toddler main became selectable) by falling back to a sensible
      // default recipe rather than leaving the slot broken.
      const ingredientRenames = loadIngredientRenames();
      parsed.week.forEach(day => {
        delete day.isSaturday;
        // A saved toddler fruit/vegetable choice may reference an
        // ingredient name that's since been renamed - translate it before
        // the validity checks below so a valid renamed pick isn't wrongly
        // reset to the default.
        if (Object.prototype.hasOwnProperty.call(ingredientRenames, day.toddlerFruit)) {
          day.toddlerFruit = ingredientRenames[day.toddlerFruit];
        }
        if (Object.prototype.hasOwnProperty.call(ingredientRenames, day.toddlerVegetable)) {
          day.toddlerVegetable = ingredientRenames[day.toddlerVegetable];
        }
        if (!day.dinnerId || !RECIPES_BY_ID[day.dinnerId]) {
          day.dinnerId = MAIN_DISH_RECIPES[0].id;
        }
        if (!day.toddlerMainId || !RECIPES_BY_ID[day.toddlerMainId]) {
          day.toddlerMainId = TODDLER_MAIN_RECIPES[0].id;
        }
        // Dinner side and snacks are optional - "None" (null/falsy) is a
        // valid state, so only repair them if they point at a recipe that
        // no longer exists.
        if (day.dinnerSideId && !RECIPES_BY_ID[day.dinnerSideId]) {
          day.dinnerSideId = null;
        }
        if (day.dinnerSideId === undefined) day.dinnerSideId = null;
        if (day.snack1Id && !RECIPES_BY_ID[day.snack1Id]) day.snack1Id = null;
        if (day.snack2Id && !RECIPES_BY_ID[day.snack2Id]) day.snack2Id = null;
        if (!day.toddlerFruit || !TODDLER_FRUIT_OPTIONS.includes(day.toddlerFruit)) {
          day.toddlerFruit = TODDLER_LUNCH_FIXED.defaultFruit;
        }
        if (!day.toddlerVegetable || !TODDLER_VEGETABLE_OPTIONS.includes(day.toddlerVegetable)) {
          day.toddlerVegetable = TODDLER_LUNCH_FIXED.defaultVegetable;
        }
      });
      // Migrate older saved plans with no headcount fields yet.
      if (!Number.isFinite(parsed.adultCount) || parsed.adultCount < 0) parsed.adultCount = 2;
      if (!Number.isFinite(parsed.toddlerCount) || parsed.toddlerCount < 0) parsed.toddlerCount = 2;
      return parsed;
    } catch (e) {
      console.warn('Failed to load saved plan, using defaults.', e);
      return defaultState();
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  // ---------- Rendering ----------

  function fmt(n, decimals) {
    const d = decimals === undefined ? 0 : decimals;
    return Number(n).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  // Formats an ingredient/grocery-list quantity: whole numbers render with no
  // decimal places (e.g. "4" not "4.00"), while fractional quantities keep up
  // to `maxDecimals` places with trailing zeros trimmed (e.g. "1.5", "0.25").
  function formatQty(n, maxDecimals) {
    const d = maxDecimals === undefined ? 2 : maxDecimals;
    let s = Number(n).toFixed(d);
    if (s.indexOf('.') !== -1) {
      s = s.replace(/0+$/, '').replace(/\.$/, '');
    }
    return s;
  }

  function capitalize(str) {
    return str.replace(/\b\w/g, c => c.toUpperCase());
  }

  // Used for the per-day calories/protein progress bars: colors by % of
  // daily target rather than a simple "met the goal" check, since being
  // significantly over target is just as worth flagging as being under.
  //   <50% or >110%: red (progress-bad)
  //   50-80%: amber (progress-warn)
  //   80-110%: green (progress-good)
  function progressClass(pct) {
    if (pct < 50 || pct > 110) return 'progress-bad';
    if (pct < 80) return 'progress-warn';
    return 'progress-good';
  }

  // The weekly planner renders one card per day (rather than one flat row
  // per meal slot spanning all 7 days) so the layout can wrap to multiple
  // columns on wide screens and stack to a single column on narrow/mobile
  // screens without ever needing horizontal scrolling.
  function renderWeekGrid() {
    const grid = document.getElementById('weekGrid');
    grid.innerHTML = '';

    DAYS.forEach((day, i) => {
      const card = document.createElement('div');
      card.className = 'day-card';

      const header = document.createElement('div');
      header.className = 'day-header';
      header.textContent = day;
      card.appendChild(header);

      const addRow = (label, build, extraClass) => {
        const row = document.createElement('div');
        row.className = 'day-row';
        const labelDiv = document.createElement('div');
        labelDiv.className = 'grid-cell row-label';
        labelDiv.textContent = label;
        row.appendChild(labelDiv);
        const contentDiv = document.createElement('div');
        contentDiv.className = 'grid-cell' + (extraClass ? ' ' + extraClass : '');
        build(contentDiv, i);
        row.appendChild(contentDiv);
        card.appendChild(row);
      };

      // Breakfast row (fixed).
      addRow('Breakfast', div => {
        div.innerHTML = '<span class="fixed-text">1 serving granola<br>1 cup whole milk<br>1/4 cup blueberries</span>';
      });

      // Children's lunch row (selectable main + selectable fruit + vegetable).
      // Hidden entirely when the Children headcount is 0, since nothing from
      // this slot is counted in adult macros/grocery quantities at that point.
      if (state.toddlerCount > 0) {
      addRow("Children's Lunch", (div, dayIdx) => {
        const mainSelect = document.createElement('select');
        mainSelect.className = 'meal-select toddler-main-select';
        mainSelect.dataset.day = dayIdx;
        mainSelect.dataset.slot = 'toddlerMainId';
        TODDLER_MAIN_RECIPES.forEach(r => {
          const opt = document.createElement('option');
          opt.value = r.id;
          opt.textContent = r.name;
          if (state.week[dayIdx].toddlerMainId === r.id) opt.selected = true;
          mainSelect.appendChild(opt);
        });
        div.appendChild(mainSelect);

        const fixedSpan = document.createElement('span');
        fixedSpan.className = 'fixed-text';
        fixedSpan.innerHTML = `${formatQty(TODDLER_LUNCH_FIXED.fruitQty)} ${TODDLER_LUNCH_FIXED.fruitUnit} fruit:`;
        div.appendChild(fixedSpan);

        const fruitSelect = document.createElement('select');
        fruitSelect.className = 'toddler-fruit-select';
        fruitSelect.dataset.day = dayIdx;
        fruitSelect.dataset.slot = 'toddlerFruit';
        TODDLER_FRUIT_OPTIONS.forEach(f => {
          const opt = document.createElement('option');
          opt.value = f;
          opt.textContent = capitalize(f);
          if (state.week[dayIdx].toddlerFruit === f) opt.selected = true;
          fruitSelect.appendChild(opt);
        });
        div.appendChild(fruitSelect);

        const vegLabel = document.createElement('span');
        vegLabel.className = 'fixed-text';
        vegLabel.innerHTML = `${formatQty(TODDLER_LUNCH_FIXED.vegetableQty)} ${TODDLER_LUNCH_FIXED.vegetableUnit} vegetable:`;
        div.appendChild(vegLabel);

        const vegSelect = document.createElement('select');
        vegSelect.className = 'toddler-veg-select';
        vegSelect.dataset.day = dayIdx;
        vegSelect.dataset.slot = 'toddlerVegetable';
        TODDLER_VEGETABLE_OPTIONS.forEach(v => {
          const opt = document.createElement('option');
          opt.value = v;
          opt.textContent = capitalize(v);
          if (state.week[dayIdx].toddlerVegetable === v) opt.selected = true;
          vegSelect.appendChild(opt);
        });
        div.appendChild(vegSelect);
      });
      }

      // Adult lunch row.
      addSelectRow(card, i, 'Adult Lunch', 'lunchId', MAIN_DISH_RECIPES);
      // Snack 1 row (optional, defaults to "None" every day).
      addSelectRow(card, i, 'Snack 1', 'snack1Id', SNACK_RECIPES, { allowNone: true });
      // Snack 2 row (optional, defaults to "None" every day).
      addSelectRow(card, i, 'Snack 2', 'snack2Id', SNACK_RECIPES, { allowNone: true });
      // Dinner row (selectable every day).
      addSelectRow(card, i, 'Dinner', 'dinnerId', MAIN_DISH_RECIPES);
      // Dinner side row (optional, defaults to "None" every day).
      addSelectRow(card, i, 'Dinner Side', 'dinnerSideId', DINNER_SIDE_RECIPES, { allowNone: true });

      // Adult macros row.
      addRow('Adult Macros', (div, dayIdx) => {
        div.id = `macro-cell-${dayIdx}`;
      }, 'macro-cell');

      grid.appendChild(card);
    });

    updateAllMacroCells();
  }

  function addSelectRow(card, dayIdx, label, slotKey, catalog, options) {
    const allowNone = options && options.allowNone;
    const row = document.createElement('div');
    row.className = 'day-row';

    const labelDiv = document.createElement('div');
    labelDiv.className = 'grid-cell row-label';
    labelDiv.textContent = label;
    row.appendChild(labelDiv);

    const div = document.createElement('div');
    div.className = 'grid-cell';
    const select = document.createElement('select');
    select.className = 'meal-select';
    select.dataset.day = dayIdx;
    select.dataset.slot = slotKey;
    if (allowNone) {
      const noneOpt = document.createElement('option');
      noneOpt.value = '';
      noneOpt.textContent = 'None';
      if (!state.week[dayIdx][slotKey]) noneOpt.selected = true;
      select.appendChild(noneOpt);
    }
    catalog.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = r.name;
      if (state.week[dayIdx][slotKey] === r.id) opt.selected = true;
      select.appendChild(opt);
    });
    div.appendChild(select);
    row.appendChild(div);
    card.appendChild(row);
  }

  function updateAllMacroCells() {
    for (let i = 0; i < 7; i++) updateMacroCell(i);
  }

  function updateMacroCell(dayIndex) {
    const cell = document.getElementById(`macro-cell-${dayIndex}`);
    if (!cell) return;
    const day = state.week[dayIndex];
    const nutrients = computeDayAdultNutrients(day, RECIPES_BY_ID);
    const calPct = Math.min(200, (nutrients.calories / ADULT_CALORIE_TARGET) * 100);
    const protPct = Math.min(200, (nutrients.protein / ADULT_PROTEIN_TARGET) * 100);
    cell.innerHTML = `
      <div class="macro-line"><span class="macro-label">Calories</span><span>${fmt(nutrients.calories)} / ${ADULT_CALORIE_TARGET}</span></div>
      <div class="progress-bar"><div class="${progressClass(calPct)}" style="width:${Math.min(100, calPct)}%"></div></div>
      <div class="macro-line"><span class="macro-label">Protein</span><span>${fmt(nutrients.protein, 1)}g / ${ADULT_PROTEIN_TARGET}g</span></div>
      <div class="progress-bar"><div class="${progressClass(protPct)}" style="width:${Math.min(100, protPct)}%"></div></div>
      <div class="macro-line"><span class="macro-label">Carbs</span><span>${fmt(nutrients.carbs, 1)}g</span></div>
      <div class="macro-line"><span class="macro-label">Fat</span><span>${fmt(nutrients.fat, 1)}g</span></div>
      <div class="macro-line"><span class="macro-label">Fiber</span><span>${fmt(nutrients.fiber, 1)}g</span></div>
    `;
  }

  function renderMicronutrients() {
    const container = document.getElementById('micronutrientTable');
    const totals = {};
    Object.keys(RDA).forEach(k => { totals[k] = 0; });

    state.week.forEach(day => {
      const nutrients = computeDayAdultNutrients(day, RECIPES_BY_ID);
      Object.keys(RDA).forEach(k => { totals[k] += nutrients[k]; });
    });

    let rows = '';
    Object.keys(RDA).forEach(k => {
      const avg = totals[k] / 7;
      const pct = (avg / RDA[k]) * 100;
      const deficient = pct < 90;
      rows += `<tr>
        <td>${MICRO_DISPLAY[k].label}</td>
        <td>${fmt(avg, 1)} ${MICRO_DISPLAY[k].unit}</td>
        <td>${fmt(RDA[k], 1)} ${MICRO_DISPLAY[k].unit}</td>
        <td>${fmt(pct, 0)}%</td>
        <td>${deficient ? '<span class="flag-badge">BELOW 90% RDA</span>' : '<span class="ok-badge">OK</span>'}</td>
      </tr>`;
    });

    container.innerHTML = `
      <table class="nutrient-table">
        <thead><tr><th>Nutrient</th><th>Weekly Avg / Day</th><th>RDA</th><th>% of RDA</th><th>Status</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  function renderGroceryList() {
    const container = document.getElementById('groceryList');
    const categories = buildGroceryList(state.week, RECIPES_BY_ID, {
      makeGranolaBatch: state.makeGranolaBatch,
      adultCount: state.adultCount,
      toddlerCount: state.toddlerCount
    });

    const order = ['Produce', 'Dairy', 'Protein-Legumes', 'Pantry', 'Other'];
    const categoryLabels = {
      Produce: 'Produce', Dairy: 'Dairy', 'Protein-Legumes': 'Protein / Legumes',
      Pantry: 'Pantry / Dry Goods', Other: 'Other'
    };

    let html = '';
    order.forEach(cat => {
      const items = categories[cat];
      if (!items || !items.length) return;
      items.sort((a, b) => a.name.localeCompare(b.name));
      html += `<div class="grocery-category"><h3>${categoryLabels[cat]}</h3><ul>`;
      items.forEach(item => {
        html += `<li><span>${capitalize(item.name)}</span><span>${formatQty(item.qty)} ${item.unit}</span></li>`;
      });
      html += '</ul></div>';
    });

    container.innerHTML = html || '<p>No items.</p>';
  }

  // ---------- Recipe browser / add recipe / add ingredient ----------

  let selectedRecipeId = null;
  let recipeFilter = 'all';

  function allRecipes() {
    return [...MAIN_DISH_RECIPES, ...SNACK_RECIPES, ...TODDLER_MAIN_RECIPES, ...DINNER_SIDE_RECIPES, ...BREAKFAST_RECIPES];
  }

  function renderRecipeList() {
    const container = document.getElementById('recipeList');
    const recipes = allRecipes()
      .filter(r => recipeFilter === 'all' || r.mealType === recipeFilter)
      .sort((a, b) => a.name.localeCompare(b.name));

    container.innerHTML = recipes.map(r => {
      const n = recipePerServingNutrients(r);
      return `
      <button type="button" class="recipe-list-item${r.id === selectedRecipeId ? ' active' : ''}" data-recipe-id="${r.id}">
        <span class="recipe-list-name">${r.name}</span>
        <span class="recipe-list-meta">${MEAL_TYPE_LABELS[r.mealType]} &middot; ${r.servings} servings</span>
        <span class="recipe-list-macros">${fmt(n.calories)} kcal &middot; ${fmt(n.protein, 1)}g protein &middot; ${fmt(n.carbs, 1)}g carbs &middot; ${fmt(n.fat, 1)}g fat &middot; ${fmt(n.fiber, 1)}g fiber</span>
      </button>
    `;
    }).join('') || '<p class="placeholder-text">No recipes match this filter.</p>';

    if (selectedRecipeId && !RECIPES_BY_ID[selectedRecipeId]) selectedRecipeId = null;
    renderRecipeDetail(selectedRecipeId);
  }

  function renderRecipeDetail(recipeId) {
    const container = document.getElementById('recipeDetail');
    const recipe = recipeId ? RECIPES_BY_ID[recipeId] : null;
    if (!recipe) {
      container.innerHTML = '<p class="placeholder-text">Select a recipe on the left to view its details.</p>';
      return;
    }
    const n = recipePerServingNutrients(recipe);
    container.innerHTML = `
      <div class="recipe-detail-header">
        <div class="recipe-detail-header-text">
          <h3>${recipe.name}</h3>
          <div class="recipe-detail-meta">
            ${MEAL_TYPE_LABELS[recipe.mealType]} &middot; ${recipe.servings} servings &middot;
            Prep ${recipe.prepMin}min + Cook ${recipe.cookMin}min = ${recipe.prepMin + recipe.cookMin}min total
            ${recipe.lactoVegetarian ? ' &middot; Lacto-Vegetarian' : ''}
          </div>
        </div>
        <div class="recipe-detail-actions">
          <button type="button" class="btn btn-secondary btn-sm" id="editRecipeBtn" data-recipe-id="${recipe.id}">Edit</button>
          ${`<button type="button" class="btn btn-danger btn-sm" id="deleteRecipeBtn" data-recipe-id="${recipe.id}">Delete</button>`}
          ${recipe.isEdited ? `<button type="button" class="btn btn-secondary btn-sm" id="revertRecipeBtn" data-recipe-id="${recipe.id}">Revert</button>` : ''}
        </div>
      </div>
      <div class="recipe-nutrition-grid">
        <div><strong>${fmt(n.calories)}</strong><span>kcal/serving</span></div>
        <div><strong>${fmt(n.protein, 1)}g</strong><span>protein</span></div>
        <div><strong>${fmt(n.carbs, 1)}g</strong><span>carbs</span></div>
        <div><strong>${fmt(n.fat, 1)}g</strong><span>fat</span></div>
        <div><strong>${fmt(n.fiber, 1)}g</strong><span>fiber</span></div>
      </div>
      <h4>Ingredients</h4>
      <ul class="recipe-ingredient-list">
        ${recipe.ingredients.map(ing => `<li>${formatQty(ing.qty)} ${ing.unit} ${capitalize(ing.name)}</li>`).join('')}
      </ul>
      <h4>Instructions</h4>
      <ol class="recipe-instruction-list">
        ${recipe.instructions.map(step => `<li>${step}</li>`).join('')}
      </ol>
      <p class="note">Nutrition per serving is computed automatically from the ingredient list &mdash; estimates based on typical USDA-style values, not lab-exact.</p>
    `;
  }

  // Deletes ANY recipe (built-in or user-added). Built-in deletions are
  // persisted as an id blocklist (DELETED_RECIPES_KEY) since data/recipes.js
  // itself is never modified; custom-recipe deletions simply drop the entry
  // from the custom-recipes list, same as before. Any planner slot pointing
  // at the deleted recipe is repaired by falling back to another recipe of
  // the same slot type from the (now-updated) catalog.
  function deleteRecipe(id) {
    const recipe = RECIPES_BY_ID[id];
    if (!recipe) return;
    if (!confirm(`Delete "${recipe.name}"? This cannot be undone.`)) return;

    const catalog = MEAL_CATALOGS[recipe.mealType];
    const idx = catalog.findIndex(r => r.id === id);
    if (idx >= 0) catalog.splice(idx, 1);
    delete RECIPES_BY_ID[id];

    if (recipe.isCustom) {
      saveCustomRecipes(loadCustomRecipes().filter(r => r.id !== id));
    } else {
      // Built-in (possibly edited) recipe: drop any saved override and add
      // it to the persistent deleted-ids list so it stays gone on reload.
      const overrides = loadRecipeOverrides();
      if (overrides[id]) { delete overrides[id]; saveRecipeOverrides(overrides); }
      const deletedIds = loadDeletedRecipeIds();
      if (!deletedIds.includes(id)) { deletedIds.push(id); saveDeletedRecipeIds(deletedIds); }
    }

    // Repair any planner slots pointing at the deleted recipe by falling
    // back to another recipe of the same slot type, if one is still available.
    let touchedPlanner = false;
    const fallbackFor = {
      lunchId: MAIN_DISH_RECIPES,
      dinnerId: MAIN_DISH_RECIPES, toddlerMainId: TODDLER_MAIN_RECIPES
    };
    state.week.forEach(day => {
      Object.keys(fallbackFor).forEach(key => {
        if (day[key] === id) {
          const pool = fallbackFor[key];
          day[key] = pool.length ? pool[0].id : null;
          touchedPlanner = true;
        }
      });
      // Snacks and dinner side are optional (default to "None") - if the
      // deleted recipe was selected for one of these, fall back to "None"
      // rather than auto-picking a replacement.
      ['snack1Id', 'snack2Id', 'dinnerSideId'].forEach(key => {
        if (day[key] === id) {
          day[key] = null;
          touchedPlanner = true;
        }
      });
    });
    if (touchedPlanner) saveState();

    selectedRecipeId = null;
    renderRecipeList();
    if (touchedPlanner) {
      renderWeekGrid();
      renderMicronutrients();
      renderGroceryList();
    }
  }

  function revertRecipeOverride(id) {
    const original = ORIGINAL_RECIPES_BY_ID[id];
    if (!original) return;

    const overrides = loadRecipeOverrides();
    delete overrides[id];
    saveRecipeOverrides(overrides);

    // Remove the currently-active (edited) version from whichever catalog it
    // lives in, then reinsert a fresh copy of the pristine original.
    Object.values(MEAL_CATALOGS).forEach(catalog => {
      const idx = catalog.findIndex(r => r.id === id);
      if (idx >= 0) catalog.splice(idx, 1);
    });
    const restored = JSON.parse(JSON.stringify(original));
    MEAL_CATALOGS[restored.mealType].push(restored);
    RECIPES_BY_ID[id] = restored;

    selectedRecipeId = id;
    renderRecipeList();
    renderWeekGrid();
    renderMicronutrients();
    renderGroceryList();
  }

  // COMMON_UNITS (cup/tbsp/tsp/g/oz/lb/ml/kg, defined in nutrition.js) always
  // resolve for every ingredient via resolveUnitGrams(), so they're safe to
  // always offer regardless of what units the ingredient declares directly.
  function populateUnitSelect(selectEl, ingredientName, preferredUnit) {
    const entry = INGREDIENT_DB[ingredientName];
    const declared = entry && entry.units ? Object.keys(entry.units) : [];
    const combined = Array.from(new Set([...declared, ...COMMON_UNITS]));
    selectEl.innerHTML = combined.map(u => `<option value="${u}">${u}</option>`).join('');
    if (preferredUnit && combined.includes(preferredUnit)) selectEl.value = preferredUnit;
  }

  function createIngredientRow(prefill) {
    const row = document.createElement('div');
    row.className = 'ingredient-row';

    const select = document.createElement('select');
    select.className = 'ingredient-name-select';
    Object.keys(INGREDIENT_DB).sort().forEach(name => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = capitalize(name);
      select.appendChild(opt);
    });
    if (prefill && prefill.name && INGREDIENT_DB[prefill.name]) select.value = prefill.name;

    const qtyInput = document.createElement('input');
    qtyInput.type = 'number';
    qtyInput.step = '0.01';
    qtyInput.min = '0';
    qtyInput.className = 'ingredient-qty-input';
    qtyInput.value = prefill && prefill.qty !== undefined ? prefill.qty : 1;

    const unitSelect = document.createElement('select');
    unitSelect.className = 'ingredient-unit-select';
    populateUnitSelect(unitSelect, select.value, prefill && prefill.unit);

    select.addEventListener('change', () => populateUnitSelect(unitSelect, select.value));

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn btn-secondary btn-sm remove-ingredient-row-btn';
    removeBtn.textContent = 'Remove';
    removeBtn.addEventListener('click', () => row.remove());

    row.appendChild(select);
    row.appendChild(qtyInput);
    row.appendChild(unitSelect);
    row.appendChild(removeBtn);
    return row;
  }

  function resetIngredientRows(count) {
    const container = document.getElementById('recipeIngredientRows');
    container.innerHTML = '';
    for (let i = 0; i < count; i++) container.appendChild(createIngredientRow());
  }

  let editingRecipeId = null;

  function openAddRecipePanel() {
    editingRecipeId = null;
    document.getElementById('addRecipePanelTitle').textContent = 'Add New Recipe';
    document.getElementById('saveRecipeBtn').textContent = 'Save Recipe';
    document.getElementById('addRecipeForm').reset();
    document.getElementById('recipeMealType').disabled = false;
    resetIngredientRows(1);
    showAddRecipePanel();
  }

  function openEditRecipePanel(recipe) {
    editingRecipeId = recipe.id;
    document.getElementById('addRecipePanelTitle').textContent = `Edit Recipe: ${recipe.name}`;
    document.getElementById('saveRecipeBtn').textContent = 'Save Changes';
    document.getElementById('recipeName').value = recipe.name;
    document.getElementById('recipeMealType').value = recipe.mealType;
    document.getElementById('recipeServings').value = recipe.servings;
    document.getElementById('recipePrepMin').value = recipe.prepMin;
    document.getElementById('recipeCookMin').value = recipe.cookMin;
    document.getElementById('recipeLactoVeg').checked = !!recipe.lactoVegetarian;
    document.getElementById('recipeInstructions').value = recipe.instructions.join('\n');

    const container = document.getElementById('recipeIngredientRows');
    container.innerHTML = '';
    recipe.ingredients.forEach(ing => container.appendChild(createIngredientRow(ing)));

    showAddRecipePanel();
  }

  function showAddRecipePanel() {
    document.getElementById('addIngredientPanel').style.display = 'none';
    const panel = document.getElementById('addRecipePanel');
    panel.style.display = '';
    if (!document.getElementById('recipeIngredientRows').children.length) resetIngredientRows(1);
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function hideAddRecipePanel() {
    document.getElementById('addRecipePanel').style.display = 'none';
    editingRecipeId = null;
  }
  let editingIngredientName = null;

  // Opens the shared Add/Edit Ingredient panel. Pass an existing ingredient
  // name to pre-fill the form in edit mode (the name field is editable -
  // renaming it moves the ingredient to its new key and rewrites every
  // recipe/fixed-item reference from the old name to the new one, see
  // handleAddIngredientSubmit); omit it to open in "add new ingredient" mode.
  function openAddIngredientPanel(existingName) {
    editingIngredientName = existingName || null;
    document.getElementById('addIngredientForm').reset();
    document.getElementById('fdcSearchQuery').value = '';
    document.getElementById('fdcSearchStatus').textContent = '';
    document.getElementById('fdcSearchStatus').className = 'off-search-status';
    document.getElementById('fdcSearchResults').innerHTML = '';
    fdcResults = [];

    const nameInput = document.getElementById('ingName');
    const title = document.getElementById('addIngredientPanelTitle');
    const saveBtn = document.getElementById('saveIngredientBtn');

    if (editingIngredientName) {
      const entry = INGREDIENT_DB[editingIngredientName] || { per100g: {}, units: {} };
      title.textContent = `Edit Ingredient: ${capitalize(editingIngredientName)}`;
      saveBtn.textContent = 'Save Changes';
      nameInput.value = editingIngredientName;
      nameInput.readOnly = false;
      document.getElementById('ingCategory').value = entry.category || 'Other';
      const fieldMap = {
        ingCalories: 'calories', ingProtein: 'protein', ingCarbs: 'carbs', ingFat: 'fat',
        ingFiber: 'fiber', ingCalcium: 'calcium', ingIron: 'iron', ingVitaminD: 'vitaminD',
        ingVitaminC: 'vitaminC', ingVitaminA: 'vitaminA', ingPotassium: 'potassium', ingVitaminB12: 'vitaminB12'
      };
      Object.keys(fieldMap).forEach(fid => {
        document.getElementById(fid).value = entry.per100g[fieldMap[fid]] || 0;
      });
      const units = entry.units || {};
      document.getElementById('ingUnitCup').value = units.cup !== undefined ? units.cup : '';
      document.getElementById('ingUnitTbsp').value = units.tbsp !== undefined ? units.tbsp : '';
      document.getElementById('ingUnitTsp').value = units.tsp !== undefined ? units.tsp : '';
      document.getElementById('ingUnitEach').value = units.each !== undefined ? units.each : '';
    } else {
      title.textContent = 'Add New Ingredient';
      saveBtn.textContent = 'Save Ingredient';
      nameInput.readOnly = false;
    }

    showAddIngredientPanel();
  }

  function showAddIngredientPanel() {
    document.getElementById('addIngredientPanel').style.display = '';
    document.getElementById('addIngredientPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function hideAddIngredientPanel() {
    document.getElementById('addIngredientPanel').style.display = 'none';
    editingIngredientName = null;
    document.getElementById('ingName').readOnly = false;
  }

  // Reads the 4 optional per-ingredient unit-conversion fields (cup/tbsp/
  // tsp/each — mass units g/oz/lb/kg are universal and never need a
  // per-ingredient value). Blank fields are omitted entirely.
  function readIngredientUnitFields() {
    const fieldMap = { ingUnitCup: 'cup', ingUnitTbsp: 'tbsp', ingUnitTsp: 'tsp', ingUnitEach: 'each' };
    const units = {};
    Object.keys(fieldMap).forEach(fieldId => {
      const raw = document.getElementById(fieldId).value;
      if (raw === '') return;
      const v = Number(raw);
      if (!isNaN(v) && v > 0) units[fieldMap[fieldId]] = v;
    });
    return units;
  }

  // Reads and validates the shared recipe form fields. Returns the parsed
  // recipe data (without an id) on success, or null (after alerting) if
  // validation fails.
  function readRecipeFormFields() {
    const name = document.getElementById('recipeName').value.trim();
    const mealType = document.getElementById('recipeMealType').value;
    const servings = Number(document.getElementById('recipeServings').value);
    const prepMin = Number(document.getElementById('recipePrepMin').value) || 0;
    const cookMin = Number(document.getElementById('recipeCookMin').value) || 0;
    const lactoVegetarian = document.getElementById('recipeLactoVeg').checked;
    const instructions = document.getElementById('recipeInstructions').value
      .split('\n').map(s => s.trim()).filter(Boolean);

    if (!name) { alert('Please enter a recipe name.'); return null; }
    if (!servings || servings < 1) { alert('Servings must be at least 1.'); return null; }
    if (!instructions.length) { alert('Please add at least one instruction step.'); return null; }

    const rows = document.querySelectorAll('#recipeIngredientRows .ingredient-row');
    if (!rows.length) { alert('Please add at least one ingredient.'); return null; }
    const ingredients = [];
    for (const row of rows) {
      const ingName = row.querySelector('.ingredient-name-select').value;
      const qty = Number(row.querySelector('.ingredient-qty-input').value);
      const unit = row.querySelector('.ingredient-unit-select').value;
      if (!ingName || !qty || qty <= 0 || !unit) {
        alert('Each ingredient line needs an ingredient, a positive quantity, and a unit.');
        return null;
      }
      ingredients.push({ name: ingName, qty, unit });
    }

    return { name, mealType, servings, prepMin, cookMin, lactoVegetarian, ingredients, instructions };
  }

  function moveRecipeBetweenCatalogs(id, newMealType, recipeObj) {
    Object.values(MEAL_CATALOGS).forEach(catalog => {
      const idx = catalog.findIndex(r => r.id === id);
      if (idx >= 0) catalog.splice(idx, 1);
    });
    MEAL_CATALOGS[newMealType].push(recipeObj);
    RECIPES_BY_ID[id] = recipeObj;
  }

  function handleAddRecipeSubmit(e) {
    e.preventDefault();
    const fields = readRecipeFormFields();
    if (!fields) return;

    if (editingRecipeId) {
      const id = editingRecipeId;
      const existing = RECIPES_BY_ID[id];
      const wasCustom = !!(existing && existing.isCustom);
      const updated = { id, ...fields };

      if (wasCustom) {
        updated.isCustom = true;
        moveRecipeBetweenCatalogs(id, fields.mealType, updated);
        const customRecipes = loadCustomRecipes();
        const idx = customRecipes.findIndex(r => r.id === id);
        if (idx >= 0) customRecipes[idx] = updated; else customRecipes.push(updated);
        saveCustomRecipes(customRecipes);
      } else {
        updated.isEdited = true;
        moveRecipeBetweenCatalogs(id, fields.mealType, updated);
        const overrides = loadRecipeOverrides();
        overrides[id] = updated;
        saveRecipeOverrides(overrides);
      }

      hideAddRecipePanel();
      renderWeekGrid();
      selectedRecipeId = id;
      renderRecipeList();
      renderMicronutrients();
      renderGroceryList();
      return;
    }

    const id = generateUniqueRecipeId(fields.name);
    const recipe = { id, ...fields, isCustom: true };

    MEAL_CATALOGS[fields.mealType].push(recipe);
    RECIPES_BY_ID[id] = recipe;
    const customRecipes = loadCustomRecipes();
    customRecipes.push(recipe);
    saveCustomRecipes(customRecipes);

    hideAddRecipePanel();
    renderWeekGrid();
    selectedRecipeId = id;
    recipeFilter = 'all';
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.toggle('active', b.dataset.filter === 'all'));
    renderRecipeList();
  }

  // ---------- USDA FoodData Central (FDC) lookup ----------
  // Requires a free API key (https://fdc.nal.usda.gov/api-key-signup.html),
  // which the user pastes into the Settings panel. The key is read from
  // localStorage at call time and is NEVER hardcoded or written to a file -
  // it is sent only directly to api.nal.usda.gov over HTTPS.
  const USDA_KEY_STORAGE_KEY = 'usdaApiKey';
  const USDA_API_BASE = 'https://api.nal.usda.gov/fdc/v1';

  // FDC nutrient IDs (foodNutrients[].nutrientId) -> our per100g field names,
  // plus the unit each nutrient is natively reported in by the API.
  const USDA_NUTRIENT_ID_MAP = {
    1008: { field: 'calories' },   // Energy (kcal)
    1003: { field: 'protein' },    // Protein (g)
    1005: { field: 'carbs' },      // Carbohydrate, by difference (g)
    1004: { field: 'fat' },        // Total lipid (fat) (g)
    1079: { field: 'fiber' },      // Fiber, total dietary (g)
    1087: { field: 'calcium' },    // Calcium, Ca (mg)
    1089: { field: 'iron' },       // Iron, Fe (mg)
    1114: { field: 'vitaminD' },   // Vitamin D (D2 + D3) (mcg)
    1162: { field: 'vitaminC' },   // Vitamin C, total ascorbic acid (mg)
    1106: { field: 'vitaminA' },   // Vitamin A, RAE (mcg)
    1092: { field: 'potassium' },  // Potassium, K (mg)
    1178: { field: 'vitaminB12' } // Vitamin B-12 (mcg)
  };

  let fdcResults = [];

  function getUsdaApiKey() {
    return (localStorage.getItem(USDA_KEY_STORAGE_KEY) || '').trim();
  }

  function round1(n) { return Math.round((n + Number.EPSILON) * 10) / 10; }

  function foodNutrientsToPer100g(foodNutrients) {
    const per100g = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, calcium: 0, iron: 0, vitaminD: 0, vitaminC: 0, vitaminA: 0, potassium: 0, vitaminB12: 0 };
    (foodNutrients || []).forEach(n => {
      const id = n.nutrientId ?? n.nutrient?.id;
      const mapping = USDA_NUTRIENT_ID_MAP[id];
      if (!mapping) return;
      const value = n.value ?? n.amount;
      if (typeof value === 'number') per100g[mapping.field] = value;
    });
    return per100g;
  }

  async function searchUsdaFdc(query) {
    const apiKey = getUsdaApiKey();
    if (!apiKey) throw new Error('NO_API_KEY');
    const url = `${USDA_API_BASE}/foods/search?query=${encodeURIComponent(query)}&dataType=Foundation,SR%20Legacy&pageSize=10&api_key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    if (res.status === 403) throw new Error('INVALID_API_KEY');
    if (!res.ok) throw new Error(`USDA FDC request failed (${res.status})`);
    const data = await res.json();
    return Array.isArray(data.foods) ? data.foods : [];
  }

  function fdcBrandLabel(food) {
    return food.brandOwner || food.brandName || '';
  }

  function fillIngredientFormFromFdcFood(food) {
    const per100g = foodNutrientsToPer100g(food.foodNutrients);
    const fieldMap = {
      ingCalories: 'calories', ingProtein: 'protein', ingCarbs: 'carbs', ingFat: 'fat',
      ingFiber: 'fiber', ingCalcium: 'calcium', ingIron: 'iron', ingVitaminD: 'vitaminD',
      ingVitaminC: 'vitaminC', ingVitaminA: 'vitaminA', ingPotassium: 'potassium', ingVitaminB12: 'vitaminB12'
    };
    Object.keys(fieldMap).forEach(fieldId => {
      document.getElementById(fieldId).value = round1(per100g[fieldMap[fieldId]] || 0);
    });
    if (!document.getElementById('ingName').value.trim()) {
      document.getElementById('ingName').value = food.description || '';
    }
    const status = document.getElementById('fdcSearchStatus');
    const label = [food.description, fdcBrandLabel(food)].filter(Boolean).join(' — ');
    status.textContent = `Filled nutrition from USDA FoodData Central: "${label}". Review the values below (especially if some were missing/defaulted to 0), then Save.`;
    status.className = 'off-search-status off-search-status-ok';
    document.getElementById('fdcSearchResults').innerHTML = '';
  }

  function renderFdcResults(foods) {
    const list = document.getElementById('fdcSearchResults');
    fdcResults = foods;
    if (!foods.length) {
      list.innerHTML = '';
      return;
    }
    list.innerHTML = foods.map((f, i) => {
      const kcal = (f.foodNutrients || []).find(n => (n.nutrientId ?? n.nutrient?.id) === 1008);
      return `
      <li class="off-result-item" data-fdc-index="${i}">
        <span class="off-result-name">${f.description || '(unnamed food)'}</span>
        <span class="off-result-brand">${fdcBrandLabel(f)}${kcal && kcal.value != null ? ` &middot; ${Math.round(kcal.value)} kcal/100g` : ''}</span>
      </li>
    `;
    }).join('');
  }

  async function handleFdcSearch() {
    const query = document.getElementById('fdcSearchQuery').value.trim();
    const status = document.getElementById('fdcSearchStatus');
    const list = document.getElementById('fdcSearchResults');
    list.innerHTML = '';
    if (!query) { status.textContent = 'Enter a food name to search first.'; status.className = 'off-search-status'; return; }
    if (!getUsdaApiKey()) {
      status.textContent = 'No USDA FDC API key set. Click Settings to get a free key at fdc.nal.usda.gov/api-key-signup.html and paste it in, or enter nutrition values manually below.';
      status.className = 'off-search-status off-search-status-warn';
      return;
    }
    status.textContent = 'Searching USDA FoodData Central…';
    status.className = 'off-search-status';
    try {
      const foods = await searchUsdaFdc(query);
      if (!foods.length) {
        status.textContent = `No USDA FoodData Central results for "${query}". You can enter nutrition values manually below.`;
        status.className = 'off-search-status off-search-status-warn';
        return;
      }
      status.textContent = `Found ${foods.length} result${foods.length === 1 ? '' : 's'} — pick one to auto-fill nutrition, or enter values manually below.`;
      renderFdcResults(foods);
    } catch (err) {
      console.warn('USDA FoodData Central lookup failed.', err);
      if (err.message === 'INVALID_API_KEY') {
        status.textContent = 'USDA FDC rejected the API key (invalid/expired). Check it in Settings, or enter nutrition values manually below.';
      } else {
        status.textContent = 'Could not reach USDA FoodData Central (network/API error). Please enter nutrition values manually below.';
      }
      status.className = 'off-search-status off-search-status-warn';
    }
  }

  function handleAddIngredientSubmit(e) {
    e.preventDefault();
    const num = id => { const v = document.getElementById(id).value; return v === '' ? 0 : Number(v); };
    const calories = num('ingCalories'), protein = num('ingProtein'), carbs = num('ingCarbs'), fat = num('ingFat');
    if ([calories, protein, carbs, fat].some(v => isNaN(v))) {
      alert('Please enter valid numbers for calories/protein/carbs/fat.');
      return;
    }
    const per100g = {
      calories, protein, carbs, fat,
      fiber: num('ingFiber'), calcium: num('ingCalcium'), iron: num('ingIron'),
      vitaminD: num('ingVitaminD'), vitaminC: num('ingVitaminC'), vitaminA: num('ingVitaminA'),
      potassium: num('ingPotassium'), vitaminB12: num('ingVitaminB12')
    };
    const unitFields = readIngredientUnitFields();

    if (editingIngredientName) {
      // Editing (built-in or custom): preserve any other unit keys the
      // entry already declared (e.g. clove/stick/slice) that aren't covered
      // by the 4 managed fields on this form.
      const oldName = editingIngredientName;
      const newName = document.getElementById('ingName').value.trim().toLowerCase();
      if (!newName) { alert('Please enter an ingredient name.'); return; }
      if (newName !== oldName && INGREDIENT_DB[newName]) {
        alert('An ingredient with this name already exists. Please choose a different name or use the existing ingredient.');
        return;
      }
      const existing = INGREDIENT_DB[oldName] || {};
      const mergedUnits = { ...(existing.units || {}) };
      delete mergedUnits.cup; delete mergedUnits.tbsp; delete mergedUnits.tsp; delete mergedUnits.each;
      Object.assign(mergedUnits, unitFields);

      const entry = { category: document.getElementById('ingCategory').value || 'Other', per100g, units: mergedUnits };
      const customIngredients = loadCustomIngredients();

      if (newName !== oldName) {
        // Renamed: move the ingredient to its new key, rewrite every
        // recipe/fixed-item reference to it everywhere it currently lives,
        // and remember the rename so references regenerated fresh on a
        // future load (built-in recipes/fixed items, since data/recipes.js
        // and data/fixed-items.js are never rewritten) translate too.
        delete INGREDIENT_DB[oldName];
        delete customIngredients[oldName];
        const deletedNames = loadDeletedIngredientNames();
        if (!deletedNames.includes(oldName)) deletedNames.push(oldName);
        saveDeletedIngredientNames(deletedNames.filter(n => n !== newName));

        const renames = loadIngredientRenames();
        Object.keys(renames).forEach(k => { if (renames[k] === oldName) renames[k] = newName; });
        renames[oldName] = newName;
        saveIngredientRenames(renames);

        applyIngredientRenamesToReferences({ [oldName]: newName });
        state.week.forEach(day => {
          if (day.toddlerFruit === oldName) day.toddlerFruit = newName;
          if (day.toddlerVegetable === oldName) day.toddlerVegetable = newName;
        });
        saveState();

        document.querySelectorAll('.ingredient-name-select').forEach(sel => {
          const opt = Array.from(sel.options).find(o => o.value === oldName);
          if (!opt) return;
          const wasSelected = sel.value === oldName;
          opt.value = newName;
          opt.textContent = capitalize(newName);
          if (wasSelected) sel.value = newName;
        });

        selectedIngredientName = newName;
      }

      INGREDIENT_DB[newName] = entry;
      customIngredients[newName] = entry;
      saveCustomIngredients(customIngredients);

      hideAddIngredientPanel();
      renderIngredientList();
      renderWeekGrid();
      renderMicronutrients();
      renderGroceryList();
      if (selectedRecipeId) renderRecipeDetail(selectedRecipeId);
      return;
    }

    const name = document.getElementById('ingName').value.trim().toLowerCase();
    if (!name) { alert('Please enter an ingredient name.'); return; }
    if (INGREDIENT_DB[name]) {
      alert('An ingredient with this name already exists. Please choose a different name or use the existing ingredient.');
      return;
    }

    const entry = { category: document.getElementById('ingCategory').value || 'Other', per100g, units: unitFields };

    INGREDIENT_DB[name] = entry;
    const customIngredients = loadCustomIngredients();
    customIngredients[name] = entry;
    saveCustomIngredients(customIngredients);

    // If this exact name was previously deleted, re-adding it un-deletes it.
    const deletedNames = loadDeletedIngredientNames();
    if (deletedNames.includes(name)) {
      saveDeletedIngredientNames(deletedNames.filter(n => n !== name));
    }

    document.getElementById('addIngredientForm').reset();
    hideAddIngredientPanel();

    document.querySelectorAll('.ingredient-name-select').forEach(sel => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = capitalize(name);
      sel.appendChild(opt);
    });
    // Only auto-append a new ingredient row to the recipe form if it's the
    // one that triggered this (i.e. it's currently open) — the standalone
    // Ingredients-tab "Add New Ingredient" flow shouldn't touch it.
    if (document.getElementById('addRecipePanel').style.display !== 'none') {
      document.getElementById('recipeIngredientRows').appendChild(createIngredientRow({ name, unit: 'g' }));
    }
    renderIngredientList();
  }

  // ---------- Ingredients tab: browse / edit / delete ----------

  let selectedIngredientName = null;
  let ingredientSearchQuery = '';

  // Finds every place `name` is actually used, for the delete-warning: every
  // recipe (built-in or custom) whose ingredients[] references it, plus the
  // two fixed-item surfaces in data/fixed-items.js that reference ingredient
  // names directly rather than through a recipe's ingredients[] array.
  function ingredientUsageLabels(name) {
    const labels = Object.values(RECIPES_BY_ID)
      .filter(r => r.ingredients.some(ing => ing.name === name))
      .map(r => r.name);
    if (BREAKFAST_FIXED.items.some(it => it.name === name)) labels.push('Breakfast (fixed daily item)');
    if (TODDLER_FRUIT_OPTIONS.includes(name)) labels.push("Children's Lunch fruit option");
    if (TODDLER_VEGETABLE_OPTIONS.includes(name)) labels.push("Children's Lunch vegetable option");
    return labels;
  }

  function renderIngredientList() {
    const container = document.getElementById('ingredientList');
    const query = ingredientSearchQuery.trim().toLowerCase();
    const names = Object.keys(INGREDIENT_DB)
      .filter(n => !query || n.includes(query))
      .sort((a, b) => a.localeCompare(b));

    container.innerHTML = names.map(n => `
      <button type="button" class="recipe-list-item${n === selectedIngredientName ? ' active' : ''}" data-ingredient-name="${n}">
        <span class="recipe-list-name">${capitalize(n)}</span>
        <span class="recipe-list-meta">${INGREDIENT_DB[n].category || 'Other'} &middot; ${fmt(INGREDIENT_DB[n].per100g.calories)} kcal/100g</span>
      </button>
    `).join('') || '<p class="placeholder-text">No ingredients match this search.</p>';

    if (selectedIngredientName && !INGREDIENT_DB[selectedIngredientName]) selectedIngredientName = null;
    renderIngredientDetail(selectedIngredientName);
  }

  function renderIngredientDetail(name) {
    const container = document.getElementById('ingredientDetail');
    const entry = name ? INGREDIENT_DB[name] : null;
    if (!entry) {
      container.innerHTML = '<p class="placeholder-text">Select an ingredient on the left to view its details.</p>';
      return;
    }
    const p = entry.per100g;
    const usages = ingredientUsageLabels(name);
    const unitList = COMMON_UNITS.map(u => {
      const g = resolveUnitGrams(entry, u);
      return `<li>${u}: ${g !== undefined ? `${formatQty(round1(g))}g` : '<em>not set for this ingredient</em>'}</li>`;
    }).join('');

    container.innerHTML = `
      <div class="recipe-detail-header">
        <div class="recipe-detail-header-text">
          <h3>${capitalize(name)}</h3>
          <div class="recipe-detail-meta">${entry.category || 'Other'} &middot; values per 100g</div>
        </div>
        <div class="recipe-detail-actions">
          <button type="button" class="btn btn-secondary btn-sm" id="editIngredientBtn" data-ingredient-name="${name}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" id="deleteIngredientBtn" data-ingredient-name="${name}">Delete</button>
        </div>
      </div>
      <div class="recipe-nutrition-grid">
        <div><strong>${fmt(p.calories)}</strong><span>kcal</span></div>
        <div><strong>${fmt(p.protein, 1)}g</strong><span>protein</span></div>
        <div><strong>${fmt(p.carbs, 1)}g</strong><span>carbs</span></div>
        <div><strong>${fmt(p.fat, 1)}g</strong><span>fat</span></div>
        <div><strong>${fmt(p.fiber, 1)}g</strong><span>fiber</span></div>
      </div>
      <h4>Micronutrients (per 100g)</h4>
      <ul class="recipe-ingredient-list">
        <li>Calcium: ${fmt(p.calcium, 1)}mg</li>
        <li>Iron: ${fmt(p.iron, 1)}mg</li>
        <li>Vitamin D: ${fmt(p.vitaminD, 1)}mcg</li>
        <li>Vitamin C: ${fmt(p.vitaminC, 1)}mg</li>
        <li>Vitamin A: ${fmt(p.vitaminA, 1)}mcg RAE</li>
        <li>Potassium: ${fmt(p.potassium, 1)}mg</li>
        <li>Vitamin B12: ${fmt(p.vitaminB12, 1)}mcg</li>
      </ul>
      <h4>Unit Conversions</h4>
      <ul class="recipe-ingredient-list">${unitList}</ul>
      <h4>Used By</h4>
      ${usages.length
        ? `<ul class="recipe-ingredient-list">${usages.map(u => `<li>${u}</li>`).join('')}</ul>`
        : '<p class="note">Not currently used by any recipe or fixed item.</p>'}
      <p class="note">Nutrition values are reasonable estimates (USDA-style), not lab-exact.</p>
    `;
  }

  function deleteIngredient(name) {
    const usages = ingredientUsageLabels(name);
    // Only ask for confirmation when the ingredient is actually in use -
    // that's a meaningful warning. An unused ingredient deletes instantly.
    if (usages.length) {
      const message = `"${capitalize(name)}" is used by: ${usages.join(', ')}. Deleting it will break nutrition calculations and grocery list quantities for those items. Delete anyway?`;
      if (!confirm(message)) return;
    }

    delete INGREDIENT_DB[name];
    const customIngredients = loadCustomIngredients();
    if (customIngredients[name]) {
      delete customIngredients[name];
      saveCustomIngredients(customIngredients);
    }
    const deletedNames = loadDeletedIngredientNames();
    if (!deletedNames.includes(name)) {
      deletedNames.push(name);
      saveDeletedIngredientNames(deletedNames);
    }

    document.querySelectorAll('.ingredient-name-select').forEach(sel => {
      const opt = Array.from(sel.options).find(o => o.value === name);
      if (opt) opt.remove();
    });

    selectedIngredientName = null;
    renderIngredientList();
    renderWeekGrid();
    renderMicronutrients();
    renderGroceryList();
    if (selectedRecipeId) renderRecipeDetail(selectedRecipeId);
  }

  // ---------- Event handling ----------

  function handleGridChange(e) {
    const target = e.target;
    if (!target.matches('select')) return;
    const dayIndex = Number(target.dataset.day);
    const slot = target.dataset.slot;
    state.week[dayIndex][slot] = target.value;

    // Leftover cascade: changing a dinner defaults the FOLLOWING day's adult
    // lunch to the same recipe (still overridable via its own dropdown
    // afterward). Wraps from Saturday's dinner to Sunday's lunch.
    if (slot === 'dinnerId') {
      const nextIndex = (dayIndex + 1) % 7;
      state.week[nextIndex].lunchId = target.value;
      const nextLunchSelect = document.querySelector(`select[data-day="${nextIndex}"][data-slot="lunchId"]`);
      if (nextLunchSelect) nextLunchSelect.value = target.value;
      updateMacroCell(nextIndex);
    }

    saveState();
    updateMacroCell(dayIndex);
    renderMicronutrients();
    renderGroceryList();
  }

  function handleBatchCheckboxChange() {
    state.makeGranolaBatch = document.getElementById('makeGranolaBatch').checked;
    saveState();
    renderGroceryList();
  }

  // Per-week headcount (adults/toddlers to feed), used only to scale
  // grocery list quantities - adult nutrition targets stay per-adult/day
  // and are unaffected by this.
  function handleHeadcountChange() {
    const adultInput = document.getElementById('adultCountInput');
    const toddlerInput = document.getElementById('toddlerCountInput');
    let adults = parseInt(adultInput.value, 10);
    let toddlers = parseInt(toddlerInput.value, 10);
    if (!Number.isFinite(adults) || adults < 0) adults = 0;
    if (!Number.isFinite(toddlers) || toddlers < 0) toddlers = 0;
    adultInput.value = adults;
    toddlerInput.value = toddlers;
    state.adultCount = adults;
    state.toddlerCount = toddlers;
    saveState();
    renderWeekGrid();
    renderGroceryList();
  }

  function handleGeneratePlan() {
    if (!confirm('Generate a new random weekly plan? This replaces your current lunch/snack/dinner selections for all 7 days.')) return;
    state.week = generateRandomWeek();
    saveState();
    renderAll();
  }

  function renderAll() {
    renderWeekGrid();
    renderMicronutrients();
    renderGroceryList();
    document.getElementById('makeGranolaBatch').checked = state.makeGranolaBatch;
    document.getElementById('adultCountInput').value = state.adultCount;
    document.getElementById('toddlerCountInput').value = state.toddlerCount;
  }

  function initRecipeBrowser() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
        const view = btn.dataset.view;
        document.getElementById('plannerView').style.display = view === 'planner' ? '' : 'none';
        document.getElementById('recipesView').style.display = view === 'recipes' ? '' : 'none';
        document.getElementById('ingredientsView').style.display = view === 'ingredients' ? '' : 'none';
        if (view === 'recipes') renderRecipeList();
        if (view === 'ingredients') renderIngredientList();
      });
    });

    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        recipeFilter = btn.dataset.filter;
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.toggle('active', b === btn));
        renderRecipeList();
      });
    });

    document.getElementById('recipeList').addEventListener('click', e => {
      const item = e.target.closest('.recipe-list-item');
      if (!item) return;
      selectedRecipeId = item.dataset.recipeId;
      renderRecipeList();
    });

    document.getElementById('recipeDetail').addEventListener('click', e => {
      if (e.target && e.target.id === 'deleteRecipeBtn') {
        deleteRecipe(e.target.dataset.recipeId);
      }
      if (e.target && e.target.id === 'editRecipeBtn') {
        const recipe = RECIPES_BY_ID[e.target.dataset.recipeId];
        if (recipe) openEditRecipePanel(recipe);
      }
      if (e.target && e.target.id === 'revertRecipeBtn') {
        if (!confirm('Revert this recipe to its original built-in version? Your edits will be lost.')) return;
        revertRecipeOverride(e.target.dataset.recipeId);
      }
    });

    document.getElementById('showAddRecipeBtn').addEventListener('click', openAddRecipePanel);
    document.getElementById('closeAddRecipeBtn').addEventListener('click', hideAddRecipePanel);
    document.getElementById('addNewIngredientBtn').addEventListener('click', () => openAddIngredientPanel());
    document.getElementById('closeAddIngredientBtn').addEventListener('click', hideAddIngredientPanel);
    document.getElementById('addIngredientRowBtn').addEventListener('click', () => {
      document.getElementById('recipeIngredientRows').appendChild(createIngredientRow());
    });
    document.getElementById('addRecipeForm').addEventListener('submit', handleAddRecipeSubmit);
    document.getElementById('addIngredientForm').addEventListener('submit', handleAddIngredientSubmit);
    document.getElementById('fdcSearchBtn').addEventListener('click', handleFdcSearch);
    document.getElementById('fdcSearchQuery').addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); handleFdcSearch(); }
    });
    document.getElementById('fdcSearchResults').addEventListener('click', e => {
      const item = e.target.closest('.off-result-item');
      if (!item) return;
      const food = fdcResults[Number(item.dataset.fdcIndex)];
      if (food) fillIngredientFormFromFdcFood(food);
    });

    document.getElementById('showAddIngredientFromTabBtn').addEventListener('click', () => openAddIngredientPanel());
    document.getElementById('ingredientSearchInput').addEventListener('input', e => {
      ingredientSearchQuery = e.target.value;
      renderIngredientList();
    });
    document.getElementById('ingredientList').addEventListener('click', e => {
      const item = e.target.closest('.recipe-list-item');
      if (!item) return;
      selectedIngredientName = item.dataset.ingredientName;
      renderIngredientList();
    });
    document.getElementById('ingredientDetail').addEventListener('click', e => {
      if (e.target && e.target.id === 'deleteIngredientBtn') {
        deleteIngredient(e.target.dataset.ingredientName);
      }
      if (e.target && e.target.id === 'editIngredientBtn') {
        openAddIngredientPanel(e.target.dataset.ingredientName);
      }
    });
  }

  // ---------- Settings (USDA FDC API key) ----------
  function showSettingsModal() {
    document.getElementById('usdaApiKeyInput').value = getUsdaApiKey();
    document.getElementById('usdaKeyStatus').textContent = getUsdaApiKey() ? 'A key is currently saved in this browser.' : '';
    document.getElementById('usdaKeyStatus').className = 'off-search-status';
    renderToddlerOptionLists();
    document.getElementById('settingsModal').style.display = 'flex';
  }

  function hideSettingsModal() {
    document.getElementById('settingsModal').style.display = 'none';
  }

  function handleSaveUsdaKey() {
    const value = document.getElementById('usdaApiKeyInput').value.trim();
    const status = document.getElementById('usdaKeyStatus');
    if (!value) { status.textContent = 'Please paste a key before saving.'; status.className = 'off-search-status off-search-status-warn'; return; }
    localStorage.setItem(USDA_KEY_STORAGE_KEY, value);
    status.textContent = 'API key saved to this browser\'s localStorage.';
    status.className = 'off-search-status off-search-status-ok';
  }

  function handleClearUsdaKey() {
    localStorage.removeItem(USDA_KEY_STORAGE_KEY);
    document.getElementById('usdaApiKeyInput').value = '';
    const status = document.getElementById('usdaKeyStatus');
    status.textContent = 'API key cleared.';
    status.className = 'off-search-status';
  }

  // ---------- Settings (toddler lunch fruit/vegetable option lists) ----------
  // Renders the current fruit/vegetable option lists (with Remove buttons)
  // and populates the "add a new option" <select>s with every INGREDIENT_DB
  // entry not already in that list, so every option is guaranteed to
  // resolve correctly in grocery/nutrition calculations.
  function renderToddlerOptionLists() {
    const renderList = (listEl, options) => {
      listEl.innerHTML = options.map(name => `
        <li class="option-list-item">
          <span>${capitalize(name)}</span>
          <button type="button" class="btn btn-secondary btn-sm" data-remove-option="${name}" ${options.length <= 1 ? 'disabled title="At least one option must remain."' : ''}>Remove</button>
        </li>
      `).join('');
    };
    renderList(document.getElementById('fruitOptionsList'), TODDLER_FRUIT_OPTIONS);
    renderList(document.getElementById('vegOptionsList'), TODDLER_VEGETABLE_OPTIONS);

    const populateSelect = (selectEl, excludeList) => {
      const excluded = new Set(excludeList);
      const names = Object.keys(INGREDIENT_DB).filter(n => !excluded.has(n)).sort();
      selectEl.innerHTML = names.map(n => `<option value="${n}">${capitalize(n)}</option>`).join('');
    };
    populateSelect(document.getElementById('newFruitOptionSelect'), TODDLER_FRUIT_OPTIONS);
    populateSelect(document.getElementById('newVegOptionSelect'), TODDLER_VEGETABLE_OPTIONS);
  }

  // Removing an option that's currently selected for some day (or is the
  // catalog default) falls back to the first remaining option, so state
  // never references a now-deleted option.
  function reassignRemovedToddlerOption(field, defaultField, removedName, remainingOptions) {
    const fallback = remainingOptions[0];
    state.week.forEach(day => {
      if (day[field] === removedName) day[field] = fallback;
    });
    if (TODDLER_LUNCH_FIXED[defaultField] === removedName) {
      TODDLER_LUNCH_FIXED[defaultField] = fallback;
    }
    saveState(state);
  }

  function handleAddToddlerFruitOption() {
    const value = document.getElementById('newFruitOptionSelect').value;
    if (!value || TODDLER_FRUIT_OPTIONS.includes(value)) return;
    TODDLER_FRUIT_OPTIONS.push(value);
    saveCustomToddlerFruitOptions(TODDLER_FRUIT_OPTIONS.slice());
    renderToddlerOptionLists();
    renderAll();
  }

  function handleRemoveToddlerFruitOption(name) {
    if (TODDLER_FRUIT_OPTIONS.length <= 1) return;
    const idx = TODDLER_FRUIT_OPTIONS.indexOf(name);
    if (idx < 0) return;
    TODDLER_FRUIT_OPTIONS.splice(idx, 1);
    reassignRemovedToddlerOption('toddlerFruit', 'defaultFruit', name, TODDLER_FRUIT_OPTIONS);
    saveCustomToddlerFruitOptions(TODDLER_FRUIT_OPTIONS.slice());
    renderToddlerOptionLists();
    renderAll();
  }

  function handleAddToddlerVegOption() {
    const value = document.getElementById('newVegOptionSelect').value;
    if (!value || TODDLER_VEGETABLE_OPTIONS.includes(value)) return;
    TODDLER_VEGETABLE_OPTIONS.push(value);
    saveCustomToddlerVegOptions(TODDLER_VEGETABLE_OPTIONS.slice());
    renderToddlerOptionLists();
    renderAll();
  }

  function handleRemoveToddlerVegOption(name) {
    if (TODDLER_VEGETABLE_OPTIONS.length <= 1) return;
    const idx = TODDLER_VEGETABLE_OPTIONS.indexOf(name);
    if (idx < 0) return;
    TODDLER_VEGETABLE_OPTIONS.splice(idx, 1);
    reassignRemovedToddlerOption('toddlerVegetable', 'defaultVegetable', name, TODDLER_VEGETABLE_OPTIONS);
    saveCustomToddlerVegOptions(TODDLER_VEGETABLE_OPTIONS.slice());
    renderToddlerOptionLists();
    renderAll();
  }

  function init() {
    document.getElementById('weekGrid').addEventListener('change', handleGridChange);
    document.getElementById('generatePlanBtn').addEventListener('click', handleGeneratePlan);
    document.getElementById('makeGranolaBatch').addEventListener('change', handleBatchCheckboxChange);
    document.getElementById('adultCountInput').addEventListener('change', handleHeadcountChange);
    document.getElementById('toddlerCountInput').addEventListener('change', handleHeadcountChange);
    document.getElementById('printGroceryBtn').addEventListener('click', () => window.print());
    document.getElementById('settingsBtn').addEventListener('click', showSettingsModal);
    document.getElementById('closeSettingsBtn').addEventListener('click', hideSettingsModal);
    document.getElementById('settingsModal').addEventListener('click', e => {
      if (e.target.id === 'settingsModal') hideSettingsModal();
    });
    document.getElementById('saveUsdaKeyBtn').addEventListener('click', handleSaveUsdaKey);
    document.getElementById('clearUsdaKeyBtn').addEventListener('click', handleClearUsdaKey);
    document.getElementById('addFruitOptionBtn').addEventListener('click', handleAddToddlerFruitOption);
    document.getElementById('addVegOptionBtn').addEventListener('click', handleAddToddlerVegOption);
    document.getElementById('fruitOptionsList').addEventListener('click', e => {
      const btn = e.target.closest('[data-remove-option]');
      if (btn) handleRemoveToddlerFruitOption(btn.dataset.removeOption);
    });
    document.getElementById('vegOptionsList').addEventListener('click', e => {
      const btn = e.target.closest('[data-remove-option]');
      if (btn) handleRemoveToddlerVegOption(btn.dataset.removeOption);
    });
    initRecipeBrowser();
    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
