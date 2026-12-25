import type { Extras } from "@/lib/plan-extras"

/**
 * Practice's nutrition templates: how a day's calories are split, for the coach to put a client's own calories to.
 * They never suggest how many calories. Shares are percentages of calories, and add up to 100.
 */
export type Split = { protein: number; carbs: number; fat: number }
export type NutritionTemplate = { key: string; name: string; meta: string; summary: string; split: Split; /** The ones for nutritionists come with more than macros. */ extras?: Extras }

export const NUTRITION_TEMPLATES: NutritionTemplate[] = [
  { key: "balanced", name: "Balanced", meta: "Most goals", summary: "An even mix that suits most clients and most ways of eating.", split: { protein: 25, carbs: 45, fat: 30 } },
  { key: "high_protein", name: "Higher protein", meta: "Muscle and fat loss", summary: "More protein, for clients building muscle or holding on to it while they lose weight.", split: { protein: 35, carbs: 35, fat: 30 } },
  { key: "high_carb", name: "Higher carb", meta: "Endurance and hard training", summary: "More carbs to fuel runners, cyclists and anyone training most days.", split: { protein: 20, carbs: 55, fat: 25 } },
  { key: "low_carb", name: "Lower carb", meta: "Preference", summary: "Fewer carbs and more fat, for clients who like to eat that way. Anyone with diabetes should speak to their diabetes team first.", split: { protein: 30, carbs: 25, fat: 45 } },
]

/** For nutritionists: the same, with targets, foods, meals and something to read already filled in. */
export const DIET_TEMPLATES: NutritionTemplate[] = [
  {
    key: "mediterranean", name: "Mediterranean", meta: "Heart health and everyday eating", summary: "Vegetables, beans, wholegrains, fish and olive oil, with less red and processed meat.", split: { protein: 18, carbs: 45, fat: 37 },
    extras: {
      targets: [{ n: "fibre", min: 30 }, { n: "salt", max: 6 }],
      foods: {
        more: [{ name: "Vegetables", note: "Fill half your plate at lunch and dinner" }, { name: "Beans, lentils and chickpeas", note: "3 or more times a week" }, { name: "Fish", note: "Twice a week, one of them oily" }, { name: "Olive oil", note: "Instead of butter" }, { name: "Nuts", note: "A small handful, unsalted" }, { name: "Wholegrains", note: "Wholemeal bread, brown rice, oats" }],
        limit: [{ name: "Red and processed meat" }, { name: "Sweets, cakes and sugary drinks" }, { name: "Butter and cream" }], avoid: [],
      },
      meals: {
        breakfast: ["Plain yoghurt with berries, oats and walnuts", "Wholemeal toast with tomatoes and olive oil"], lunch: ["Chickpea, tomato and cucumber salad with feta", "Lentil soup with wholemeal bread"],
        dinner: ["Baked salmon with roast vegetables and new potatoes", "Bean and vegetable stew with bulgur wheat"], snacks: ["Fruit and a few almonds", "Houmous and carrot sticks"],
      },
      content: ["guide:mediterranean-eating"], detailed: true,
    },
  },
  {
    key: "plant_based", name: "Plant-based", meta: "Vegan, or close to it", summary: "Enough protein from plants, with an eye on the nutrients vegans can run short of.", split: { protein: 20, carbs: 50, fat: 30 },
    extras: {
      targets: [{ n: "b12", min: 1.5 }, { n: "iron", min: 14.8 }, { n: "calcium", min: 700 }, { n: "iodine", min: 140 }, { n: "zinc", min: 7 }, { n: "selenium", min: 60 }],
      foods: {
        more: [{ name: "Tofu, tempeh and soya", note: "Choose calcium-set tofu" }, { name: "Beans and lentils", note: "Every day" }, { name: "Fortified plant milk", note: "Check it has calcium, B12 and iodine" }, { name: "Fruit or veg with vitamin C", note: "With iron-rich meals" }, { name: "Nuts and seeds" }],
        limit: [{ name: "Tea and coffee with meals", note: "They make it harder to take in iron" }, { name: "Ready-made vegan foods high in salt" }], avoid: [],
      },
      meals: {
        breakfast: ["Fortified cereal with soya milk and berries", "Porridge with soya milk, seeds and banana"], lunch: ["Wholemeal pitta with falafel, houmous and salad", "Lentil and tomato soup with seeded bread"],
        dinner: ["Tofu stir-fry with broccoli, peppers and brown rice", "Bean chilli with rice"], snacks: ["Soya yoghurt and fruit", "Peanut butter on oatcakes"],
      },
      content: ["guide:plant-based-eating"], detailed: true,
    },
  },
  {
    key: "higher_fibre", name: "Higher fibre", meta: "Gut health and feeling full", summary: "Builds up to 30g a day. Go up slowly and drink more as you do.", split: { protein: 20, carbs: 50, fat: 30 },
    extras: {
      targets: [{ n: "fibre", min: 30 }],
      foods: { more: [{ name: "Beans and lentils", note: "Add them to soups, stews and salads" }, { name: "Wholegrain bread, pasta and rice", note: "Instead of white" }, { name: "Potatoes with the skin on" }, { name: "Fruit, with the skin", note: "Whole, rather than juice" }, { name: "Oats, nuts and seeds" }], limit: [{ name: "White bread and low-fibre cereals" }], avoid: [] },
      meals: { breakfast: ["Porridge with raspberries and a spoon of seeds", "Two wheat biscuits with a pear"], lunch: ["Baked potato with beans and salad", "Wholemeal wrap with houmous and vegetables"], dinner: ["Wholewheat pasta with lentil bolognese", "Chicken, bean and vegetable stew"], snacks: ["An apple", "Popcorn, plain"] },
      content: ["guide:fibre-and-water"], detailed: true,
    },
  },
  {
    key: "lower_cholesterol", name: "Lower cholesterol", meta: "Alongside their GP’s advice", summary: "Swaps saturated fat for unsaturated, and adds oats, beans and nuts. It doesn’t replace medicine.", split: { protein: 20, carbs: 48, fat: 32 },
    extras: {
      targets: [{ n: "saturates", max: 20 }, { n: "fibre", min: 30 }],
      foods: { more: [{ name: "Oats and barley", note: "Every day" }, { name: "Beans and lentils" }, { name: "Nuts", note: "A small handful, unsalted" }, { name: "Olive or rapeseed oil", note: "Instead of butter, lard or coconut oil" }, { name: "Oily fish", note: "Once a week" }], limit: [{ name: "Fatty and processed meat" }, { name: "Butter, cream and hard cheese" }, { name: "Pastries, cakes and biscuits" }, { name: "Coconut and palm oil" }], avoid: [] },
      meals: { breakfast: ["Porridge with fruit and almonds"], lunch: ["Lentil soup with wholemeal bread", "Mackerel on wholemeal toast with salad"], dinner: ["Chicken and bean casserole with greens", "Tofu and vegetable stir-fry with brown rice"], snacks: ["Fruit", "Oatcakes with houmous"] },
      content: ["guide:lower-cholesterol"], detailed: true,
    },
  },
  {
    key: "more_iron", name: "More iron", meta: "For clients who run low", summary: "Iron-rich food through the day, with vitamin C to help it in. Tiredness needs a blood test first. Not for anyone with haemochromatosis.", split: { protein: 22, carbs: 48, fat: 30 },
    extras: {
      targets: [{ n: "iron", min: 14.8 }, { n: "vitamin_c", min: 40 }],
      foods: { more: [{ name: "Lean red meat", note: "No more than about 70g a day on average" }, { name: "Beans, lentils and chickpeas" }, { name: "Fortified breakfast cereal", note: "Check the label for iron" }, { name: "Dark leafy greens" }, { name: "Peppers, citrus and berries", note: "With iron-rich meals" }], limit: [{ name: "Tea and coffee with meals", note: "Have them an hour or so apart" }], avoid: [] },
      meals: { breakfast: ["Fortified cereal with milk and strawberries"], lunch: ["Lentil and red pepper soup", "Wholemeal wrap with beef, peppers and rocket"], dinner: ["Beef and bean chilli with rice", "Chickpea and spinach curry"], snacks: ["Dried apricots", "A satsuma and pumpkin seeds"] },
      content: ["guide:more-iron"], detailed: true,
    },
  },
]

/** The grams that split comes to for a day's calories. */
export const gramsFor = (calories: number, s: Split) => ({
  protein_g: Math.round((calories * s.protein) / 400), carbs_g: Math.round((calories * s.carbs) / 400), fat_g: Math.round((calories * s.fat) / 900),
})
