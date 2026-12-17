/* Percentage Recipe Scaler — vanilla JS, no dependencies. */
(function () {
  "use strict";

  var STORAGE_KEY = "recipe-scaler-v1";
  var SEED_VERSION = 7;
  var SUGGESTED_CATEGORIES = ["Spice mixes", "Ferments", "Bread", "Sauces", "Prep", "Baking", "Purées"];
  var SEED_CATEGORIES = {
    "mushroom-spice-mix": "Spice mixes",
    "example-bread-dough": "Bread",
    "example-mushroom-garum": "Ferments",
    "miso-toffee-brown-butter-cookies": "Baking",
    "homemade-toffee-bits": "Baking"
  };

  function newId() {
    return "id-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e9).toString(36);
  }

  function trimNum(n) {
    if (!isFinite(n)) return "0";
    var rounded = Math.round(n * 1e6) / 1e6;
    if (Object.is(rounded, -0)) return "0";
    return String(rounded);
  }

  function parseNum(raw) {
    if (raw == null) return null;
    var cleaned = String(raw).replace(/%/g, "").replace(/,/g, "").trim();
    if (cleaned === "") return null;
    var n = Number(cleaned);
    return isFinite(n) ? n : null;
  }

  function percentOf(ing) {
    return parseNum(ing.percent) ?? 0;
  }

  function sumPercents(ings) {
    return ings.reduce(function (s, ing) { return s + percentOf(ing); }, 0);
  }

  function isOptional(ing) {
    return ing && ing.optional === true;
  }

  function categoryOf(recipe) {
    return recipe && typeof recipe.category === "string" ? recipe.category.trim() : "";
  }

  function mainList(ings) {
    return ings.filter(function (ing) { return !isOptional(ing); });
  }

  function optionalList(ings) {
    return ings.filter(function (ing) { return isOptional(ing); });
  }

  function sumMainPercents(ings) {
    return sumPercents(mainList(ings));
  }

  function formatPercent(value) {
    if (!isFinite(value)) return "—";
    var rounded = Math.round(value * 100) / 100;
    return trimNum(rounded) + "%";
  }

  /* Show enough decimals to be readable, but keep the exact stored value
     until the user edits the field. */
  function formatPercentField(value) {
    if (value == null || value === "") return "";
    var n = typeof value === "number" ? value : parseNum(value);
    if (n == null) return String(value);
    var two = Math.round(n * 100) / 100;
    if (Math.abs(n - two) < 1e-9) return trimNum(two);
    var four = Math.round(n * 10000) / 10000;
    if (Math.abs(n - four) < 1e-10) return trimNum(four);
    return trimNum(n);
  }

  function roundGrams(g) {
    if (!isFinite(g)) return 0;
    if (Math.abs(g) < 10) return Math.round(g * 10) / 10;
    return Math.round(g);
  }

  function formatGrams(g) {
    var rounded = roundGrams(g);
    if (Math.abs(rounded) < 10 && !Number.isInteger(rounded)) {
      return rounded.toFixed(1) + " g";
    }
    return rounded + " g";
  }

  function toGrams(amount, unit) {
    return unit === "kg" ? amount * 1000 : amount;
  }

  function lossFactor(lossPct) {
    if (!isFinite(lossPct) || lossPct <= 0) return 1;
    if (lossPct >= 100) return 1;
    return 1 / (1 - lossPct / 100);
  }

  function blankIngredient(isBase) {
    return { id: newId(), name: "", percent: isBase ? "100" : "", isBase: !!isBase, optional: false, grams: "" };
  }

  function blankRecipe() {
    return {
      id: newId(),
      name: "Untitled recipe",
      notes: "",
      source: "",
      category: "",
      mode: "total",
      ingredients: [blankIngredient(false)]
    };
  }

  /* Exact baker's / total percentages as fractions of 65 g so a 65 g yield
     reproduces 20 / 10 / 5 / 5 / 15 / 10 g. */
  var SPICE_TOTAL_G = 65;
  var SPICE_PARTS = [
    { id: "spice-mustard", name: "Yellow mustard seeds", grams: 20 },
    { id: "spice-coriander", name: "Coriander seeds", grams: 10 },
    { id: "spice-fennel", name: "Fennel seeds", grams: 5 },
    { id: "spice-thyme", name: "Dried arctic thyme", grams: 5 },
    { id: "spice-ceps", name: "Dried ceps", grams: 15 },
    { id: "spice-morels", name: "Dried morels", grams: 10 }
  ];

  function spiceMixRecipe() {
    return {
      id: "mushroom-spice-mix",
      name: "Mushroom Spice Mix",
      source: "Makes 65 g (cookbook p.127)",
      notes:
        "Toast the mustard, coriander, and fennel seeds in a dry skillet over medium heat until aromatic. Transfer the toasted spices to a spice grinder and let cool. Add the arctic thyme, ceps, and morels and grind to a powder. Reserve in an airtight container at room temperature.",
      category: "Spice mixes",
      mode: "total",
      defaultYieldGrams: SPICE_TOTAL_G,
      ingredients: SPICE_PARTS.map(function (p) {
        return {
          id: p.id,
          name: p.name,
          percent: (p.grams / SPICE_TOTAL_G) * 100,
          isBase: false
        };
      })
    };
  }

  function exampleBread() {
    return {
      id: "example-bread-dough",
      name: "Example: Basic bread dough",
      source: "",
      notes:
        "Example formula for a lean dough. Mix until smooth, bulk ferment until roughly doubled, shape, proof, and bake. Adjust water for your flour.",
      category: "Bread",
      mode: "bakers",
      defaultYieldGrams: 1000,
      ingredients: [
        { id: "example-bread-flour", name: "Bread flour", percent: "100", isBase: true },
        { id: "example-bread-water", name: "Water", percent: "68", isBase: false },
        { id: "example-bread-salt", name: "Fine salt", percent: "2", isBase: false },
        { id: "example-bread-yeast", name: "Instant dry yeast", percent: "1", isBase: false }
      ]
    };
  }

  function exampleGarum() {
    return {
      id: "example-mushroom-garum",
      name: "Example: Mushroom koji garum",
      source: "",
      notes:
        "Example starting point for a mushroom koji garum, not a tested lab formula. Mix until even, pack into a jar, and ferment at your usual temperature and time. Strain when the flavour is where you want it, and keep to the salt level and hygiene you already trust for garums.",
      category: "Ferments",
      mode: "total",
      defaultYieldGrams: 1000,
      ingredients: [
        { id: "example-garum-mushrooms", name: "Mushrooms", percent: "38", isBase: false },
        { id: "example-garum-koji", name: "Rice koji", percent: "38", isBase: false },
        { id: "example-garum-salt", name: "Fine sea salt", percent: "12", isBase: false },
        { id: "example-garum-water", name: "Water", percent: "12", isBase: false }
      ]
    };
  }


  function misoToffeeCookiesRecipe() {
    var COOKIE_TOTAL_G = 1360;
    var parts = [
      { id: "cookies-brown-butter", name: "Browned butter", grams: 190 },
      { id: "cookies-cream", name: "Crème fraîche or heavy cream", grams: 45 },
      { id: "cookies-brown-sugar", name: "Light brown sugar", grams: 165 },
      { id: "cookies-sugar", name: "Granulated sugar", grams: 150 },
      { id: "cookies-eggs", name: "Eggs", grams: 100 },
      { id: "cookies-vanilla", name: "Vanilla bean paste or extract", grams: 13 },
      { id: "cookies-salt", name: "Salt", grams: 2 },
      { id: "cookies-flour", name: "All-purpose flour", grams: 330 },
      { id: "cookies-soda", name: "Baking soda", grams: 2.5 },
      { id: "cookies-powder", name: "Baking powder", grams: 2.5 },
      { id: "cookies-chocolate", name: "Chopped chocolate", grams: 200 },
      { id: "cookies-toffee", name: "Miso toffee", grams: 160 },
      { id: "cookies-flaky-salt", name: "Flaky sea salt", grams: 2, optional: true }
    ];
    return {
      id: "miso-toffee-brown-butter-cookies",
      name: "Miso Toffee Brown Butter Chocolate Chip Cookies",
      category: "Baking",
      source: "Makes 16 cookies, about 80–85 g each (1360 g dough). https://www.okonomikitchen.com/miso-toffee-brown-butter-chocolate-chip-cookies/",
      notes:
        "Make the Homemade Toffee Bits recipe first (scale it to 160 g). For the miso version used in these cookies, replace the salt in that recipe with 2 tbsp white miso paste, mixed in off the heat with the vanilla. That toffee recipe is a larger, salt-based formula, different from the 57 g butter / 105 g sugar / 30–40 g miso batch originally written on this cookie page. Brown 226 g butter until deep amber (you should have about 190 g left), then add crème fraîche or cream to bring the total to 235 g and let it cool. Whisk in the sugars, then the eggs, vanilla, and salt. Fold in the flour, baking soda, and baking powder until a few streaks of flour remain, then fold in the chocolate and chopped toffee. You can hold back a little of both for the tops. Scoop 16 portions of about 80–85 g, chill overnight, then bake at 175°C for 10–12 minutes and finish at 190°C for 2–3 minutes, until the edges are crisp and the centres just set. Cool briefly on the tray, then sprinkle with flaky salt if you like. Vanilla in the dough was given as 1 tbsp and converted at 13 g; cream as 45 ml, taken as 45 g. The flaky salt is a suggested topping, about 2 g for the batch, not a weight from the recipe. Source: Lisa Kitahara, Okonomi Kitchen.",
      mode: "total",
      defaultYieldGrams: COOKIE_TOTAL_G,
      ingredients: parts.map(function (p) {
        return {
          id: p.id,
          name: p.name,
          grams: String(p.grams),
          percent: (p.grams / COOKIE_TOTAL_G) * 100,
          isBase: false,
          optional: p.optional === true
        };
      })
    };
  }


  function homemadeToffeeBitsRecipe() {
    var TOFFEE_TOTAL_G = 317;
    var parts = [
      { id: "toffee-butter", name: "Salted butter", grams: 114 },
      { id: "toffee-brown-sugar", name: "Light brown sugar", grams: 200 },
      { id: "toffee-salt", name: "Fine salt", grams: 3 },
      { id: "toffee-vanilla", name: "Vanilla bean paste", grams: 2, optional: true }
    ];
    return {
      id: "homemade-toffee-bits",
      name: "Homemade Toffee Bits",
      category: "Baking",
      source: "About 317 g as mixed; finished weight will be a little less after cooking. https://www.okonomikitchen.com/toffee-bits/",
      notes:
        "Melt the butter, then add the brown sugar and salt and whisk until combined. Cook, stirring often, until a candy thermometer reads 149–152°C for classic crunchy bits (a little lower for a less brittle texture, or up to 154°C for extra-hard toffee). If the mixture separates, take it off the heat and whisk it back together, then continue. Take it off the heat, stir in the vanilla if you are using it, pour it onto a lined tray, and let it cool until hard. Chop or crush into small bits. For miso toffee, replace the salt with 2 tbsp white miso paste (or 1 1/2 tbsp light soy sauce) and mix it in with the vanilla off the heat. This is a larger, salt-based formula than the 57 g unsalted butter, 105 g light brown sugar and 30–40 g miso batch written on the Miso Toffee Brown Butter Chocolate Chip Cookies page; to make that cookie dough, use the miso variation and scale this recipe to 160 g. Fine salt was given as 1/2 tsp and converted at 6 g per teaspoon (3 g). Optional vanilla was given as 1/2 tsp and converted at 4 g per teaspoon (2 g). The recipe also works with a dairy-free butter that lists refined coconut oil first. Source: Lisa Kitahara, Okonomi Kitchen.",
      mode: "total",
      defaultYieldGrams: TOFFEE_TOTAL_G,
      ingredients: parts.map(function (p) {
        return {
          id: p.id,
          name: p.name,
          grams: String(p.grams),
          percent: (p.grams / TOFFEE_TOTAL_G) * 100,
          isBase: false,
          optional: p.optional === true
        };
      })
    };
  }


  function gramsSeedRecipe(spec) {
    var parts = spec.parts;
    var total = parts.reduce(function (sum, part) {
      return part.optional || !(part.grams > 0) ? sum : sum + part.grams;
    }, 0);
    return {
      id: spec.id,
      name: spec.name,
      category: spec.category,
      source: spec.source,
      notes: spec.notes,
      mode: "total",
      entry: "grams",
      defaultYieldGrams: total > 0 ? total : undefined,
      ingredients: parts.map(function (part) {
        var grams = part.grams > 0 ? part.grams : 0;
        return {
          id: part.id,
          name: part.name,
          grams: grams > 0 ? String(grams) : "",
          percent: total > 0 && grams > 0 ? (grams / total) * 100 : "",
          isBase: false,
          optional: part.optional === true
        };
      })
    };
  }

  function celeriacPureeRecipe() {
    return gramsSeedRecipe({
      id: "fallow-celeriac-puree",
      name: "Celeriac Purée",
      category: "Purées",
      source: "Fallow, The 4 Purees Every Chef Should Know. https://youtu.be/qal3bbhiG88",
      notes:
        "Trim the rough outer skin and julienne the celeriac. Brown the butter in a large pan over high heat, add the celeriac, and cook on medium heat for at least 2 hours, stirring often, until soft and the moisture has evaporated. Toast the coriander seeds and peppercorns, then crush them. Heat the milk and cream to 80°C, add the thyme and spices, and infuse for 1 hour. The description lists smoked water as optional, with no amount. Strain and set the infusion aside. Add half the infused milk to the celeriac and reheat gently. Blend on speed 8 for 3–5 minutes, gradually adding the remaining milk until the purée is silky and pipeable. Season with salt to taste. Milk was given as 1.6 L and cream as 400 ml, both taken as the same number of grams. Source: Fallow.",
      parts: [
        { id: "celeriac-celeriac", name: "Celeriac, julienned", grams: 1800 },
        { id: "celeriac-milk", name: "Whole milk", grams: 1600 },
        { id: "celeriac-butter", name: "Butter", grams: 400 },
        { id: "celeriac-cream", name: "Double cream", grams: 400 },
        { id: "celeriac-thyme", name: "Thyme", grams: 60 },
        { id: "celeriac-coriander", name: "Toasted coriander seeds", grams: 30 },
        { id: "celeriac-pepper", name: "Black peppercorns", grams: 8 }
      ]
    });
  }

  function carrotPureeRecipe() {
    return gramsSeedRecipe({
      id: "fallow-carrot-puree",
      name: "Carrot Purée",
      category: "Purées",
      source: "Fallow, The 4 Purees Every Chef Should Know. https://youtu.be/qal3bbhiG88",
      notes:
        "The description gives no weights for the carrots, water, butter or salt, so those rows show 0 g. Add your own weights in edit mode before scaling. Slice the carrots about ¼ inch thick. Combine the carrots, water, butter and salt in a saucepan, bring to a boil, then reduce to low, cover, and cook for 20 minutes until tender. Lift the carrots out with a slotted spoon and blend with ½ cup cooking liquid and 1 tbsp lemon juice. Add more cooking liquid as needed, then season with salt and adjust the lemon juice. ½ cup cooking liquid is taken as 120 g, and 1 tbsp lemon juice as 15 g. Source: Fallow.",
      parts: [
        { id: "carrot-carrots", name: "Carrots, sliced ¼ inch thick" },
        { id: "carrot-water", name: "Water, to cover" },
        { id: "carrot-butter", name: "Butter" },
        { id: "carrot-salt", name: "Salt" },
        { id: "carrot-liquid", name: "Cooking liquid", grams: 120 },
        { id: "carrot-lemon", name: "Lemon juice", grams: 15 }
      ]
    });
  }

  function courgettePureeRecipe() {
    return gramsSeedRecipe({
      id: "fallow-courgette-skin-herb-puree",
      name: "Courgette Skin and Herb Purée",
      category: "Purées",
      source: "Fallow, The 4 Purees Every Chef Should Know. https://youtu.be/qal3bbhiG88",
      notes:
        "Trim the courgettes and keep only the green skin. Heat the oil, add the chopped skin, and cook on high for 5–10 minutes. Strip the thick basil stems and chop the rest. Add the basil, chives, salt and confit garlic, and sweat for 5 more minutes. Blend on speed 8 for 3 minutes, adding up to 50 ml water if needed. Season to taste and chill quickly over ice. To serve, mix 1 kg purée with 500 g ricotta, and keep some plain purée for vegan use. Basil was given as 2 × 50 g bunches, so 100 g. Source: Fallow.",
      parts: [
        { id: "courgette-oil", name: "Extra virgin rapeseed oil", grams: 60 },
        { id: "courgette-skin", name: "Courgette skin only", grams: 600 },
        { id: "courgette-basil", name: "Basil", grams: 100 },
        { id: "courgette-chives", name: "Chives", grams: 50 },
        { id: "courgette-salt", name: "Salt", grams: 10 },
        { id: "courgette-garlic", name: "Confit garlic", grams: 20 },
        { id: "courgette-water", name: "Water, if needed", grams: 50, optional: true }
      ]
    });
  }

  function cauliflowerPureeRecipe() {
    return gramsSeedRecipe({
      id: "fallow-cauliflower-puree",
      name: "Cauliflower Purée",
      category: "Purées",
      source: "Fallow, The 4 Purees Every Chef Should Know. https://youtu.be/qal3bbhiG88",
      notes:
        "Heat the butter and oil in a large pan over high heat, add the thinly sliced cauliflower, and cover with a cartouche. Sweat for 20 minutes, then remove the cartouche and keep cooking until deeply golden and very soft. Add the cream, parmesan and vinegar, simmer, then take it off the heat. Blend on speed 8 for 5 minutes, adding milk as needed until the purée is silky and spoonable and holds a quenelle. Season to taste. The milk is for blending and has no amount in the description, so it is not in the formula. Source: Fallow.",
      parts: [
        { id: "cauliflower-butter", name: "Butter", grams: 250 },
        { id: "cauliflower-oil", name: "Vegetable oil", grams: 10 },
        { id: "cauliflower-cauliflower", name: "Cauliflower, thinly sliced", grams: 4000 },
        { id: "cauliflower-cream", name: "Cream", grams: 500 },
        { id: "cauliflower-vinegar", name: "Cabernet sauvignon vinegar", grams: 50 },
        { id: "cauliflower-parmesan", name: "Grated parmesan", grams: 500 }
      ]
    });
  }

  function lemonThymePateDeFruitRecipe() {
    return gramsSeedRecipe({
      id: "jules-lemon-thyme-pate-de-fruit",
      name: "Lemon Thyme Pâte de Fruit",
      category: "Baking",
      source: "Serves 100 dishes. Jules Cooking. https://julescooking.com/?recipes=lemon-thyme-pate-de-fruit",
      notes:
        "Lemon thyme pâte de fruit: zest the lemon for 5 g of lemon zest and set it aside. Mix the 500 g water with the 10 g lemon thyme and bring it to a boil. Mix the 50 g sugar with the pectin jaune beforehand to prevent lumps. Add the pectin sugar to the boiling water, mix well, and boil for 3 minutes. In 2 or 3 parts add the 310 g sugar together with the glucose syrup, and heat to 108°C (226°F), stirring every now and then. Grease a metal tray with baking spray, and dissolve the 3 g citric acid in the 20 g water. At temperature, add the lemon zest and the citric acid water, bring to a boil once more, and take it off the heat. Pass through a fine sieve onto the tray, tap to level, and cool at room temperature. Lemon thyme sugar: blend the 4 g lemon thyme leaves with the first 50 g sugar and the 2 g citric acid for a couple of seconds, add the other 50 g sugar and blitz 3 more times. Once set, coat both sides of the pâte de fruit in the lemon thyme sugar, then cut into strips and cubes, coating again. The ingredient list gives 1 lemon, and the method says to zest it for 5 g of lemon zest, so the zest is entered as 5 g. The two sugar additions and the two coating sugars are kept as separate rows, as on the page. The total includes the lemon thyme sugar coating. Source: Jules Cooking.",
      parts: [
        { id: "lemon-thyme-pdf-zest", name: "Lemon zest (from 1 lemon)", grams: 5 },
        { id: "lemon-thyme-pdf-water", name: "Water", grams: 500 },
        { id: "lemon-thyme-pdf-thyme", name: "Lemon thyme", grams: 10 },
        { id: "lemon-thyme-pdf-sugar-pectin", name: "Sugar (for the pectin)", grams: 50 },
        { id: "lemon-thyme-pdf-pectin", name: "Pectin jaune", grams: 14 },
        { id: "lemon-thyme-pdf-sugar", name: "Sugar", grams: 310 },
        { id: "lemon-thyme-pdf-glucose", name: "Glucose syrup", grams: 100 },
        { id: "lemon-thyme-pdf-citric", name: "Citric acid", grams: 3 },
        { id: "lemon-thyme-pdf-citric-water", name: "Water (for the citric acid)", grams: 20 },
        { id: "lemon-thyme-sugar-leaves", name: "Lemon thyme sugar: lemon thyme leaves", grams: 4 },
        { id: "lemon-thyme-sugar-sugar-1", name: "Lemon thyme sugar: sugar (first part)", grams: 50 },
        { id: "lemon-thyme-sugar-sugar-2", name: "Lemon thyme sugar: sugar (second part)", grams: 50 },
        { id: "lemon-thyme-sugar-citric", name: "Lemon thyme sugar: citric acid", grams: 2 }
      ]
    });
  }

  function blackberryPateDeFruitRecipe() {
    return gramsSeedRecipe({
      id: "jules-blackberry-pate-de-fruit",
      name: "Blackberry Pâte de Fruit",
      category: "Baking",
      source: "Makes 30 pâte de fruits. Jules Cooking. https://julescooking.com/?recipes=blackberry-pate-de-fruit",
      notes:
        "Blackberry broth: mix the 500 g frozen blackberries with the 40 g sugar and the 4 g salt, cover with wrap, and cook on a double boiler for 4 hours. Drain on a paper-lined sieve for a couple of hours. Dry the blackberry trimmings at 60°C if you want them for powders or ice cream. Blackberry pâte de fruit: bring the 250 g blackberry broth to a boil. Mix the 25 g sugar with the pectin, stir it into the boiling broth, and boil for 2 minutes. Slowly add the 155 g sugar and the glucose syrup, and heat to 108°C (226°F). Stir in the white wine vinegar and boil once more. Pour onto a heated, oiled metal tray, spread, blowtorch away any bubbles, and let it set out of the fridge. The broth rows are the full broth batch, and the page does not say how much broth it yields, so they are marked optional and are not counted in the pâte de fruit total. Scale them separately if needed. The page lists 7 g pectin without naming the type. Source: Jules Cooking.",
      parts: [
        { id: "blackberry-pdf-broth", name: "Blackberry broth", grams: 250 },
        { id: "blackberry-pdf-sugar-pectin", name: "Sugar (for the pectin)", grams: 25 },
        { id: "blackberry-pdf-pectin", name: "Pectin", grams: 7 },
        { id: "blackberry-pdf-sugar", name: "Sugar", grams: 155 },
        { id: "blackberry-pdf-glucose", name: "Glucose syrup", grams: 50 },
        { id: "blackberry-pdf-vinegar", name: "White wine vinegar", grams: 5 },
        { id: "blackberry-broth-blackberries", name: "Broth batch: frozen blackberries", grams: 500, optional: true },
        { id: "blackberry-broth-sugar", name: "Broth batch: sugar", grams: 40, optional: true },
        { id: "blackberry-broth-salt", name: "Broth batch: salt", grams: 4, optional: true }
      ]
    });
  }

  function seedRecipes() {
    return [spiceMixRecipe(), exampleBread(), exampleGarum(), misoToffeeCookiesRecipe(), homemadeToffeeBitsRecipe(), celeriacPureeRecipe(), carrotPureeRecipe(), courgettePureeRecipe(), cauliflowerPureeRecipe(), lemonThymePateDeFruitRecipe(), blackberryPateDeFruitRecipe()];
  }

  function usedIngredients(recipe) {
    return recipe.ingredients.filter(function (ing) {
      return String(ing.name || "").trim() !== "" || percentOf(ing) !== 0;
    });
  }

  /* ---------- units: cups, spoons, ml, L, pieces -> grams ----------
     Volume standard: 1 US cup = 240 ml, 1 tbsp = 15 ml, 1 tsp = 5 ml.
     gPerCup values below are grams per 240 ml cup. */
  var CUP_ML = 240;
  var UNITS = {
    g: { kind: "mass", label: "g" },
    kg: { kind: "mass", label: "kg" },
    cup: { kind: "volume", ml: 240, one: "cup", many: "cups" },
    tbsp: { kind: "volume", ml: 15, one: "tbsp", many: "tbsp" },
    tsp: { kind: "volume", ml: 5, one: "tsp", many: "tsp" },
    ml: { kind: "volume", ml: 1, one: "ml", many: "ml" },
    L: { kind: "volume", ml: 1000, one: "L", many: "L" },
    each: { kind: "count", one: "pc", many: "pcs" }
  };
  var UNIT_ORDER = ["g", "kg", "cup", "tbsp", "tsp", "ml", "L", "each"];

  /* Ordered: first matching entry wins, so specific names come before generic ones. */
  var VOLUME_TABLE = [
    { key: "bread flour", label: "bread flour", gPerCup: 127, aliases: ["bread flour", "strong flour", "strong white flour", "strong bread flour"] },
    { key: "all-purpose flour", label: "all-purpose flour", gPerCup: 120, aliases: ["all purpose flour", "all-purpose flour", "plain flour", "ap flour", "flour"] },
    { key: "dark brown sugar", label: "dark brown sugar, packed", gPerCup: 220, aliases: ["dark brown sugar", "dark muscovado", "muscovado"] },
    { key: "light brown sugar", label: "light brown sugar, packed", gPerCup: 220, aliases: ["light brown sugar", "brown sugar", "soft brown sugar", "light muscovado"] },
    { key: "icing sugar", label: "icing sugar", gPerCup: 120, aliases: ["icing sugar", "powdered sugar", "confectioners sugar", "confectioner's sugar", "confectioners' sugar"] },
    { key: "granulated sugar", label: "granulated sugar", gPerCup: 200, aliases: ["granulated sugar", "caster sugar", "castor sugar", "white sugar", "sugar"] },
    { key: "butter", label: "butter", gPerCup: 227, aliases: ["butter", "unsalted butter", "salted butter"] },
    { key: "water", label: "water", gPerCup: 240, aliases: ["water"] },
    { key: "milk", label: "milk", gPerCup: 240, aliases: ["milk", "whole milk", "full cream milk", "full-cream milk"] },
    { key: "cream", label: "cream", gPerCup: 240, aliases: ["cream", "heavy cream", "double cream", "whipping cream", "thickened cream", "single cream"] },
    { key: "oil", label: "oil", gPerCup: 218, aliases: ["oil", "olive oil", "vegetable oil", "canola oil", "rapeseed oil", "sunflower oil", "neutral oil", "grapeseed oil", "coconut oil"] },
    { key: "honey", label: "honey", gPerCup: 340, aliases: ["honey"] },
    { key: "cocoa powder", label: "cocoa powder", gPerCup: 85, aliases: ["cocoa powder", "cocoa", "cacao powder", "unsweetened cocoa"] },
    { key: "kosher salt", label: "kosher salt (Diamond Crystal)", gPerCup: 145, aliases: ["kosher salt", "diamond crystal"] },
    { key: "fine salt", label: "fine salt", gPerCup: 290, aliases: ["fine salt", "table salt", "fine sea salt", "salt", "sea salt"] },
    { key: "rolled oats", label: "rolled oats", gPerCup: 90, aliases: ["rolled oats", "oats", "porridge oats", "old fashioned oats", "old-fashioned oats"] },
    { key: "rice", label: "uncooked rice", gPerCup: 185, aliases: ["rice", "white rice", "jasmine rice", "long grain rice", "short grain rice", "sushi rice", "uncooked rice"] },
    { key: "chocolate chips", label: "chocolate chips", gPerCup: 170, aliases: ["chocolate chips", "choc chips", "chocolate chips semi sweet", "semi sweet chocolate chips"] },
    { key: "miso", label: "miso paste", gPerCup: 275, aliases: ["miso", "miso paste", "white miso", "red miso", "shiro miso", "aka miso"] },
    { key: "soy sauce", label: "soy sauce", gPerCup: 255, aliases: ["soy sauce", "soya sauce", "shoyu", "light soy sauce", "dark soy sauce", "tamari"] }
  ];

  var PIECE_TABLE = [
    { key: "egg yolk", label: "egg yolk", gEach: 18, aliases: ["egg yolk", "egg yolks", "yolk", "yolks"] },
    { key: "egg white", label: "egg white", gEach: 33, aliases: ["egg white", "egg whites", "white", "whites"] },
    { key: "egg", label: "large egg, without shell", gEach: 50, aliases: ["egg", "eggs", "large egg", "large eggs", "whole egg", "whole eggs"] },
    { key: "garlic clove", label: "garlic clove", gEach: 5, aliases: ["garlic", "garlic clove", "garlic cloves", "clove of garlic", "cloves of garlic"] },
    { key: "lemon", label: "lemon", gEach: 60, aliases: ["lemon", "lemons"] },
    { key: "lime", label: "lime", gEach: 45, aliases: ["lime", "limes"] },
    { key: "shallot", label: "shallot", gEach: 30, aliases: ["shallot", "shallots", "eschalot", "eschalots"] },
    { key: "onion", label: "medium onion", gEach: 150, aliases: ["onion", "onions", "brown onion", "yellow onion"] }
  ];

  function normalizeName(name) {
    return String(name || "")
      .toLowerCase()
      .replace(/[(),.:;]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function singularize(word) {
    if (/ies$/.test(word)) return word.slice(0, -3) + "y";
    if (/(ches|shes|xes)$/.test(word)) return word.slice(0, -2);
    if (/[^s]s$/.test(word)) return word.slice(0, -1);
    return word;
  }

  function nameHasAlias(norm, alias) {
    var a = normalizeName(alias);
    if (!a) return false;
    var hay = " " + norm + " ";
    if (hay.indexOf(" " + a + " ") !== -1) return true;
    var sing = norm.split(" ").map(singularize).join(" ");
    return (" " + sing + " ").indexOf(" " + a + " ") !== -1;
  }

  function lookupTable(name, unit) {
    var kind = UNITS[unit] && UNITS[unit].kind;
    var table = kind === "count" ? PIECE_TABLE : kind === "volume" ? VOLUME_TABLE : null;
    if (!table) return null;
    var norm = normalizeName(name);
    if (!norm) return null;
    for (var i = 0; i < table.length; i++) {
      var entry = table[i];
      for (var j = 0; j < entry.aliases.length; j++) {
        if (nameHasAlias(norm, entry.aliases[j])) return entry;
      }
    }
    return null;
  }

  function memoryKey(name, unit) {
    var kind = UNITS[unit] && UNITS[unit].kind;
    var norm = normalizeName(name);
    if (!norm || (kind !== "volume" && kind !== "count")) return "";
    return kind + ":" + norm;
  }

  /* Accepts 2, 1.5, 1,5, 1/2, 1 1/2, 1½, ½. Returns null if not a number. */
  function parseAmount(raw) {
    if (raw == null) return null;
    if (typeof raw === "number") return isFinite(raw) ? raw : null;
    var s = String(raw).trim();
    if (!s) return null;
    var fracChars = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8" };
    s = s.replace(/[½⅓⅔¼¾⅛⅜⅝⅞]/g, function (ch, idx) {
      var prev = s.charAt(idx - 1);
      return (/\d/.test(prev) ? " " : "") + fracChars[ch];
    }).replace(/,/g, ".").trim();
    var m = s.match(/^(\d+(?:\.\d+)?)\s+(\d+)\s*\/\s*(\d+)$/);
    if (m) {
      var d = Number(m[3]);
      return d ? Number(m[1]) + Number(m[2]) / d : null;
    }
    m = s.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (m) {
      var den = Number(m[2]);
      return den ? Number(m[1]) / den : null;
    }
    if (/^\d*\.?\d+$/.test(s)) return Number(s);
    return null;
  }

  function unitOf(ing) {
    var u = ing && typeof ing.unit === "string" ? ing.unit : "g";
    if (u === "l") u = "L";
    return UNITS[u] ? u : "g";
  }

  function isOriginalUnit(ing) {
    return unitOf(ing) !== "g";
  }

  /* Grams for one of this unit, from memory first, then the built-in table. */
  function gramsPerUnit(name, unit, memory) {
    var def = UNITS[unit];
    if (!def) return null;
    if (def.kind === "mass") return { per: unit === "kg" ? 1000 : 1, source: "mass", label: unit };
    var key = memoryKey(name, unit);
    if (memory && key && typeof memory[key] === "number" && memory[key] > 0) {
      /* Volume memory is stored as grams per ml, so it works for cups, spoons, ml and L. */
      var memPer = def.kind === "count" ? memory[key] : memory[key] * def.ml;
      return { per: memPer, source: "memory", label: "remembered" };
    }
    var hit = lookupTable(name, unit);
    if (!hit) return null;
    if (def.kind === "count") return { per: hit.gEach, source: "table", label: hit.label };
    return { per: (hit.gPerCup / CUP_ML) * def.ml, source: "table", label: hit.label };
  }

  function roundConv(g) {
    return Math.round(g * 100) / 100;
  }

  /* Recompute an ingredient's grams from its amount and unit, unless the
     gram weight was overridden by hand. */
  function convertIngredient(ing, memory) {
    var unit = unitOf(ing);
    if (unit === "g") return ing;
    if (ing.gramsOverride) return ing;
    var amount = parseAmount(ing.amount);
    var per = gramsPerUnit(ing.name, unit, memory);
    if (amount == null && !String(ing.amount || "").trim() && gramsOf(ing) > 0) {
      /* Just switched from grams and no amount typed yet: keep the weight. */
      return Object.assign({}, ing, { convSource: per ? per.source : "" });
    }
    if (!(amount > 0) || !per) {
      return Object.assign({}, ing, { grams: "", convSource: per ? per.source : "" });
    }
    return Object.assign({}, ing, { grams: trimNum(roundConv(amount * per.per)), convSource: per.source });
  }

  function convertRecipe(recipe, memory) {
    return Object.assign({}, recipe, {
      ingredients: recipe.ingredients.map(function (i) { return convertIngredient(i, memory); })
    });
  }

  var NICE_FRACTIONS = [[1 / 8, "⅛"], [1 / 4, "¼"], [1 / 3, "⅓"], [3 / 8, "⅜"], [1 / 2, "½"], [5 / 8, "⅝"], [2 / 3, "⅔"], [3 / 4, "¾"], [7 / 8, "⅞"]];

  function formatAmount(n) {
    if (!isFinite(n) || n <= 0) return "";
    var whole = Math.floor(n + 1e-9);
    var rest = n - whole;
    if (rest < 0.01) return String(whole);
    for (var i = 0; i < NICE_FRACTIONS.length; i++) {
      if (Math.abs(rest - NICE_FRACTIONS[i][0]) < 0.015) {
        return (whole ? whole + " " : "") + NICE_FRACTIONS[i][1];
      }
    }
    return trimNum(Math.round(n * 100) / 100);
  }

  /* Scaled original measure, e.g. "1 ½ cups". The scale ratio comes from the
     scaled grams over the entered grams, so overrides, batches and loss all apply. */
  function scaledMeasure(ing, scaledGrams) {
    var unit = unitOf(ing);
    if (unit === "g") return "";
    var amount = parseAmount(ing.amount);
    var base = gramsOf(ing);
    if (!(amount > 0) || !(base > 0) || !(scaledGrams > 0)) return "";
    var def = UNITS[unit];
    var scaled = amount * (scaledGrams / base);
    var shownUnit = unit;
    if (unit === "ml" && scaled >= 1000) { scaled = scaled / 1000; shownUnit = "L"; }
    if (unit === "L" && scaled < 1) { scaled = scaled * 1000; shownUnit = "ml"; }
    def = UNITS[shownUnit];
    var text;
    if (def.kind === "volume" && (shownUnit === "ml" || shownUnit === "L")) {
      text = trimNum(Math.round(scaled * 10) / 10);
    } else if (def.kind === "count" && Math.abs(scaled - Math.round(scaled)) > 0.05 && Math.abs(scaled * 2 - Math.round(scaled * 2)) > 0.05) {
      text = trimNum(Math.round(scaled * 100) / 100);
    } else {
      text = formatAmount(scaled);
    }
    if (!text) return "";
    var plural = Math.abs(scaled - 1) > 0.001 && !(def.kind === "volume" && scaled < 1);
    return text + " " + (plural ? def.many : def.one);
  }

  function gramsOf(ing) {
    var n = parseNum(ing.grams);
    return n != null && n > 0 ? n : 0;
  }

  /* Gram entry: derive exact percentages from the weights typed in.
     Optional ingredients are a share of the required batch, not part of it. */
  function applyGrams(recipe) {
    var ings = recipe.ingredients;
    var mainTotal = mainList(ings).reduce(function (s, i) { return s + gramsOf(i); }, 0);
    if (!(mainTotal > 0)) return recipe;
    if (recipe.mode === "bakers") {
      var base = ings.find(function (i) { return i.isBase && !isOptional(i) && gramsOf(i) > 0; }) ||
        ings.find(function (i) { return !isOptional(i) && gramsOf(i) > 0; });
      if (!base) return recipe;
      var baseG = gramsOf(base);
      return Object.assign({}, recipe, {
        defaultYieldGrams: mainTotal,
        ingredients: ings.map(function (i) {
          return Object.assign({}, i, {
            isBase: i.id === base.id,
            optional: i.id === base.id ? false : !!i.optional,
            percent: (gramsOf(i) / baseG) * 100
          });
        })
      });
    }
    return Object.assign({}, recipe, {
      defaultYieldGrams: mainTotal,
      ingredients: ings.map(function (i) {
        return Object.assign({}, i, { isBase: false, percent: (gramsOf(i) / mainTotal) * 100 });
      })
    });
  }

  /* Switching to gram entry with no weights stored: fill them from the
     percentages at the recipe's usual yield, without changing the %. */
  function fillGramsFromPercents(recipe) {
    if (recipe.ingredients.some(function (i) { return gramsOf(i) > 0; })) return recipe;
    var target = recipe.defaultYieldGrams > 0 ? recipe.defaultYieldGrams : 1000;
    var out = scaleRecipe(recipe, { scaleMode: "yield", yieldAmount: target, yieldUnit: "g", batches: 1, lossPct: 0 });
    var byId = {};
    out.rows.forEach(function (r) { byId[r.id] = r.grams; });
    return Object.assign({}, recipe, {
      ingredients: recipe.ingredients.map(function (i) {
        var g = byId[i.id];
        return Object.assign({}, i, { grams: g > 0 ? trimNum(Math.round(g * 10) / 10) : "" });
      })
    });
  }

  function setBase(recipe, baseId) {
    var base = recipe.ingredients.find(function (ing) { return ing.id === baseId; });
    var basePct = base ? percentOf(base) : 0;
    return Object.assign({}, recipe, {
      ingredients: recipe.ingredients.map(function (ing) {
        return Object.assign({}, ing, {
          isBase: ing.id === baseId,
          percent: base && basePct > 0 ? trimNum((percentOf(ing) / basePct) * 100) : ing.percent
        });
      })
    });
  }

  function convertMode(recipe, next) {
    if (recipe.mode === next) return recipe;
    if (next === "total") {
      var sum = sumMainPercents(recipe.ingredients);
      return Object.assign({}, recipe, {
        mode: next,
        ingredients: recipe.ingredients.map(function (ing) {
          return Object.assign({}, ing, {
            isBase: false,
            percent: sum > 0 ? trimNum((percentOf(ing) / sum) * 100) : ing.percent
          });
        })
      });
    }
    var currentBase =
      recipe.ingredients.find(function (ing) { return ing.isBase && !isOptional(ing); }) ||
      recipe.ingredients.find(function (ing) { return !isOptional(ing) && percentOf(ing) === 100; }) ||
      recipe.ingredients.find(function (ing) { return !isOptional(ing); }) ||
      recipe.ingredients[0];
    var basePct = currentBase ? percentOf(currentBase) : 0;
    return Object.assign({}, recipe, {
      mode: next,
      ingredients: recipe.ingredients.map(function (ing) {
        return Object.assign({}, ing, {
          isBase: currentBase ? ing.id === currentBase.id : false,
          percent: currentBase && basePct > 0 ? trimNum((percentOf(ing) / basePct) * 100) : ing.percent
        });
      })
    });
  }

  function removeIngredient(recipe, id) {
    if (recipe.ingredients.length <= 1) return recipe;
    var remaining = recipe.ingredients.filter(function (ing) { return ing.id !== id; });
    var lostBase =
      recipe.mode === "bakers" &&
      (recipe.ingredients.some(function (ing) { return ing.id === id && ing.isBase; }) ||
        !remaining.some(function (ing) { return ing.isBase; }));
    if (lostBase) {
      var nextBase = remaining.find(function (ing) { return !isOptional(ing); }) || remaining[0];
      if (nextBase) return setBase(Object.assign({}, recipe, { ingredients: remaining }), nextBase.id);
    }
    return Object.assign({}, recipe, { ingredients: remaining });
  }

  function scaleRecipe(recipe, opts) {
    var ingredients = usedIngredients(recipe);
    if (ingredients.length === 0) {
      return { rows: [], error: "Add at least one ingredient with a name or a percentage." };
    }
    var batches = opts.batches > 0 ? opts.batches : 1;
    var factor = batches * lossFactor(opts.lossPct);

    if (opts.scaleMode === "yield") {
      var target = toGrams(opts.yieldAmount, opts.yieldUnit);
      if (!(target > 0)) return { rows: [], error: "Enter a yield greater than 0." };
      if (recipe.mode === "total") {
        return {
          error: null,
          rows: ingredients.map(function (ing) {
            return {
              id: ing.id,
              name: String(ing.name || "").trim() || "Untitled",
              percent: percentOf(ing),
              grams: target * (percentOf(ing) / 100) * factor,
              isBase: !!ing.isBase,
              optional: isOptional(ing)
            };
          })
        };
      }
      var sum = sumMainPercents(ingredients);
      if (!(sum > 0)) return { rows: [], error: "Add at least one required ingredient with a percentage greater than 0." };
      var baseWeight = target / (sum / 100);
      return {
        error: null,
        rows: ingredients.map(function (ing) {
          return {
            id: ing.id,
            name: String(ing.name || "").trim() || "Untitled",
            percent: percentOf(ing),
            grams: baseWeight * (percentOf(ing) / 100) * factor,
            isBase: !!ing.isBase,
            optional: isOptional(ing)
          };
        })
      };
    }

    var anchor = ingredients.find(function (ing) { return ing.id === opts.anchorId; });
    var anchorPct = anchor ? percentOf(anchor) : 0;
    var anchorGrams = toGrams(opts.anchorAmount, opts.anchorUnit);
    if (!anchor) return { rows: [], error: "Choose an ingredient to scale from." };
    if (!(anchorPct > 0)) {
      return { rows: [], error: "The ingredient you scale from needs a percentage greater than 0." };
    }
    if (!(anchorGrams > 0)) return { rows: [], error: "Enter a weight greater than 0." };
    return {
      error: null,
      rows: ingredients.map(function (ing) {
        return {
          id: ing.id,
          name: String(ing.name || "").trim() || "Untitled",
          percent: percentOf(ing),
          grams: anchorGrams * (percentOf(ing) / anchorPct) * factor,
          isBase: !!ing.isBase,
          optional: isOptional(ing)
        };
      })
    };
  }

  function isRecord(value) {
    return value && typeof value === "object" && !Array.isArray(value);
  }

  function parseIngredient(value, index) {
    if (!isRecord(value)) return null;
    var percent;
    if (typeof value.percent === "number" && isFinite(value.percent)) percent = value.percent;
    else if (typeof value.percent === "string") percent = value.percent;
    else percent = "";
    var id = typeof value.id === "string" && value.id ? value.id : "ing-" + index + "-" + newId();
    var out = {
      id: id,
      name: typeof value.name === "string" ? value.name : "",
      percent: percent,
      isBase: value.isBase === true,
      optional: value.optional === true,
      grams: typeof value.grams === "string" || typeof value.grams === "number" ? String(value.grams) : ""
    };
    var unit = typeof value.unit === "string" ? (value.unit === "l" ? "L" : value.unit) : "g";
    if (UNITS[unit] && unit !== "g") {
      out.unit = unit;
      out.amount = typeof value.amount === "string" || typeof value.amount === "number" ? String(value.amount) : "";
      out.gramsOverride = value.gramsOverride === true;
    }
    return out;
  }

  function parseRecipe(value, index) {
    if (!isRecord(value)) return null;
    var mode = value.mode === "bakers" ? "bakers" : "total";
    var rawIngs = Array.isArray(value.ingredients) ? value.ingredients : [];
    var ingredients = rawIngs.map(parseIngredient).filter(Boolean);
    if (ingredients.length === 0) ingredients.push(blankIngredient(mode === "bakers"));
    if (mode === "bakers" && !ingredients.some(function (ing) { return ing.isBase; })) {
      ingredients[0] = Object.assign({}, ingredients[0], { isBase: true });
    }
    var recipe = {
      id: typeof value.id === "string" && value.id ? value.id : "recipe-" + index + "-" + newId(),
      name: typeof value.name === "string" ? value.name : "Untitled recipe",
      notes: typeof value.notes === "string" ? value.notes : "",
      source: typeof value.source === "string" ? value.source : "",
      category: typeof value.category === "string" ? value.category : "",
      mode: mode,
      entry: value.entry === "grams" ? "grams" : "percent",
      ingredients: ingredients
    };
    if (typeof value.defaultYieldGrams === "number" && isFinite(value.defaultYieldGrams)) {
      recipe.defaultYieldGrams = value.defaultYieldGrams;
    }
    return recipe;
  }

  function ensureUniqueIds(recipes) {
    var seen = new Set();
    return recipes.map(function (recipe) {
      var id = seen.has(recipe.id) ? newId() : recipe.id;
      seen.add(id);
      var ingSeen = new Set();
      var ingredients = recipe.ingredients.map(function (ing) {
        var ingId = ingSeen.has(ing.id) ? newId() : ing.id;
        ingSeen.add(ingId);
        return ingId === ing.id ? ing : Object.assign({}, ing, { id: ingId });
      });
      return Object.assign({}, recipe, { id: id, ingredients: ingredients });
    });
  }

  function cleanMeasures(value) {
    var out = {};
    if (!isRecord(value)) return out;
    Object.keys(value).forEach(function (k) {
      var n = typeof value[k] === "number" ? value[k] : parseNum(value[k]);
      if (/^(volume|count):.+/.test(k) && n != null && n > 0) out[k] = n;
    });
    return out;
  }

  function parseBackup(raw) {
    try {
      var data = typeof raw === "string" ? JSON.parse(raw) : raw;
      var list = Array.isArray(data)
        ? data
        : isRecord(data) && Array.isArray(data.recipes)
          ? data.recipes
          : null;
      if (!list) return null;
      var recipes = ensureUniqueIds(list.map(parseRecipe).filter(Boolean));
      if (recipes.length === 0) return null;
      var selectedId = isRecord(data) && typeof data.selectedId === "string" ? data.selectedId : undefined;
      var seedVersion = isRecord(data) && typeof data.seedVersion === "number" ? data.seedVersion : 0;
      var measures = isRecord(data) && isRecord(data.measures) ? cleanMeasures(data.measures) : null;
      return { recipes: recipes, selectedId: selectedId, seedVersion: seedVersion, measures: measures };
    } catch (e) {
      return null;
    }
  }

  /* Add any new official seeds the user has not already received, without
     wiping or re-adding recipes they deleted after that seed version. */
  function applySeedMigration(recipes, fromVersion) {
    var next = recipes.slice();
    var version = typeof fromVersion === "number" ? fromVersion : 0;
    if (version < 2) {
      var spice = spiceMixRecipe();
      var exists = next.some(function (r) { return r.id === spice.id; });
      if (!exists) next.unshift(spice);
    }
    if (version < 3) {
      next = next.map(function (r) {
        var cat = SEED_CATEGORIES[r.id];
        if (cat && !categoryOf(r)) return Object.assign({}, r, { category: cat });
        return r;
      });
    }
    if (version < 4) {
      var cookies = misoToffeeCookiesRecipe();
      if (!next.some(function (r) { return r.id === cookies.id; })) next.push(cookies);
    }
    if (version < 5) {
      var toffee = homemadeToffeeBitsRecipe();
      if (!next.some(function (r) { return r.id === toffee.id; })) next.push(toffee);
      next = next.map(function (r) {
        if (r.id !== "miso-toffee-brown-butter-cookies") return r;
        var official = misoToffeeCookiesRecipe();
        var notes = r.notes || "";
        if (notes.indexOf("Make the Homemade Toffee Bits recipe first") !== -1) return r;
        if (!notes || notes.indexOf("Make the miso toffee first") !== -1) {
          return Object.assign({}, r, { notes: official.notes });
        }
        return Object.assign({}, r, {
          notes: "Make the Homemade Toffee Bits recipe first (scale it to 160 g). " + notes
        });
      });
    }
    if (version < 6) {
      [celeriacPureeRecipe(), carrotPureeRecipe(), courgettePureeRecipe(), cauliflowerPureeRecipe()].forEach(function (puree) {
        if (!next.some(function (r) { return r.id === puree.id; })) next.push(puree);
      });
    }
    if (version < 7) {
      [lemonThymePateDeFruitRecipe(), blackberryPateDeFruitRecipe()].forEach(function (pate) {
        if (!next.some(function (r) { return r.id === pate.id; })) next.push(pate);
      });
    }
    return { recipes: next, seedVersion: SEED_VERSION };
  }

  function loadStore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        var seeds = seedRecipes();
        return { recipes: seeds, selectedId: seeds[0].id, seedVersion: SEED_VERSION, storageOk: true, measures: {} };
      }
      var parsed = parseBackup(raw);
      if (!parsed) {
        var fresh = seedRecipes();
        return { recipes: fresh, selectedId: fresh[0].id, seedVersion: SEED_VERSION, storageOk: true };
      }
      var migrated = applySeedMigration(parsed.recipes, parsed.seedVersion);
      var selectedId =
        parsed.selectedId && migrated.recipes.some(function (r) { return r.id === parsed.selectedId; })
          ? parsed.selectedId
          : migrated.recipes[0].id;
      return {
        recipes: migrated.recipes,
        selectedId: selectedId,
        seedVersion: migrated.seedVersion,
        storageOk: true,
        measures: parsed.measures || {}
      };
    } catch (e) {
      var fallback = seedRecipes();
      return { recipes: fallback, selectedId: fallback[0].id, seedVersion: SEED_VERSION, storageOk: false };
    }
  }

  function defaultYieldFor(recipe) {
    if (recipe && typeof recipe.defaultYieldGrams === "number" && recipe.defaultYieldGrams > 0) {
      return String(recipe.defaultYieldGrams);
    }
    return "1000";
  }

  /* ---------- app state & UI (skipped in Node tests) ---------- */
  if (typeof document === "undefined") {
    globalThis.RecipeScaler = {
      SEED_VERSION: SEED_VERSION,
      STORAGE_KEY: STORAGE_KEY,
      spiceMixRecipe: spiceMixRecipe,
      misoToffeeCookiesRecipe: misoToffeeCookiesRecipe,
      homemadeToffeeBitsRecipe: homemadeToffeeBitsRecipe,
      seedRecipes: seedRecipes,
      parseBackup: parseBackup,
      applySeedMigration: applySeedMigration,
      scaleRecipe: scaleRecipe,
      roundGrams: roundGrams,
      formatGrams: formatGrams,
      formatPercent: formatPercent,
      convertMode: convertMode,
      setBase: setBase,
      isOptional: isOptional,
      mainList: mainList,
      sumMainPercents: sumMainPercents,
      applyGrams: applyGrams,
      fillGramsFromPercents: fillGramsFromPercents,
      parseAmount: parseAmount,
      gramsPerUnit: gramsPerUnit,
      convertIngredient: convertIngredient,
      scaledMeasure: scaledMeasure,
      lookupTable: lookupTable,
      memoryKey: memoryKey,
      VOLUME_TABLE: VOLUME_TABLE,
      PIECE_TABLE: PIECE_TABLE,
      parseRecipe: parseRecipe,
      SPICE_TOTAL_G: SPICE_TOTAL_G,
      SPICE_PARTS: SPICE_PARTS
    };
    return;
  }

  var boot = loadStore();
  var state = {
    recipes: boot.recipes,
    selectedId: boot.selectedId,
    seedVersion: boot.seedVersion,
    storageOk: boot.storageOk,
    measures: boot.measures || {},
    categoryFilter: "__all__",
    scaleMode: "yield",
    yieldAmount: defaultYieldFor(boot.recipes.find(function (r) { return r.id === boot.selectedId; }) || boot.recipes[0]),
    yieldUnit: "g",
    anchorId: "",
    anchorAmount: "1000",
    anchorUnit: "g",
    batches: "1",
    loss: "0",
    editing: false
  };

  function current() {
    return state.recipes.find(function (r) { return r.id === state.selectedId; }) || state.recipes[0];
  }

  function persist() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 1,
          seedVersion: state.seedVersion,
          recipes: state.recipes,
          selectedId: state.selectedId,
          measures: state.measures || {}
        })
      );
      state.storageOk = true;
    } catch (e) {
      state.storageOk = false;
    }
  }

  function updateSelected(patch) {
    state.recipes = state.recipes.map(function (r) {
      return r.id === state.selectedId ? patch(r) : r;
    });
    persist();
    render();
  }

  function chooseRecipe(id) {
    state.selectedId = id;
    state.editing = false;
    var recipe = state.recipes.find(function (r) { return r.id === id; });
    if (recipe) {
      if (recipe.defaultYieldGrams) state.yieldAmount = defaultYieldFor(recipe);
      var base = recipe.ingredients.find(function (i) { return i.isBase; }) || recipe.ingredients[0];
      if (base) state.anchorId = base.id;
    }
    persist();
    render();
  }

  function el(id) { return document.getElementById(id); }

  function setSeg(containerId, value) {
    var root = el(containerId);
    if (!root) return;
    Array.prototype.forEach.call(root.querySelectorAll("button"), function (btn) {
      btn.classList.toggle("on", btn.getAttribute("data-v") === value);
    });
  }

  function knownCategories() {
    var seen = {};
    var list = [];
    function add(name) {
      var trimmed = (name || "").trim();
      if (!trimmed) return;
      var key = trimmed.toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      list.push(trimmed);
    }
    SUGGESTED_CATEGORIES.forEach(add);
    state.recipes.forEach(function (r) { add(categoryOf(r)); });
    return list;
  }

  function recipesInFilter(recipes) {
    var filter = state.categoryFilter;
    if (filter === "__all__") return recipes;
    if (filter === "__none__") return recipes.filter(function (r) { return !categoryOf(r); });
    return recipes.filter(function (r) { return categoryOf(r).toLowerCase() === String(filter).toLowerCase(); });
  }

  function groupRecipes(recipes) {
    var groups = [];
    var index = {};
    recipes.forEach(function (r) {
      var cat = categoryOf(r) || "Uncategorised";
      var key = cat.toLowerCase();
      if (!index[key]) {
        index[key] = { name: cat, recipes: [] };
        groups.push(index[key]);
      }
      index[key].recipes.push(r);
    });
    groups.sort(function (a, b) {
      if (a.name === "Uncategorised") return 1;
      if (b.name === "Uncategorised") return -1;
      return a.name.localeCompare(b.name);
    });
    return groups;
  }

  function renderCategoryFilter() {
    var filter = el("categoryFilter");
    var used = [];
    var seen = {};
    state.recipes.forEach(function (r) {
      var cat = categoryOf(r);
      if (!cat) return;
      var key = cat.toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      used.push(cat);
    });
    used.sort(function (a, b) { return a.localeCompare(b); });
    var hasUncategorised = state.recipes.some(function (r) { return !categoryOf(r); });
    var html = '<option value="__all__">All recipes</option>';
    used.forEach(function (cat) {
      html += '<option value="' + escapeAttr(cat) + '">' + escapeHtml(cat) + "</option>";
    });
    if (hasUncategorised) html += '<option value="__none__">Uncategorised</option>';
    if (filter.innerHTML !== html) filter.innerHTML = html;
    if (![].some.call(filter.options, function (o) { return o.value === state.categoryFilter; })) {
      state.categoryFilter = "__all__";
    }
    filter.value = state.categoryFilter;

    var list = el("categoryList");
    if (list) {
      list.innerHTML = knownCategories().map(function (c) {
        return '<option value="' + escapeAttr(c) + '"></option>';
      }).join("");
    }
  }

  function renderSelects() {
    var sel = el("recipeSelect");
    var visible = recipesInFilter(state.recipes);
    if (!visible.length && state.recipes.length) {
      state.categoryFilter = "__all__";
      visible = state.recipes;
    }
    if (visible.length && !visible.some(function (r) { return r.id === state.selectedId; })) {
      state.selectedId = visible[0].id;
      var switched = current();
      if (switched && switched.defaultYieldGrams) state.yieldAmount = defaultYieldFor(switched);
    }
    var showGroups = state.categoryFilter === "__all__";
    var html = "";
    if (showGroups) {
      groupRecipes(visible).forEach(function (group) {
        html += '<optgroup label="' + escapeAttr(group.name) + '">';
        group.recipes.forEach(function (r) {
          var name = (r.name || "").trim() || "Untitled recipe";
          html += '<option value="' + escapeAttr(r.id) + '"' + (r.id === state.selectedId ? " selected" : "") + ">" + escapeHtml(name) + "</option>";
        });
        html += "</optgroup>";
      });
    } else {
      html = visible.map(function (r) {
        var name = (r.name || "").trim() || "Untitled recipe";
        return '<option value="' + escapeAttr(r.id) + '"' + (r.id === state.selectedId ? " selected" : "") + ">" + escapeHtml(name) + "</option>";
      }).join("");
    }
    if (sel.innerHTML !== html) sel.innerHTML = html;
    if (visible.length) sel.value = state.selectedId;

    var recipe = current();
    if (!recipe) return;
    renderCategoryFilter();

    var used = usedIngredients(recipe).filter(function (i) { return String(i.name || "").trim(); });
    var anchor = el("anchorSelect");
    var ahtml = used.map(function (i) {
      var label = i.name.trim() + (isOptional(i) ? " (optional)" : "");
      return '<option value="' + escapeAttr(i.id) + '">' + escapeHtml(label) + "</option>";
    }).join("");
    if (anchor.innerHTML !== ahtml) anchor.innerHTML = ahtml;
    if (!state.anchorId || !used.some(function (i) { return i.id === state.anchorId; })) {
      var base = used.find(function (i) { return i.isBase; }) || used[0];
      if (base) state.anchorId = base.id;
    }
    if (state.anchorId) anchor.value = state.anchorId;
  }

  function unitWord(unit, amount) {
    var def = UNITS[unit];
    if (unit === "each") return Math.abs((amount || 0) - 1) < 1e-9 ? "piece" : "pieces";
    if (def.kind === "volume") return Math.abs((amount || 0) - 1) > 1e-9 && amount > 1 ? def.many : def.one;
    return def.label;
  }

  function conversionHtml(ing) {
    var unit = unitOf(ing);
    var amount = parseAmount(ing.amount);
    var grams = gramsOf(ing);
    var per = gramsPerUnit(ing.name, unit, state.measures);
    var hint = "";
    var needsInput = false;
    if (unit === "kg") {
      hint = "1 kg = 1000 g";
    } else if (ing.gramsOverride && grams > 0) {
      hint = "Your weight" + (amount > 0 ? " for " + escapeHtml(String(ing.amount).trim()) + " " + unitWord(unit, amount) : "");
      var tableOnly = unit === "kg" ? null : gramsPerUnit(ing.name, unit, null);
      if (tableOnly) hint += ' · <button type="button" class="link" data-ing="' + escapeAttr(ing.id) + '" data-field="resetconv">Use table (' + escapeHtml(formatConv(amount > 0 ? amount * tableOnly.per : tableOnly.per)) + ")</button>";
      else hint += ' · <button type="button" class="link" data-ing="' + escapeAttr(ing.id) + '" data-field="resetconv">Forget</button>';
    } else if (per && amount > 0) {
      hint = escapeHtml(formatConv(per.per)) + " per " + unitWord(unit, 1) + (per.source === "memory" ? ", remembered" : " (" + escapeHtml(per.label) + ")");
    } else if (per) {
      hint = "Enter an amount";
    } else if (String(ing.amount || "").trim() && amount == null) {
      hint = "Amount not understood. Try 1, 1/2 or 1 1/2.";
    } else {
      needsInput = !(grams > 0);
      hint = "Not in the table" + (String(ing.name || "").trim() ? " for “" + escapeHtml(ing.name.trim()) + "”" : "") + ". Enter the gram weight" + (amount > 0 ? " for " + escapeHtml(String(ing.amount).trim()) + " " + unitWord(unit, amount) : "") + "; it will be remembered.";
    }
    var pct = grams > 0 ? formatPercent(percentOf(ing)) : "—";
    return (
      '<label class="convg' + (needsInput ? " need" : "") + '"><span>=</span>' +
        '<input data-ing="' + escapeAttr(ing.id) + '" data-field="convgrams" inputmode="decimal" placeholder="grams" value="' + escapeAttr(ing.grams || "") + '" aria-label="Weight in grams">' +
        "<span>g</span></label>" +
      '<span class="pv">' + escapeHtml(pct) + "</span>" +
      '<span class="convhint' + (needsInput ? " need" : "") + '">' + hint + "</span>"
    );
  }

  function formatConv(g) {
    if (!isFinite(g)) return "";
    var r = Math.round(g * 10) / 10;
    return trimNum(r) + " g";
  }

  function renderFormula() {
    var recipe = current();
    if (!recipe) return;
    var name = el("recipeName");
    var source = el("recipeSource");
    var notes = el("recipeNotes");
    var catField = el("recipeCategory");
    if (document.activeElement !== name) name.value = recipe.name || "";
    if (document.activeElement !== source) source.value = recipe.source || "";
    if (document.activeElement !== notes) notes.value = recipe.notes || "";
    if (document.activeElement !== catField) catField.value = recipe.category || "";
    setSeg("pctMode", recipe.mode);
    var gramsEntry = recipe.entry === "grams";
    setSeg("entryMode", gramsEntry ? "grams" : "percent");
    var gMain = mainList(recipe.ingredients).reduce(function (s, i) { return s + gramsOf(i); }, 0);
    var gOpt = optionalList(recipe.ingredients).reduce(function (s, i) { return s + gramsOf(i); }, 0);
    el("gramsNote").textContent = gramsEntry
      ? "Type each amount in grams, or pick a unit such as cups, tbsp, tsp, ml, L or pcs and the app converts it to grams. The % is worked out from the grams. Original yield (required ingredients): " + formatGrams(gMain) + (gMain > 0 ? ", used as the default yield when you open this recipe." : ".") + (gOpt > 0 ? " Optional extras: " + formatGrams(gOpt) + "." : "")
      : "";

    var sum = sumMainPercents(recipe.ingredients);
    var optSum = sumPercents(optionalList(recipe.ingredients));
    var baseIng = recipe.ingredients.find(function (i) { return i.isBase && !isOptional(i); }) ||
      recipe.ingredients.find(function (i) { return i.isBase; });
    if (recipe.mode === "total") {
      el("modeNote").textContent = "Required ingredients should add to 100% of the batch. Optional ingredients are a percentage of that batch, on top." +
        (optSum > 0 ? " Optional extras currently add " + formatPercent(optSum) + "." : "");
    } else {
      var line = "Each percentage is relative to the base ingredient, which is 100%. Required baker's percentages currently add to " + formatPercent(sum) + ".";
      if (baseIng && baseIng.name && baseIng.name.trim()) line += " The base is " + baseIng.name.trim() + ".";
      if (optSum > 0) line += " Optional extras add " + formatPercent(optSum) + " on top.";
      el("modeNote").textContent = line;
    }

    var totalOff = recipe.mode === "total" && Math.abs(sum - 100) > 0.05;
    var baseOff = recipe.mode === "bakers" && baseIng && Math.abs(percentOf(baseIng) - 100) > 0.05;
    var warn = el("warn");
    if (totalOff) {
      warn.hidden = false;
      warn.textContent = "Required percentages should add to 100%. They currently add to " + formatPercent(sum) + ". You can still scale; weights follow the percentages as written.";
    } else if (baseOff) {
      warn.hidden = false;
      warn.textContent = "The base should be 100%. " + ((baseIng && baseIng.name.trim()) || "The base ingredient") + " is set to " + formatPercent(percentOf(baseIng)) + ".";
    } else {
      warn.hidden = true;
      warn.textContent = "";
    }

    var box = el("ings");
    var active = document.activeElement;
    var activeId = active && active.getAttribute && active.getAttribute("data-field");
    var activeIng = active && active.getAttribute && active.getAttribute("data-ing");
    var selStart = active && typeof active.selectionStart === "number" ? active.selectionStart : null;
    var selEnd = active && typeof active.selectionEnd === "number" ? active.selectionEnd : null;

    box.innerHTML = recipe.ingredients.map(function (ing) {
      var unit = unitOf(ing);
      var flags = '<div class="flags"><label><input type="checkbox" data-ing="' + escapeAttr(ing.id) + '" data-field="optional"' + (isOptional(ing) ? " checked" : "") + "> Optional</label>";
      if (recipe.mode === "bakers") {
        flags += '<label><input type="checkbox" data-ing="' + escapeAttr(ing.id) + '" data-field="base"' + (ing.isBase ? " checked" : "") + (isOptional(ing) ? " disabled" : "") + "> Base (100%)</label>";
      }
      flags += "</div>";
      var body;
      if (!gramsEntry) {
        body =
          '<input data-ing="' + escapeAttr(ing.id) + '" data-field="percent" inputmode="decimal" placeholder="%" value="' + escapeAttr(formatPercentField(ing.percent)) + '" aria-label="Percent">' +
          '<button type="button" data-ing="' + escapeAttr(ing.id) + '" data-field="remove"' + (recipe.ingredients.length <= 1 ? " disabled" : "") + ">Remove</button>";
      } else {
        var unitSel = '<select data-ing="' + escapeAttr(ing.id) + '" data-field="unit" aria-label="Unit">' +
          UNIT_ORDER.map(function (u) {
            return '<option value="' + u + '"' + (u === unit ? " selected" : "") + ">" + (u === "each" ? "pcs" : u) + "</option>";
          }).join("") + "</select>";
        if (unit === "g") {
          body =
            '<input data-ing="' + escapeAttr(ing.id) + '" data-field="grams" inputmode="decimal" placeholder="g" value="' + escapeAttr(ing.grams || "") + '" aria-label="Grams">' +
            unitSel +
            '<span class="pv">' + (gramsOf(ing) > 0 ? escapeHtml(formatPercent(percentOf(ing))) : "—") + "</span>" +
            '<button type="button" data-ing="' + escapeAttr(ing.id) + '" data-field="remove"' + (recipe.ingredients.length <= 1 ? " disabled" : "") + ">Remove</button>";
        } else {
          body =
            '<input data-ing="' + escapeAttr(ing.id) + '" data-field="amount" inputmode="text" placeholder="e.g. 1 1/2" value="' + escapeAttr(ing.amount || "") + '" aria-label="Amount">' +
            unitSel +
            '<button type="button" data-ing="' + escapeAttr(ing.id) + '" data-field="remove"' + (recipe.ingredients.length <= 1 ? " disabled" : "") + ">Remove</button>" +
            '<div class="conv">' + conversionHtml(ing) + "</div>";
        }
      }
      return (
        '<div class="ing' + (gramsEntry ? " g" : "") + (gramsEntry && unit !== "g" ? " u" : "") + '">' +
          '<input data-ing="' + escapeAttr(ing.id) + '" data-field="name" placeholder="Ingredient" value="' + escapeAttr(ing.name || "") + '" aria-label="Ingredient name">' +
          body +
          flags +
        "</div>"
      );
    }).join("");

    if (activeIng && activeId && (activeId === "name" || activeId === "percent" || activeId === "grams" || activeId === "amount" || activeId === "convgrams")) {
      var again = box.querySelector('[data-ing="' + cssEscape(activeIng) + '"][data-field="' + cssEscape(activeId) + '"]');
      if (again) {
        again.focus();
        if (selStart != null) {
          try { again.setSelectionRange(selStart, selEnd); } catch (e) { /* ignore */ }
        }
      }
    }
  }

  function renderScale() {
    var recipe = current();
    setSeg("scaleMode", state.scaleMode);
    el("yieldBox").hidden = state.scaleMode !== "yield";
    el("anchorBox").hidden = state.scaleMode !== "anchor";
    if (document.activeElement !== el("yieldAmount")) el("yieldAmount").value = state.yieldAmount;
    if (document.activeElement !== el("anchorAmount")) el("anchorAmount").value = state.anchorAmount;
    if (document.activeElement !== el("batches")) el("batches").value = state.batches;
    if (document.activeElement !== el("loss")) el("loss").value = state.loss;
    el("yieldUnit").value = state.yieldUnit;
    el("anchorUnit").value = state.anchorUnit;

    var scaled = scaleRecipe(recipe, {
      scaleMode: state.scaleMode,
      yieldAmount: parseNum(state.yieldAmount) ?? 0,
      yieldUnit: state.yieldUnit,
      anchorId: state.anchorId,
      anchorAmount: parseNum(state.anchorAmount) ?? 0,
      anchorUnit: state.anchorUnit,
      batches: parseNum(state.batches) ?? 1,
      lossPct: parseNum(state.loss) ?? 0
    });

    var note = el("scaleNote");
    var tbody = el("out").querySelector("tbody");
    if (scaled.error) {
      note.textContent = scaled.error;
      tbody.innerHTML = "";
      return;
    }

    var mainRows = scaled.rows.filter(function (r) { return !r.optional; });
    var optRows = scaled.rows.filter(function (r) { return r.optional; });
    var roundedMain = mainRows.reduce(function (s, r) { return s + roundGrams(r.grams); }, 0);
    var roundedOpt = optRows.reduce(function (s, r) { return s + roundGrams(r.grams); }, 0);
    var roundedTotal = roundedMain + roundedOpt;
    var exactTotal = scaled.rows.reduce(function (s, r) { return s + r.grams; }, 0);
    var bits = [];
    if (recipe.source) bits.push(recipe.source);
    var batchValue = parseNum(state.batches) ?? 1;
    var lossValue = parseNum(state.loss) ?? 0;
    if (batchValue > 0 && batchValue !== 1) bits.push(trimNum(batchValue) + " batches");
    if (lossValue > 0 && lossValue < 100) bits.push("a " + trimNum(lossValue) + "% loss buffer");
    if (Math.abs(roundedTotal - exactTotal) > 0.5) bits.push("exact total before rounding is " + formatGrams(exactTotal));
    var sum = mainRows.reduce(function (s, r) { return s + r.percent; }, 0);
    var optSum = optRows.reduce(function (s, r) { return s + r.percent; }, 0);
    if (recipe.mode === "total" && Math.abs(sum - 100) > 0.05) {
      bits.push("required percentages add to " + formatPercent(sum) + ", so the main total may not match the yield you entered");
    }
    note.textContent = bits.join(" · ");

    var ingById = {};
    recipe.ingredients.forEach(function (i) { ingById[i.id] = i; });
    function rowHtml(row) {
      var label = row.name;
      if (row.isBase) label += " (base)";
      if (row.optional) label += " (optional)";
      var ing = ingById[row.id];
      var measure = ing && recipe.entry === "grams" ? scaledMeasure(ing, row.grams) : "";
      return "<tr" + (row.optional ? " class=\"opt\"" : "") + "><td>" + escapeHtml(label) + "</td><td class=\"r\">" + escapeHtml(formatPercent(row.percent)) + "</td><td class=\"r\">" + escapeHtml(formatGrams(row.grams)) + (measure ? "<span class=\"meas\">" + escapeHtml(measure) + "</span>" : "") + "</td></tr>";
    }
    var rows = mainRows.map(rowHtml).join("");
    rows += "<tr class=\"sub" + (optRows.length ? "" : " total") + "\"><td>" + (optRows.length ? "Total" : "Total") + "</td><td class=\"r\">" + escapeHtml(formatPercent(sum)) + "</td><td class=\"r\">" + escapeHtml(formatGrams(roundedMain)) + "</td></tr>";
    if (optRows.length) {
      rows += "<tr class=\"head\"><td>Optional</td><td></td><td></td></tr>";
      rows += optRows.map(rowHtml).join("");
      rows += "<tr class=\"total\"><td>Total incl. optional</td><td class=\"r\"></td><td class=\"r\">" + escapeHtml(formatGrams(roundedTotal)) + "</td></tr>";
    }
    tbody.innerHTML = rows;
  }

  function renderMode() {
    var recipe = current() || {};
    var editing = !!state.editing;
    document.body.classList.toggle("editing", editing);
    el("readName").textContent = (recipe.name || "").trim() || "Untitled recipe";
    var cat = el("readCategory");
    cat.textContent = categoryOf(recipe) || "Uncategorised";
    el("readSource").textContent = recipe.source || "";
    var notes = String(recipe.notes || "").trim();
    el("readNotes").textContent = notes || "No method or notes yet. Tap Edit recipe to add them.";
    el("readNotes").classList.toggle("note", !notes);
    el("readNotesCard").hidden = false;
  }

  function setEditing(on) {
    state.editing = !!on;
    render();
    if (!on && document.activeElement && document.activeElement.blur) document.activeElement.blur();
    window.scrollTo(0, 0);
  }

  function renderBackup() {
    var json = JSON.stringify(
      { version: 1, seedVersion: state.seedVersion, recipes: state.recipes, selectedId: state.selectedId, measures: state.measures || {} },
      null,
      2
    );
    var box = el("exportBox");
    if (document.activeElement !== box) box.value = json;
    if (!el("importNote").dataset.keep) {
      el("importNote").textContent = state.storageOk
        ? "Recipes are saved in this browser on this device."
        : "This browser could not save recipes. Copy the backup above and paste it back when you return.";
    }
  }

  function render() {
    if (!current()) {
      var recipe = blankRecipe();
      state.recipes = [recipe];
      state.selectedId = recipe.id;
    }
    renderSelects();
    renderMode();
    renderFormula();
    renderScale();
    renderBackup();
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function escapeAttr(s) { return escapeHtml(s); }
  function cssEscape(s) {
    if (window.CSS && CSS.escape) return CSS.escape(s);
    return String(s).replace(/"/g, "\\\"");
  }

  function rememberMeasure(ing) {
    var unit = unitOf(ing);
    var key = memoryKey(ing.name, unit);
    var amount = parseAmount(ing.amount);
    var grams = gramsOf(ing);
    if (!key || !(amount > 0) || !(grams > 0)) return;
    var def = UNITS[unit];
    var per = def.kind === "count" ? grams / amount : grams / (amount * def.ml);
    if (per > 0) state.measures[key] = Math.round(per * 1e6) / 1e6;
  }

  function refreshAfterGrams() {
    var rr = current();
    if (rr && rr.defaultYieldGrams) state.yieldAmount = defaultYieldFor(rr);
    persist();
    render();
  }

  function mapIngredient(id, fn) {
    state.recipes = state.recipes.map(function (r) {
      if (r.id !== state.selectedId) return r;
      var next = Object.assign({}, r, {
        ingredients: r.ingredients.map(function (i) { return i.id === id ? fn(i) : i; })
      });
      return r.entry === "grams" ? applyGrams(next) : next;
    });
  }

  function handleUnitInput(id, field, value) {
    mapIngredient(id, function (ing) {
      if (field === "amount") {
        var changed = Object.assign({}, ing, { amount: value });
        if (ing.gramsOverride && unitOf(ing) !== "kg") {
          /* Keep the hand-entered weight in proportion to the new amount. */
          var oldA = parseAmount(ing.amount);
          var newA = parseAmount(value);
          var oldG = gramsOf(ing);
          if (oldA > 0 && newA > 0 && oldG > 0) {
            changed.grams = trimNum(roundConv(oldG * newA / oldA));
            return changed;
          }
          if (newA > 0 && oldG > 0 && !(oldA > 0)) {
            rememberMeasure(changed);
            return changed;
          }
        }
        return convertIngredient(changed, state.measures);
      }
      if (field === "convgrams") {
        var unit = unitOf(ing);
        if (unit === "kg") return Object.assign({}, ing, { grams: value });
        var next = Object.assign({}, ing, { grams: value, gramsOverride: String(value).trim() !== "" });
        if (next.gramsOverride) rememberMeasure(next);
        else next = convertIngredient(next, state.measures);
        return next;
      }
      /* name changed: re-convert unless the weight was typed by hand */
      var renamed = Object.assign({}, ing, { name: value });
      return isOriginalUnit(renamed) ? convertIngredient(renamed, state.measures) : renamed;
    });
    if (field === "name") {
      persist();
      render();
      return;
    }
    refreshAfterGrams();
  }

  function changeUnit(id, unit) {
    if (!UNITS[unit]) return;
    mapIngredient(id, function (ing) {
      var prev = unitOf(ing);
      if (unit === prev) return ing;
      if (unit === "g") {
        var copy = Object.assign({}, ing);
        delete copy.unit; delete copy.amount; delete copy.gramsOverride; delete copy.convSource;
        return copy;
      }
      var next = Object.assign({}, ing, { unit: unit });
      if (prev === "g") {
        /* Coming from grams: keep the gram weight, show it as the amount if grams. */
        next.amount = "";
        next.gramsOverride = false;
        return next;
      }
      /* Between units: keep the amount text and convert again from the table or memory. */
      next.gramsOverride = false;
      return convertIngredient(next, state.measures);
    });
    refreshAfterGrams();
  }

  function bind() {
    el("recipeSelect").addEventListener("change", function (e) { chooseRecipe(e.target.value); });
    el("categoryFilter").addEventListener("change", function (e) {
      state.categoryFilter = e.target.value;
      state.editing = false;
      render();
    });
    el("newRecipe").addEventListener("click", function () {
      var recipe = blankRecipe();
      state.recipes = state.recipes.concat([recipe]);
      state.selectedId = recipe.id;
      state.yieldAmount = "1000";
      if (recipe.ingredients[0]) state.anchorId = recipe.ingredients[0].id;
      state.categoryFilter = "__all__";
      state.editing = true;
      persist();
      render();
      window.scrollTo(0, 0);
    });
    el("editRecipe").addEventListener("click", function () { setEditing(true); });
    el("doneEdit").addEventListener("click", function () { setEditing(false); });
    el("doneEditTop").addEventListener("click", function () { setEditing(false); });
    el("deleteRecipe").addEventListener("click", function () {
      var recipe = current();
      var label = (recipe && recipe.name && recipe.name.trim()) || "this recipe";
      var msg = state.recipes.length > 1
        ? "Delete “" + label + "”? This cannot be undone on this device."
        : "Delete “" + label + "”? This is your only recipe, so it will be replaced with a blank one.";
      if (!window.confirm(msg)) return;
      state.editing = false;
      var remaining = state.recipes.filter(function (r) { return r.id !== state.selectedId; });
      if (remaining.length === 0) {
        var fresh = blankRecipe();
        state.recipes = [fresh];
        state.selectedId = fresh.id;
        state.yieldAmount = "1000";
        state.editing = true;
        if (fresh.ingredients[0]) state.anchorId = fresh.ingredients[0].id;
      } else {
        var index = state.recipes.findIndex(function (r) { return r.id === state.selectedId; });
        var next = remaining[Math.min(Math.max(index, 0), remaining.length - 1)] || remaining[0];
        state.recipes = remaining;
        chooseRecipe(next.id);
        return;
      }
      persist();
      render();
    });

    el("scaleMode").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-v]");
      if (!btn) return;
      state.scaleMode = btn.getAttribute("data-v");
      render();
    });
    el("yieldAmount").addEventListener("input", function (e) { state.yieldAmount = e.target.value; renderScale(); });
    el("anchorAmount").addEventListener("input", function (e) { state.anchorAmount = e.target.value; renderScale(); });
    el("batches").addEventListener("input", function (e) { state.batches = e.target.value; renderScale(); });
    el("loss").addEventListener("input", function (e) { state.loss = e.target.value; renderScale(); });
    el("yieldUnit").addEventListener("change", function (e) { state.yieldUnit = e.target.value; render(); });
    el("anchorUnit").addEventListener("change", function (e) { state.anchorUnit = e.target.value; render(); });
    el("anchorSelect").addEventListener("change", function (e) { state.anchorId = e.target.value; render(); });

    el("recipeName").addEventListener("input", function (e) {
      updateSelected(function (r) { return Object.assign({}, r, { name: e.target.value }); });
    });
    el("recipeCategory").addEventListener("input", function (e) {
      updateSelected(function (r) { return Object.assign({}, r, { category: e.target.value }); });
    });
    el("recipeSource").addEventListener("input", function (e) {
      updateSelected(function (r) { return Object.assign({}, r, { source: e.target.value }); });
    });
    el("recipeNotes").addEventListener("input", function (e) {
      updateSelected(function (r) { return Object.assign({}, r, { notes: e.target.value }); });
    });
    el("pctMode").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-v]");
      if (!btn) return;
      var next = btn.getAttribute("data-v");
      updateSelected(function (r) {
        if (r.entry === "grams") return applyGrams(Object.assign({}, r, { mode: next }));
        return convertMode(r, next);
      });
    });
    el("entryMode").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-v]");
      if (!btn) return;
      var next = btn.getAttribute("data-v");
      updateSelected(function (r) {
        if (next === "grams") return Object.assign({}, fillGramsFromPercents(r), { entry: "grams" });
        return Object.assign({}, r, { entry: "percent" });
      });
      var rec = current();
      if (rec && rec.defaultYieldGrams) { state.yieldAmount = defaultYieldFor(rec); render(); }
    });
    el("ings").addEventListener("input", function (e) {
      var t = e.target;
      var id = t.getAttribute("data-ing");
      var field = t.getAttribute("data-field");
      if (!id || (field !== "name" && field !== "percent" && field !== "grams" && field !== "amount" && field !== "convgrams")) return;
      var value = t.value;
      if (field === "amount" || field === "convgrams" || field === "name") {
        handleUnitInput(id, field, value);
        return;
      }
      state.recipes = state.recipes.map(function (r) {
        if (r.id !== state.selectedId) return r;
        return Object.assign({}, r, {
          ingredients: r.ingredients.map(function (ing) {
            if (ing.id !== id) return ing;
            var patch = {};
            patch[field] = value;
            return Object.assign({}, ing, patch);
          }).map(function (ing) {
            /* Typing a % directly makes stored grams stale. */
            return field === "percent" ? Object.assign({}, ing, { grams: "" }) : ing;
          })
        });
      });
      if (field === "grams") {
        state.recipes = state.recipes.map(function (r) { return r.id === state.selectedId ? applyGrams(r) : r; });
        var rr = current();
        if (rr.defaultYieldGrams) state.yieldAmount = defaultYieldFor(rr);
        persist();
        render();
        return;
      }
      persist();
      renderScale();
      renderSelects();
      renderBackup();
      var warnNeeds = true;
      if (warnNeeds) {
        var recipe = current();
        var sum = sumMainPercents(recipe.ingredients);
        var optSum = sumPercents(optionalList(recipe.ingredients));
        var totalOff = recipe.mode === "total" && Math.abs(sum - 100) > 0.05;
        var baseIng = recipe.ingredients.find(function (i) { return i.isBase && !isOptional(i); }) ||
          recipe.ingredients.find(function (i) { return i.isBase; });
        var baseOff = recipe.mode === "bakers" && baseIng && Math.abs(percentOf(baseIng) - 100) > 0.05;
        var warn = el("warn");
        if (totalOff) {
          warn.hidden = false;
          warn.textContent = "Required percentages should add to 100%. They currently add to " + formatPercent(sum) + ". You can still scale; weights follow the percentages as written.";
        } else if (baseOff) {
          warn.hidden = false;
          warn.textContent = "The base should be 100%. " + ((baseIng && baseIng.name.trim()) || "The base ingredient") + " is set to " + formatPercent(percentOf(baseIng)) + ".";
        } else {
          warn.hidden = true;
          warn.textContent = "";
        }
        if (recipe.mode === "total") {
          el("modeNote").textContent = "Required ingredients should add to 100% of the batch. Optional ingredients are a percentage of that batch, on top." +
            (optSum > 0 ? " Optional extras currently add " + formatPercent(optSum) + "." : "");
        } else {
          var line = "Each percentage is relative to the base ingredient, which is 100%. Required baker's percentages currently add to " + formatPercent(sum) + ".";
          if (baseIng && baseIng.name && baseIng.name.trim()) line += " The base is " + baseIng.name.trim() + ".";
          if (optSum > 0) line += " Optional extras add " + formatPercent(optSum) + " on top.";
          el("modeNote").textContent = line;
        }
      }
    });
    el("ings").addEventListener("change", function (e) {
      var t = e.target;
      var field = t.getAttribute("data-field");
      var id = t.getAttribute("data-ing");
      if (!id) return;
      if (field === "unit") {
        changeUnit(id, t.value);
        return;
      }
      if (field === "optional") {
        var on = t.checked;
        updateSelected(function (r) {
          var ingredients = r.ingredients.map(function (i) {
            if (i.id !== id) return i;
            return Object.assign({}, i, { optional: on, isBase: on ? false : i.isBase });
          });
          var next = Object.assign({}, r, { ingredients: ingredients });
          if (r.mode === "bakers" && on && r.ingredients.some(function (i) { return i.id === id && i.isBase; })) {
            var nextBase = ingredients.find(function (i) { return !isOptional(i); });
            if (nextBase) next = setBase(next, nextBase.id);
          }
          return r.entry === "grams" ? applyGrams(next) : next;
        });
        return;
      }
      if (field !== "base") return;
      if (t.checked) updateSelected(function (r) {
        var cleared = Object.assign({}, r, {
          ingredients: r.ingredients.map(function (i) {
            return Object.assign({}, i, { isBase: i.id === id, optional: i.id === id ? false : i.optional });
          })
        });
        if (r.entry === "grams") return applyGrams(cleared);
        return setBase(Object.assign({}, r, {
          ingredients: r.ingredients.map(function (i) {
            return i.id === id ? Object.assign({}, i, { optional: false }) : i;
          })
        }), id);
      });
    });
    el("ings").addEventListener("click", function (e) {
      var reset = e.target.closest("button[data-field=resetconv]");
      if (reset) {
        var rid = reset.getAttribute("data-ing");
        updateSelected(function (r) {
          var next = Object.assign({}, r, {
            ingredients: r.ingredients.map(function (i) {
              if (i.id !== rid) return i;
              var cleared = Object.assign({}, i, { gramsOverride: false });
              var key = memoryKey(i.name, unitOf(i));
              if (key && state.measures[key]) delete state.measures[key];
              return convertIngredient(cleared, state.measures);
            })
          });
          return applyGrams(next);
        });
        var rec2 = current();
        if (rec2 && rec2.defaultYieldGrams) { state.yieldAmount = defaultYieldFor(rec2); render(); }
        return;
      }
      var t = e.target.closest("button[data-field=remove]");
      if (!t) return;
      var id = t.getAttribute("data-ing");
      updateSelected(function (r) { var n = removeIngredient(r, id); return n.entry === "grams" ? applyGrams(n) : n; });
    });
    el("addIng").addEventListener("click", function () {
      updateSelected(function (r) {
        return Object.assign({}, r, { ingredients: r.ingredients.concat([blankIngredient(false)]) });
      });
    });

    el("copyExport").addEventListener("click", function () {
      var text = el("exportBox").value;
      var note = el("importNote");
      function ok() { note.dataset.keep = "1"; note.textContent = "Backup copied."; }
      function fail() { note.dataset.keep = "1"; note.textContent = "Copy failed. Select the text and copy it yourself."; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(ok, fail);
      } else {
        el("exportBox").select();
        try { document.execCommand("copy"); ok(); } catch (e) { fail(); }
      }
    });
    el("doImport").addEventListener("click", function () {
      var parsed = parseBackup(el("importBox").value);
      var note = el("importNote");
      note.dataset.keep = "1";
      if (!parsed) {
        note.textContent = "That backup could not be read. Paste the JSON copied from this page.";
        return;
      }
      if (!window.confirm("Replace all recipes with the pasted backup? This cannot be undone, except by pasting an earlier copy.")) return;
      var migrated = applySeedMigration(parsed.recipes, parsed.seedVersion);
      state.recipes = migrated.recipes;
      state.seedVersion = migrated.seedVersion;
      if (parsed.measures) state.measures = Object.assign({}, state.measures || {}, parsed.measures);
      state.selectedId =
        parsed.selectedId && migrated.recipes.some(function (r) { return r.id === parsed.selectedId; })
          ? parsed.selectedId
          : migrated.recipes[0].id;
      var recipe = current();
      if (recipe && recipe.defaultYieldGrams) state.yieldAmount = defaultYieldFor(recipe);
      persist();
      state.editing = false;
      note.textContent = "Recipes imported.";
      render();
    });
    el("restoreSeeds").addEventListener("click", function () {
      var seeds = seedRecipes();
      var kept = state.recipes.filter(function (r) {
        return !seeds.some(function (s) { return s.id === r.id; });
      });
      state.recipes = seeds.concat(kept);
      state.seedVersion = SEED_VERSION;
      state.selectedId = seeds[0].id;
      state.editing = false;
      state.yieldAmount = defaultYieldFor(seeds[0]);
      persist();
      el("importNote").dataset.keep = "1";
      el("importNote").textContent = "Starter recipes have been restored, including Mushroom Spice Mix and the two examples.";
      render();
    });
  }

  function registerSw() {
    if (!("serviceWorker" in navigator)) return;
    var isLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1";
    if (location.protocol !== "https:" && !isLocal) return;
    navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(function () { /* offline setup can fail on file:// */ });
  }

  bind();
  render();
  registerSw();
})();
