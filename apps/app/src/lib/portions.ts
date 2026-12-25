/** Everyday amounts to tap instead of weighing. They're rough, and say so where they're shown. First match wins. */
export type Portion = { label: string; grams: number }
const p = (...x: [string, number][]): Portion[] => x.map(([label, grams]) => ({ label, grams }))

const PORTIONS: [RegExp, Portion[]][] = [
  [/^oil|^ghee/i, p(["1 tsp", 5], ["1 tbsp", 14])],
  [/^(butter|margarine|spread|fat spread|jam|marmalade|honey|peanut butter|chocolate spread|mayonnaise|salad cream|ketchup|tomato ketchup|mustard|houmous|pesto)/i, p(["1 tsp", 6], ["1 tbsp", 18])],
  [/^(sugar)/i, p(["1 tsp", 4], ["1 tbsp", 12])],
  [/^(toast|bread)\b(?!.*(roll|pitta|naan|fruit))/i, p(["1 slice", 40], ["2 slices", 80])],
  [/roll|bagel|bap|baguette|pitta|naan|croissant|muffin/i, p(["1 small", 50], ["1 large", 90])],
  [/^eggs?, chicken, white/i, p(["1 white", 33], ["3 whites", 100])],
  [/^eggs?\b|omelette/i, p(["1 egg", 50], ["2 eggs", 100], ["3 eggs", 150])],
  [/^(coffee|tea|cappuccino|latte|hot chocolate|drinking chocolate|cocoa)(?!.*(powder|leaves|dried|grounds))/i, p(["1 mug", 260], ["1 large", 350])],
  [/^milk|non-dairy alternative to milk|oat milk/i, p(["A splash", 30], ["Small glass", 150], ["Large glass", 250])],
  [/^(wine|champagne)/i, p(["Small glass", 125], ["Large glass", 250])],
  [/^(beer|lager|cider|stout|ale|bitter)/i, p(["Half pint", 284], ["1 pint", 568])],
  [/^(spirits|gin|vodka|whisky|rum)/i, p(["Single", 25], ["Double", 50])],
  [/juice|^squash, (?!butternut|spaghetti|acorn)|fruit juice drink|^cola|lemonade|smoothie|^water/i, p(["Small glass", 150], ["Large glass", 250], ["1 can", 330])],
  [/porridge(?! oats)/i, p(["Small bowl", 160], ["Large bowl", 260])],
  [/porridge oats|muesli|granola|cereal|flakes|weetabix|bran/i, p(["Small bowl", 30], ["Large bowl", 50])],
  [/^(rice|pasta|spaghetti|noodles|couscous|quinoa|bulgur)\b/i, p(["Small helping", 120], ["Medium", 180], ["Large", 250])],
  [/^(bananas?|apples?|oranges?|pears?|peach|nectarine)\b(?!.*dried)/i, p(["1 small", 80], ["1 medium", 110], ["1 large", 150])],
  [/yogh?urt|fromage frais|custard/i, p(["1 small pot", 125], ["1 bowl", 200])],
  [/^cheese/i, p(["Matchbox size", 30], ["2 matchboxes", 60])],
  [/^(?!peanut butter).*nuts\b|^almonds|cashew|pistachio|seeds/i, p(["1 tbsp", 10], ["1 handful", 30])],
  [/^(potatoes|sweet potato).*(baked|jacket)/i, p(["1 medium", 180], ["1 large", 300])],
  [/^(potatoes|chips|sweet potato)/i, p(["Small helping", 120], ["Medium", 175], ["Large", 250])],
  [/crisps/i, p(["1 bag", 25], ["1 big bag", 40])],
  [/biscuit|cookie|digestive|crackers|oatcake/i, p(["1", 14], ["2", 28], ["3", 42])],
  [/^(bacon|sausage)/i, p(["1", 40], ["2", 80])],
  [/^chocolate/i, p(["2 squares", 20], ["1 bar", 45])],
  [/soup/i, p(["Small bowl", 220], ["Large bowl", 400])],
  [/^(chicken|turkey|beef|lamb|pork|ham|steak|duck)/i, p(["Small", 90], ["Medium", 130], ["Large", 180])],
  [/^(salmon|cod|haddock|tuna|mackerel|trout|sea bass|prawns|sardines|plaice)/i, p(["Small", 80], ["Fillet", 130], ["Large", 170])],
  [/pie|curry|casserole|stew|lasagne|bolognese|chilli|risotto|pizza|tikka|korma/i, p(["Small", 200], ["Medium", 300], ["Large", 420])],
  [/beans|lentils|peas|chick peas/i, p(["3 tbsp", 80], ["Half a can", 130])],
]
const GREENS = p(["3 tbsp", 80], ["Half a plate", 160])
const ANY = p(["Small", 50], ["Medium", 100], ["Large", 150])

export function portionsFor(full: string, unit: "g" | "ml" = "g"): Portion[] {
  // What it was cooked in isn't what it is.
  const name = full.replace(/ (in|with) .*$/i, "")
  const hit = PORTIONS.find(([re]) => re.test(name))?.[1]
  if (hit) return hit
  if (unit === "ml") return p(["Small glass", 150], ["Large glass", 250])
  return /boiled|raw|steamed/.test(full) ? GREENS : ANY
}
