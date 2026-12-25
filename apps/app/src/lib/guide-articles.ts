/**
 * The words of Practice's guides (see guides.ts for the list of them). Kept apart so the content library, which only
 * needs their names, doesn't send them all to the browser.
 *
 * General information for healthy adults, in our own words. Every number comes from the source its {n} points to,
 * counting from 1. Nothing here should diagnose, treat or promise anything. In text, **bold** and {n} are the only markup.
 */
export type Sureness = "Strong" | "Good" | "Mixed" | "Weak"
export type GuideTool = "protein" | "bedtime" | "caffeine" | "warm-up"
export type GuideBlock =
  /** The whole guide in a few lines, first. */
  | { short: string[] }
  | { p: string }
  | { h: string }
  | { list: string[] }
  | { steps: string[] }
  | { table: { head: string[]; rows: string[][] } }
  /** What a study found, or how foods compare. Rows are what it is, how big, and how to say it. */
  | { bars: { title: string; rows: [string, number, string][]; note?: string } }
  /** How much to trust each claim. */
  | { sure: [string, Sureness, string][] }
  | { faq: [string, string][] }
  | { tool: GuideTool }
  | { tip: string }
  /** When to talk to a professional. */
  | { care: string }

export type GuideArticleText = { blocks: GuideBlock[]; sources: { label: string; url: string }[] }

export const ARTICLES: Record<string, GuideArticleText> = {
  "sleep-better": {
    blocks: [
      { short: ["Aim for **7 to 9 hours**, and keep the **same wake-up time** every day. Regular beats perfect.", "Stop big doses of caffeine by late morning, and keep the hour before bed dim and dull.", "Can’t sleep? Get up, do something quiet, and go back when you’re sleepy."] },
      { h: "Why it matters if you train" },
      { p: "Short sleep changes what you lose when you diet. In a small lab study, 10 people ate the same reduced diet twice, for two weeks each time: once with 8.5 hours in bed, once with 5.5. They lost about the same weight, but **less of it was fat and more of it was muscle and other lean tissue** when they slept less.{1}" },
      { bars: { title: "What they lost in two weeks", rows: [["Fat, 8.5 hours in bed", 1.4, "1.4kg"], ["Fat, 5.5 hours in bed", 0.6, "0.6kg"], ["Lean tissue, 8.5 hours", 1.5, "1.5kg"], ["Lean tissue, 5.5 hours", 2.4, "2.4kg"]], note: "Only 10 people, so treat it as a strong hint, not proof." } },
      { p: "They were hungrier too. In another study, one night without any sleep cut muscle building the next day by about 18%.{2} One bad night won’t undo your training. Months of them will hold you back." },
      { h: "Work out your night" },
      { tool: "bedtime" },
      { h: "What to fix first" },
      { p: "Start at the top. The first two do more than any gadget or supplement." },
      { steps: ["**Fix your wake-up time.** Pick one you can keep seven days a week, within about an hour. In a study of 60,000 people, those with regular sleep had a lower risk of dying early, and regularity predicted it better than how long they slept.{3}", "**Get outside soon after you’re up.** Daylight tells your body clock when the day starts. Dim the lights in the evening for the same reason.", "**Move your caffeine earlier.** A large dose can cut into your sleep even 12 hours later.{4}", "**Have a warm shower or bath 1 to 2 hours before bed.** Ten minutes is enough to help you fall asleep faster, because your body cools down afterwards.{5}", "**Write tomorrow’s to-do list.** In a sleep lab, people who spent five minutes on one fell asleep faster than people who wrote about what they’d already done. The more specific the list, the better it worked.{6}", "**Make your room dark, quiet and cool.** An eye mask and earplugs are the cheapest upgrade you can buy."] },
      { h: "Lying awake" },
      { steps: ["After what feels like 20 minutes, leave your bed. Don’t watch the clock.", "Sit somewhere comfortable with the lights low. Read or listen to something calm.", "Go back when your eyes feel heavy. Do it as many times as you need.", "Get up at your usual time anyway, even after a bad night. It makes the next one easier."] },
      { h: "How sure are we?" },
      { sure: [["Regular hours", "Good", "Large studies, but they can’t prove cause"], ["Cutting late caffeine", "Strong", "Many trials agree"], ["A warm shower or bath", "Good", "Several small trials"], ["No alcohol before bed", "Good", "Two drinks is enough to cut dream sleep{7}"], ["Never training in the evening", "Weak", "Fine for most people, unless it’s hard and ends within an hour of bed{8}"]] },
      { h: "Questions people ask" },
      { faq: [
        ["Can I catch up at the weekend?", "A bit of extra sleep helps when you’re behind. A long lie-in moves your body clock, though, and makes Sunday night harder. An extra hour, or a short nap in the early afternoon, works better. Skip naps if you struggle to fall asleep at night."],
        ["Does a drink help me sleep?", "It can knock you out faster if you have a lot. But even two drinks reduces REM sleep, the stage you dream in, and more makes it worse.{7}"],
        ["Should I trust my sleep tracker?", "It’s decent at when you slept and how regular you are. It’s much less reliable on sleep stages. If the score is making you anxious, take it off for a week."],
        ["What about magnesium or melatonin?", "The evidence for magnesium is mixed. In the UK, melatonin is a prescription medicine, so talk to your GP."],
      ] },
      { care: "See your GP if changing your habits hasn’t helped, if you’ve slept badly for months, or if it’s making daily life hard to cope with. Loud snoring, gasping in your sleep or being very sleepy in the day can be signs of sleep apnoea, which is treatable." },
    ],
    sources: [
      { label: "Sleep and fat loss on a diet: a two-week trial (2010)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC2951287/" },
      { label: "One night without sleep and muscle building (2021)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7785053/" },
      { label: "Sleep regularity and risk of early death in 60,977 people (2024)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10782501/" },
      { label: "Caffeine dose, timing and sleep: a trial (2024)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC11985402/" },
      { label: "Warm showers and baths before bed: a review of trials (2019)", url: "https://pubmed.ncbi.nlm.nih.gov/31102877/" },
      { label: "Writing a to-do list at bedtime: a sleep lab trial (2018)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5758411/" },
      { label: "Alcohol and sleep: a review of 27 studies (2025)", url: "https://pubmed.ncbi.nlm.nih.gov/39631226/" },
      { label: "Evening exercise and sleep: a review of 23 studies (2019)", url: "https://pubmed.ncbi.nlm.nih.gov/30374942/" },
      { label: "NHS: Insomnia", url: "https://www.nhs.uk/conditions/insomnia/" },
    ],
  },

  "managing-stress": {
    blocks: [
      { short: ["For right now: **five minutes of slow breathing**, with a long breath out.", "For the long run: **regular exercise** is one of the best-tested things you can do.", "In a hard week, train lighter. Don’t stop."] },
      { h: "Calm down in five minutes" },
      { p: "This one’s called cyclic sighing. In a month-long trial, people who did it for five minutes a day felt more improvement in their mood than people who spent the same time on mindfulness meditation.{1}" },
      { steps: ["Sit or lie down and loosen anything tight.", "Breathe in through your nose until your lungs feel comfortably full.", "Take a second, shorter sip of air on top.", "Let it all out slowly through your mouth, for about twice as long as you breathed in.", "Repeat for five minutes. If you feel dizzy, stop and breathe normally."] },
      { p: "Don’t like the double breath? Breathe in for a count of 5 and out for 5. Slow and steady is what matters most." },
      { h: "What stress does to training" },
      { p: "Your body doesn’t keep separate accounts for work, family and the gym. When life is taking a lot, the same session feels harder and takes longer to get over. That isn’t weakness, and pushing through it rarely works for long." },
      { table: { head: ["How’s your week?", "What to do with training"], rows: [["Busy, but fine", "Stick to the plan"], ["Stretched", "Same exercises, one or two fewer sets each"], ["Worn out", "Two short, easy sessions, and a walk on the other days"], ["Unwell or not coping", "Rest, tell your coach, and see the advice below"]] } },
      { h: "What helps over time" },
      { list: ["**Move, most days.** A review of over 1,000 trials found exercise eased symptoms of low mood, anxiety and distress. Harder exercise tended to help more, but any amount is a good start.{2}", "**Get outside.** People who spent at least two hours a week in nature were more likely to say they felt well. It made no difference whether it was one long visit or several short ones.{3}", "**Sleep at regular times.** Stress and bad sleep feed each other. Sleep is often the easier one to change.", "**Shrink the problem.** Write down everything that’s bothering you. Cross out what you can’t control, then pick one small step for something you can.", "**Tell someone.** A friend, your partner, your coach. Saying it out loud often makes it smaller."] },
      { h: "Spot it early" },
      { p: "Most people get the same few warning signs each time. Learn yours, and act on the first one rather than the fifth." },
      { table: { head: ["In your body", "In your head", "In what you do"], rows: [["Tight shoulders or jaw", "Racing thoughts", "Snapping at people"], ["Headaches", "Can’t concentrate", "Skipping meals, or grazing all day"], ["Waking at 4am", "Everything feels urgent", "Drinking more than usual"]] } },
      { h: "How sure are we?" },
      { sure: [["Exercise", "Good", "Over 1,000 trials, but many of the reviews were low quality"], ["Slow breathing", "Good", "Works in the short term, from smaller trials"], ["Time in nature", "Mixed", "A clear link, but not proof of cause"], ["Supplements for stress", "Weak", "Small studies, and some have real risks"]] },
      { h: "Questions people ask" },
      { faq: [
        ["Is all stress bad?", "No. A deadline or a heavy lift is stress too, and you recover and adapt. The trouble starts when it doesn’t let up and you never get the recovery."],
        ["Should I train when I’m stressed?", "Usually, yes. Most people feel better afterwards. Drop the weight or the number of sets, and keep the habit going."],
        ["Does ashwagandha work?", "Some small trials suggest it helps a little. It’s also been linked to rare liver injury, and it interacts with several medicines. Avoid it if you’re pregnant or have liver problems, and talk to a pharmacist before you try it."],
      ] },
      { care: "If you’re struggling to cope, speak to your GP. In England you can also refer yourself to NHS talking therapies. If you need urgent help, call 111. You can talk to Samaritans at any time on 116 123. Call 999 or go to A&E if someone’s life is at risk or they’ve seriously hurt themselves. Outside the UK, use your local services." },
    ],
    sources: [
      { label: "Five minutes of breathing a day: a trial (2023)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947/" },
      { label: "Exercise for depression, anxiety and distress: a review of 97 reviews (2023)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC10579187/" },
      { label: "Two hours a week in nature and wellbeing, in 19,806 people (2019)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6565732/" },
      { label: "NHS: Breathing exercises for stress", url: "https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/" },
      { label: "NHS: Get help with stress", url: "https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/stress/" },
    ],
  },

  "habits-that-stick": {
    blocks: [
      { short: ["Expect **two months or more**, not 21 days.", "Tie the habit to something you already do, and make it small enough for your worst day.", "Missing one day doesn’t matter. **Coming back quickly** is the skill."] },
      { h: "How long it really takes" },
      { p: "Forget 21 days. In one well-known study, it took a typical person **66 days** before a new daily habit felt automatic. The range was huge, and exercise took longer than food or drink.{1}" },
      { bars: { title: "Days until it felt automatic", rows: [["The quickest person", 18, "18"], ["The typical person", 66, "66"], ["The slowest, estimated", 254, "254"]], note: "A 2024 review found a similar range. Only four of its studies timed it: typically about two months, with averages of up to five.{2}" } },
      { p: "So if week five still takes effort, nothing’s wrong. You may only be halfway." },
      { h: "Build one in four steps" },
      { steps: ["**Choose it yourself.** Habits people pick for themselves may stick better than ones they’re given.{2} If something in your plan isn’t you, tell your coach.", "**Give it a when and a where.** “I’ll walk more” isn’t a plan. “After I drop the kids off, I’ll walk round the park” is.", "**Shrink it.** Decide on the version you’d do on a terrible day: one set, ten minutes, one portion of veg. That’s your minimum. Anything more is a bonus.", "**Put it in the way.** Kit by the door, fruit on the counter, phone in another room. Make the good choice the lazy one."] },
      { tip: "Mornings may help. In one study of a stretching habit, it formed faster in the morning than in the evening.{2}" },
      { h: "Write yours down" },
      { p: "Fill in the gaps, and send it to your coach:" },
      { p: "**After I** (something you do every day)**, I’ll** (the small habit)**. On a bad day, I’ll just** (the tiny version)**.**" },
      { h: "Keep track" },
      { p: "Across 138 studies, people who tracked their progress were more likely to reach their goal. It worked best when they **wrote it down** and when **someone else could see it**.{3} That’s a good reason to log your workouts, even the short ones." },
      { h: "When you slip" },
      { p: "Researchers once tested 54 different ways to get 61,000 gym members to go more often. The best one wasn’t a big prize or a clever message. It was a tiny reward for **coming back after a missed workout**.{4}" },
      { table: { head: ["What happened", "What to do next"], rows: [["Missed one", "Nothing. Do the next one as planned"], ["Missed a week", "Do your tiny version today, then pick up the plan"], ["Keep missing the same one", "Change the time or the place, not your willpower"], ["Been away a month", "Start with half of what you used to do"]] } },
      { p: "Don’t double up to make up for it. That turns one missed day into two hard ones." },
      { h: "Questions people ask" },
      { faq: [
        ["How many habits should I start at once?", "One, or two at most. Add the next when you’ve stopped having to think about the first."],
        ["I’ve lost my motivation. What now?", "That’s normal, and it’s why habits are useful. Go to your tiny version until it comes back. Starting is usually the hard part."],
        ["How do I stop a bad habit?", "Make it harder to start, and put something else in its place. If you snack in front of the TV, don’t keep it in the house, and have a cup of tea ready instead."],
      ] },
    ],
    sources: [
      { label: "British Psychological Society: How to form a habit (on the 2010 study)", url: "https://www.bps.org.uk/research-digest/how-form-habit" },
      { label: "How long health habits take: a review of 20 studies (2024)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC11641623/" },
      { label: "Does tracking progress help? A review of 138 studies (2016)", url: "https://pubmed.ncbi.nlm.nih.gov/26479070/" },
      { label: "54 ways to get 61,293 people to the gym (2021)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8822539/" },
    ],
  },

  "balanced-plate": {
    blocks: [
      { short: ["**Half** your plate vegetables or fruit, **a quarter** protein, **a quarter** starchy carbs.", "Eat mostly food that still looks like food. It’s easier to stop when you’re full.", "Change the quarters to suit your goal. You don’t need to count anything."] },
      { h: "The plate" },
      { table: { head: ["How much", "What", "For example"], rows: [
        ["Half", "Vegetables, salad or fruit", "Peppers, broccoli, carrots, tomatoes, berries"],
        ["A quarter", "Protein, about the size of your palm", "Chicken, fish, eggs, tofu, beans, lentils"],
        ["A quarter", "Starchy carbs, about a cupped handful", "Potatoes, brown rice, wholewheat pasta, oats"],
        ["A thumb", "Fats", "Olive oil, nuts, avocado, cheese"],
      ] } },
      { p: "This is Harvard’s version of the plate.{8} The NHS Eatwell Guide has more starchy food: just over a third, with just over a third fruit and veg.{4} Either is a good place to start." },
      { h: "Change it for your goal" },
      { table: { head: ["If you want to", "Do this"], rows: [["Lose fat", "Keep the half of veg and the protein. Make the carbs and fats a little smaller"], ["Build muscle", "Add a second handful of carbs, and a bit more protein"], ["Train hard that day", "Have more carbs in the meals before and after"], ["Just eat better", "Start with the half plate of veg, and leave the rest alone"]] } },
      { h: "Why whole foods help" },
      { p: "Researchers gave 20 people as much food as they wanted for two weeks at a time. One diet was mostly ultra-processed. The other was mostly unprocessed, with the same calories, sugar, fat, fibre and protein on offer. On the ultra-processed diet people ate **about 500 calories more a day**, without meaning to.{1}" },
      { p: "They gained 0.9kg in two weeks on one, and lost 0.9kg on the other. The study was small and short, but tightly controlled." },
      { p: "You don’t have to be strict about it. Wholemeal bread, tinned beans, plain yoghurt and frozen veg are all processed, and all good. The ones to have less often are the ones you can’t stop eating." },
      { h: "Three things worth doing" },
      { list: ["**Get to five a day.** In a study that followed over 100,000 people, the lower risk of dying early levelled off at about five portions. Potatoes and juice didn’t count towards it.{2} Frozen and tinned do.", "**Slow down.** People eat less when they eat more slowly.{3} Put your fork down between mouthfuls, or eat with someone who talks a lot.", "**Eat fish twice a week,** with one oily kind, such as salmon, sardines or mackerel.{4}"] },
      { h: "A day of it" },
      { table: { head: ["Meal", "Something like"], rows: [["Breakfast", "Greek yoghurt, berries, oats and a few nuts"], ["Lunch", "Tuna and bean salad with a slice of wholemeal bread"], ["Dinner", "Chicken stir-fry, lots of veg, a cupped handful of rice"], ["Snack", "An apple and some cheese, or hummus and carrots"]] } },
      { tip: "Cook twice what you need tonight and lunch is sorted. Get leftovers in the fridge within an hour or two, and eat them within 2 days.{5} Rice is different: cool it quickly, put it in the fridge, and eat it within 24 hours.{7}" },
      { h: "Questions people ask" },
      { faq: [
        ["Do carbs make you put on weight?", "Not on their own. Eating more than you use does, whether it’s carbs or fat. When calories and protein are the same, low-carb and low-fat diets work about as well as each other, so eat the way you can keep up.{6}"],
        ["What about eating late?", "How much you eat matters far more than when. A big meal right before bed can disturb your sleep, though."],
        ["What if it’s a curry or a stew?", "Same idea, in a bowl. Aim for half of it to be veg, and put the rice in last."],
        ["Can I eat out?", "Yes. Order something with protein and a side of veg, and enjoy it. One meal doesn’t change much. What you do most days does."],
      ] },
      { care: "This is a general guide. If you have a medical condition, a history of eating problems or special dietary needs, talk to your GP or a registered dietitian first." },
    ],
    sources: [
      { label: "Ultra-processed food and how much people eat: a trial (2019)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7946062/" },
      { label: "Fruit, vegetables and risk of early death (2021)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8084888/" },
      { label: "Eating speed and how much people eat: a review of 22 studies (2014)", url: "https://pubmed.ncbi.nlm.nih.gov/24847856/" },
      { label: "NHS: The Eatwell Guide", url: "https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/the-eatwell-guide/" },
      { label: "Food Standards Agency: How to chill, freeze and defrost food safely", url: "https://www.gov.uk/government/publications/how-to-chill-freeze-and-defrost-food-safely/how-to-chill-freeze-and-defrost-food-safely" },
      { label: "International Society of Sports Nutrition: Diets for weight loss (2026)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC13665703/" },
      { label: "Food Standards Agency: Home food fact checker", url: "https://www.gov.uk/government/publications/home-food-fact-checker/home-food-fact-checker" },
      { label: "Harvard: Healthy Eating Plate", url: "https://nutritionsource.hsph.harvard.edu/healthy-eating-plate/" },
    ],
  },

  "getting-enough-protein": {
    blocks: [
      { short: ["To build muscle, aim for about **1.6g for each kilo** you weigh, every day.", "Your **daily total** matters most. When you eat it matters much less.", "Powder is just food. Use it if it’s handy."] },
      { h: "Work out yours" },
      { tool: "protein" },
      { h: "Where the number comes from" },
      { p: "A 2018 review put together 49 trials and 1,863 people who lifted weights. Extra protein helped, up to about **1.6g per kilo a day**. After that, more didn’t add any more muscle on average.{1}" },
      { p: "People vary, so many coaches go up to 2g or so to be safe. It’s a sensible margin, not a magic number." },
      { h: "What to expect" },
      { p: "Be realistic. In those trials, extra protein added about **0.3kg of lean mass** and **2.5kg to a one-rep max**, on top of what training did by itself.{1} Training is the cake. Protein is a good layer of icing." },
      { h: "What it looks like" },
      { bars: { title: "Protein in a normal portion", rows: [["Chicken breast, cooked (120g)", 38, "38g"], ["Salmon fillet, cooked (120g)", 30, "30g"], ["Tin of tuna, drained (110g)", 27, "27g"], ["Scoop of whey (30g)", 22, "about 22g"], ["2 eggs", 13, "13g"], ["Tofu (100g)", 12, "8g to 15g"], ["Greek-style yoghurt (170g)", 10, "10g"], ["Half a tin of lentils (120g)", 9, "9g"], ["Milk (250ml)", 9, "9g"]], note: "Strained Greek yoghurt has nearly twice as much as Greek-style. Check the label." } },
      { h: "How to get there" },
      { steps: ["**Divide by your meals.** Three or four meals with 25g to 40g in each gets most people there.", "**Fix breakfast first.** It’s usually the lowest. Eggs, yoghurt or leftovers all beat toast on its own.", "**Decide the protein, then the rest.** Pick the chicken, fish, tofu or beans before you pick the sauce.", "**Keep a back-up.** Tinned fish, cooked chicken, yoghurt or a scoop of powder for the days it all goes wrong."] },
      { h: "How sure are we?" },
      { sure: [["Enough protein builds more muscle, if you lift", "Strong", "Dozens of trials"], ["About 1.6g per kilo is enough for most", "Good", "Though some may do better with a bit more"], ["More protein protects muscle on a diet", "Good", "With weight training{2}"], ["You need it within 30 minutes of training", "Weak", "It makes little difference once your total is right{3}"]] },
      { h: "Questions people ask" },
      { faq: [
        ["Is there a limit to how much I can use in one meal?", "No hard limit. Your body still uses more than 20g or 30g, it just takes longer. Around 0.4g per kilo in each of four meals is a good way to spread it.{4}"],
        ["Can I do it on a vegan diet?", "Yes. In a 12-week trial, 38 young men, half of them vegan, gained similar muscle and strength when they all had 1.6g per kilo a day. The vegans used soy protein to help get there.{5}"],
        ["Will it hurt my kidneys?", "There’s no good evidence that it does in healthy people. If you have kidney disease, it’s different, so follow your doctor’s advice."],
        ["Do I need more as I get older?", "Yes, a little. Experts suggest at least 1g to 1.2g per kilo over 65, and more if you’re active.{6}"],
        ["What if I have a lot of weight to lose?", "Use the weight you’re aiming for rather than the one you’re at, or the number gets silly."],
      ] },
      { care: "If you have kidney disease, check with your doctor before eating more protein. If you’re pregnant or have a history of eating problems, talk to your GP or a dietitian before following a target." },
    ],
    sources: [
      { label: "Protein and weight training: a review of 49 trials (2018)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5867436/" },
      { label: "International Society of Sports Nutrition: Diets for weight loss (2026)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC13665703/" },
      { label: "Does protein timing matter? A review of 23 studies (2013)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3879660/" },
      { label: "How much protein can you use in one meal? (2018)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5828430/" },
      { label: "Vegans and meat-eaters on the same protein: a trial (2021)", url: "https://pubmed.ncbi.nlm.nih.gov/33599941/" },
      { label: "Protein for older people: the PROT-AGE group (2013)", url: "https://pubmed.ncbi.nlm.nih.gov/23867520/" },
      { label: "International Society of Sports Nutrition: Protein and exercise (2017)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/" },
      { label: "British Nutrition Foundation: Protein", url: "https://www.nutrition.org.uk/nutritional-information/protein/" },
    ],
  },

  "fibre-and-water": {
    blocks: [
      { short: ["Aim for **30g of fibre** a day. Most people in the UK get about 20g.", "Beans, wholegrains, fruit and veg do nearly all the work. **Go up slowly.**", "Drink 6 to 8 glasses a day, more when it’s hot. Pale yellow pee means you’re fine."] },
      { h: "Why fibre is worth the effort" },
      { p: "A review for the World Health Organization looked at 185 long-term studies and 58 trials. Compared with people who ate the least fibre, those who ate the most were **15% to 30% less likely** to die early or to get heart disease, a stroke, type 2 diabetes or bowel cancer.{1}" },
      { p: "The trials backed it up: people who ate more fibre had lower weight, blood pressure and cholesterol. The benefits were clearest at 25g to 29g a day, and more looked better still.{1}" },
      { h: "What 30g looks like" },
      { bars: { title: "One day, roughly", rows: [["Half a tin of kidney beans", 9, "9g"], ["2 slices of wholemeal bread", 6, "6g"], ["Bowl of porridge", 4, "4g"], ["2 portions of veg", 5, "5g"], ["Handful of almonds", 3, "3g"], ["Handful of raspberries", 3, "3g"], ["An apple, skin on", 2, "2g"]], note: "That’s about 32g. Amounts vary by brand and portion, so check the label." } },
      { h: "Three easy wins" },
      { list: ["**Add beans to something you already make.** Half a tin in a chilli, curry, soup or salad is a quarter of your day.", "**Swap one thing for its brown version.** Bread, rice, pasta or cereal. Look for 6g of fibre per 100g on the label, which counts as high.", "**Leave the skin on.** Potatoes, apples, carrots and pears."] },
      { tip: "Add about 5g a day each week, not all at once, and drink plenty with it. Jumping straight to 30g is how you get bloated and give up." },
      { h: "How much to drink" },
      { p: "The NHS suggests **6 to 8 cups or glasses a day**.{3} Tea, coffee and lower-fat milk all count. You’ll need more when it’s hot, when you’re active for a long time, or if you’re pregnant or breastfeeding." },
      { table: { head: ["When", "What to do"], rows: [["Before training", "Turn up already hydrated. A glass or two in the couple of hours before is plenty"], ["During", "Sip when you’re thirsty"], ["Over an hour, or very hot", "Drink regularly. A drink with some carbs and salt can help"], ["After", "Drink with your next meal"]] } },
      { h: "Check yourself" },
      { p: "Pale yellow is what you’re after. Dark yellow means drink more. Completely clear all day means you can ease off. First thing in the morning is always darker, and some vitamins turn it bright yellow." },
      { h: "Questions people ask" },
      { faq: [
        ["Do coffee and tea dehydrate you?", "Not at normal amounts. They count towards your total."],
        ["Do I need electrolytes?", "Not for a normal session. Food covers it. They’re useful for long, sweaty efforts, usually well over an hour."],
        ["Can you drink too much?", "Yes. Drinking far more than you sweat out can make the salt in your blood dangerously low. It’s rare, and mostly happens in long events. Drinking to thirst keeps the risk low."],
        ["Is a fibre supplement as good?", "It can help you get there, but food brings vitamins and minerals with it, and keeps you fuller."],
      ] },
      { care: "If your doctor has told you to limit fluids or fibre, or you have a bowel condition such as IBS or Crohn’s, stick to their advice. See your GP about a change in your bowel habits that lasts, or any blood." },
    ],
    sources: [
      { label: "Fibre and health: a review for the WHO (2019)", url: "https://pubmed.ncbi.nlm.nih.gov/30638909/" },
      { label: "NHS: How to get more fibre into your diet", url: "https://www.nhs.uk/live-well/eat-well/digestive-health/how-to-get-more-fibre-into-your-diet/" },
      { label: "NHS: Water, drinks and hydration", url: "https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/" },
      { label: "British Dietetic Association: Fibre", url: "https://www.bda.uk.com/resource/fibre.html" },
    ],
  },

  "supplements-where-to-start": {
    blocks: [
      { short: ["Most people need **very few**. Food, sleep and training come first.", "Worth considering: **vitamin D** in winter, **creatine** if you lift, **protein powder** if you’re short, **B12** if you’re vegan.", "Buy ones that have been independently tested. Skip anything that promises a lot."] },
      { h: "What’s worth your money" },
      { p: "The International Olympic Committee asked experts to go through the evidence on sports supplements. Out of everything on sale, **only a handful clearly improve performance**: caffeine, creatine, nitrate (as in beetroot juice) and a couple of buffers, such as bicarbonate.{1}" },
      { sure: [
        ["Creatine, for strength and muscle", "Strong", "3g to 5g a day, if you lift"],
        ["Caffeine, for harder sessions", "Strong", "A coffee does the job"],
        ["Protein powder", "Strong", "Only if your meals don’t get you there"],
        ["Vitamin D", "Strong", "To stop you running low in winter, not to perform better"],
        ["Beetroot juice", "Good", "Small help for endurance"],
        ["Fish oil", "Mixed", "If you never eat oily fish"],
        ["BCAAs", "Weak", "Enough protein already covers them{2}"],
        ["Fat burners", "Weak", "And the likeliest to be contaminated"],
        ["Testosterone boosters", "Weak", "Save your money"],
      ] },
      { h: "Who should think about what" },
      { table: { head: ["If you", "Consider"], rows: [
        ["Live in the UK", "Vitamin D, 10 micrograms a day in autumn and winter{3}"],
        ["Have dark skin, cover up, or are mostly indoors", "Vitamin D all year{3}"],
        ["Are vegan", "B12 and vitamin D, and check you’re getting enough iodine, selenium and calcium{4}"],
        ["Lift weights", "Creatine"],
        ["Have heavy periods, or feel tired all the time", "A blood test first. Don’t take iron on a guess"],
        ["Are pregnant or trying", "Folic acid (400 micrograms a day until 12 weeks) and vitamin D. Avoid vitamin A (retinol), including fish liver oil. Ask your midwife or GP before anything else"],
      ] } },
      { h: "What’s in the tub" },
      { p: "A 2026 review of lab tests found that around **9% to 15% of the supplements tested** contained something that wasn’t on the label and shouldn’t have been there. Pre-workouts, weight-loss and muscle-building products were the worst.{5}" },
      { steps: ["**Name the gap.** If you can’t say what it’s for, you don’t need it.", "**Look for a test logo.** Informed Sport means every batch is checked. If you compete, don’t buy without it, and remember it lowers the risk rather than removing it.", "**Read the amounts.** Skip any “proprietary blend” that won’t say how much of each thing is in it.", "**Check for doubles.** A multivitamin, a pre-workout and a fortified shake can all contain the same thing.", "**Try one at a time.** Give it 8 weeks. If you can’t tell the difference, stop. That doesn’t apply to vitamin D, B12, folic acid or anything you’ve been told to take, as you won’t feel those working."] },
      { h: "Questions people ask" },
      { faq: [
        ["Should I take a multivitamin?", "It won’t hurt most people, but it won’t fix a poor diet either. Spend the money on fruit and veg first."],
        ["Are expensive brands better?", "Not usually. Plain creatine monohydrate is the same whoever sells it. Pay for the test logo, not the packaging."],
        ["Is natural safer?", "No. Green tea extract, turmeric and ashwagandha have all been linked to rare liver injury. The dose and the person matter more than where it came from."],
        ["Can I take too much of a vitamin or mineral?", "Yes. Unless a doctor tells you to, don’t go over 100 micrograms of vitamin D,{3} 10mg of B6{6} or 17mg of iron{7} a day from supplements, or 1.5mg of vitamin A counting what’s in food.{8}"],
      ] },
      { care: "Check with a pharmacist or your GP first if you take medicines, have a health condition, or are pregnant, trying for a baby or breastfeeding. Supplements can affect how medicines work." },
    ],
    sources: [
      { label: "International Olympic Committee: Supplements and athletes (2018)", url: "https://pubmed.ncbi.nlm.nih.gov/29540367/" },
      { label: "International Society of Sports Nutrition: Protein and exercise (2017)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/" },
      { label: "NHS: Vitamin D", url: "https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/" },
      { label: "NHS: The vegan diet", url: "https://www.nhs.uk/live-well/eat-well/how-to-eat-a-balanced-diet/the-vegan-diet/" },
      { label: "What’s really in sports supplements: a review of 44 studies (2026)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC13021601/" },
      { label: "NHS: B vitamins and folic acid", url: "https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-b/" },
      { label: "NHS: Iron", url: "https://www.nhs.uk/conditions/vitamins-and-minerals/iron/" },
      { label: "NHS: Vitamin A", url: "https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-a/" },
    ],
  },

  "creatine": {
    blocks: [
      { short: ["**3g to 5g a day** of plain creatine monohydrate. Any time, every day.", "It helps if you **lift or sprint**. It does very little if you don’t train.", "It’s one of the best-studied supplements, and safe for most healthy adults."] },
      { h: "What it does" },
      { p: "Your muscles store creatine and use it to recharge during short, hard efforts, like the last few reps of a set. You make some yourself and get some from meat and fish, but not enough to fill the tank. Topping it up means **a rep or two more**, set after set, for months. That’s where the results come from." },
      { h: "What to expect" },
      { p: "In a review of 35 trials, people who lifted weights and took creatine gained about **1.1kg more lean mass** than people who only lifted. Without training, it did nothing.{1}" },
      { bars: { title: "Extra lean mass from creatine", rows: [["With weight training", 1.1, "+1.1kg"], ["Without training", 0.03, "+0.03kg"]], note: "Some of that is water held inside the muscle. On average men gained more than women, whose results were too small to be sure of." } },
      { h: "How to take it" },
      { table: { head: ["", "Steady", "Loading"], rows: [["What you take", "3g to 5g a day", "20g a day, split into four, then 3g to 5g"], ["For how long", "Keep going", "5 to 7 days, then keep going"], ["Muscles full in", "About 4 weeks", "About a week"], ["Good to know", "Simple, and easy on your stomach", "More likely to upset your stomach"]] } },
      { p: "Both end up in the same place.{2} Unless you’ve got something coming up next week, go steady." },
      { list: ["**Which kind?** Monohydrate. Pricier versions haven’t been shown to work better.{3}", "**When?** Whenever you’ll remember. Next to the kettle works.", "**With what?** Water, juice, yoghurt, a shake. It doesn’t need sugar or an empty stomach.", "**Any breaks?** No need to cycle on and off."] },
      { h: "Week by week" },
      { table: { head: ["When", "What you might notice"], rows: [["Weeks 1 to 2", "Maybe a kilo on the scales. It’s water in your muscles, not fat"], ["Weeks 3 to 4", "An extra rep here and there"], ["Months 2 to 3", "Weights going up a bit faster than they were"], ["If you stop", "It drifts back to normal over about 4 to 6 weeks{2}"]] } },
      { h: "How sure are we?" },
      { sure: [["More strength and muscle, with training", "Strong", "Dozens of trials"], ["Safe for healthy adults", "Strong", "Including years of use in some studies{2}"], ["Helps older adults who lift", "Good", "Several trials"], ["Sharper thinking", "Mixed", "Interesting, but early"], ["Better long-distance running", "Weak", "It’s not what it’s for"]] },
      { h: "Questions people ask" },
      { faq: [
        ["Does it make your hair fall out?", "That worry comes from one small study in 2009 that measured a hormone, not hair. In 2025 a trial finally checked hair itself: after 12 weeks on 5g a day, there was no difference from a placebo. It was small, and only in young men.{4}"],
        ["Is it bad for your kidneys?", "Not in healthy people, at normal doses. A review of the trials found no sign of kidney damage.{5} It can raise creatinine on a blood test, which can look like a problem when it isn’t. Tell whoever’s testing you."],
        ["Will I look bloated?", "Most of the water goes inside the muscle, not under your skin. If the scales bother you, skip the loading phase."],
        ["It’s doing nothing for me. Why?", "Some people already have nearly full stores, often because they eat a lot of meat and fish. If you see nothing after 8 to 12 weeks of taking it daily and training hard, stop."],
        ["Should women take it?", "It works the same way, and it can be worth trying if you lift. The studies in women are fewer and the gains look smaller on average."],
      ] },
      { care: "Speak to your GP before taking creatine if you have kidney problems, take regular medicines, or are pregnant or breastfeeding." },
    ],
    sources: [
      { label: "Creatine and lean mass: a review of 35 trials (2022)", url: "https://pubmed.ncbi.nlm.nih.gov/35986981/" },
      { label: "International Society of Sports Nutrition: Creatine (2017)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5469049/" },
      { label: "Common questions about creatine: a review (2021)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7871530/" },
      { label: "Does creatine cause hair loss? A trial (2025)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12020143/" },
      { label: "Creatine and kidneys: a review (2019)", url: "https://pubmed.ncbi.nlm.nih.gov/31375416/" },
    ],
  },

  "caffeine": {
    blocks: [
      { short: ["A coffee or two **about an hour before** training makes hard work feel easier.", "Keep to **200mg at once** and **400mg a day**.", "It outstays its welcome. A big dose can cost you sleep **even 12 hours later**."] },
      { h: "What it does" },
      { p: "Caffeine blocks the signal that tells your brain you’re tired. The work is the same, but it feels easier, so you do a bit more of it. It helps with endurance most reliably, and with strength and sprints too.{1}" },
      { h: "How much to have" },
      { p: "Studies usually test 3mg to 6mg for each kilo you weigh, but **as little as 2mg per kilo may be enough**.{1} That’s about 140mg if you’re 70kg, or one good coffee. More isn’t better: very high doses bring the shakes without the benefit. The top of that range can go over 200mg at once, and so can a scoop of pre-workout, so check the label." },
      { bars: { title: "Caffeine in a normal serving", rows: [["Scoop of pre-workout", 200, "150mg to 300mg"], ["Mug of filter coffee", 100, "100mg or more"], ["Mug of instant coffee", 100, "100mg"], ["Energy drink (250ml)", 80, "80mg"], ["Mug of tea", 75, "75mg"], ["Can of cola", 40, "40mg"]], note: "Coffee-shop coffees vary a lot, and a large one can be over 300mg." } },
      { h: "When to stop" },
      { tool: "caffeine" },
      { p: "On average, half of it is still in your body **5 hours later**. For some people it’s 2 hours, and for others nearly 10. Your genes, the pill, pregnancy and smoking all change it.{1}" },
      { bars: { title: "Drink 200mg at 2pm, and what’s left", rows: [["2pm", 200, "200mg"], ["7pm", 100, "100mg"], ["Midnight", 50, "50mg"], ["5am", 25, "25mg"]], note: "Worked out from the 5-hour average." } },
      { p: "How early is early enough? The studies don’t fully agree. A review of 24 of them suggested about **9 hours before bed for a coffee, and 13 for a strong pre-workout**.{2} A newer trial in young men found 100mg was fine up to 4 hours before, but **400mg disturbed sleep even 12 hours before**.{3} If you sleep badly, go with the stricter one." },
      { p: "You may not notice, either. People often say they slept fine when their sleep was measurably worse." },
      { h: "Using it well" },
      { steps: ["**Save it.** Have it for the sessions that count, not every one.", "**Start with one coffee,** and see how you feel before you try more.", "**Time it.** About 60 minutes before for coffee or tablets. Caffeine gum works faster.", "**Training after work?** Go without, or have half. Good sleep will do more for you than a slightly better session."] },
      { h: "Questions people ask" },
      { faq: [
        ["Do I need a pre-workout?", "No. Most of what you feel is the caffeine. The tingling is beta-alanine, which only works if you take it daily for weeks."],
        ["Does it stop working if I have it every day?", "Partly. You get used to the buzz. Most studies still find some benefit in regular coffee drinkers, just less for some."],
        ["How do I cut down?", "By about one drink every few days. Stopping suddenly can give you headaches and make you grumpy for up to a week."],
        ["Is coffee bad for you?", "No. For most adults, up to 400mg of caffeine a day is fine.{5} That’s 3 or 4 mugs of instant, but fewer from a coffee shop. It’s what goes in it, and when you drink it, that cause the trouble."],
      ] },
      { care: "If you’re pregnant, keep to **200mg a day** or less.{4} The same limit goes for breastfeeding, as caffeine can reach your baby and keep them awake.{6} Check with your GP if you have a heart condition, high blood pressure or anxiety, or take regular medicines. Never measure pure caffeine powder yourself. A small mistake can be fatal." },
    ],
    sources: [
      { label: "International Society of Sports Nutrition: Caffeine (2021)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7777221/" },
      { label: "Caffeine and sleep: a review of 24 studies (2023)", url: "https://pubmed.ncbi.nlm.nih.gov/36870101/" },
      { label: "Caffeine dose, timing and sleep: a trial (2024)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC11985402/" },
      { label: "NHS: Foods to avoid in pregnancy", url: "https://www.nhs.uk/pregnancy/keeping-well/foods-to-avoid/" },
      { label: "European Food Safety Authority: Caffeine", url: "https://www.efsa.europa.eu/en/topics/topic/caffeine" },
      { label: "NHS: Breastfeeding and diet", url: "https://www.nhs.uk/baby/breastfeeding-and-bottle-feeding/breastfeeding-and-lifestyle/diet/" },
    ],
  },

  "warming-up": {
    blocks: [
      { short: ["**Ten minutes**: get warm, move the joints you’ll use, then do lighter sets.", "The lighter sets matter most. Don’t skip those.", "Save long, held stretches for **after**."] },
      { h: "Is it worth it?" },
      { p: "Yes. In a review of 32 good-quality studies, warming up improved performance in **79% of the things they measured**, and there was little sign it did any harm.{1} Warm muscles work faster, and a few practice reps sharpen your technique before the weight gets heavy." },
      { h: "Your warm-up sets" },
      { p: "Put in the weight you’re planning to lift on your first big exercise." },
      { tool: "warm-up" },
      { p: "This is a common way to build up, not a rule. Rest a minute or so between them, and stop adding sets if you’re getting tired." },
      { h: "The whole ten minutes" },
      { steps: ["**Get warm: 3 minutes.** Bike, rower, brisk walk or skipping. You should be a bit out of breath.", "**Move: 3 minutes.** About 8 reps each of the moves below for the day you’re doing.", "**Build up: 4 minutes.** Lighter sets of your first exercise, like above."] },
      { table: { head: ["Today", "Moves to do"], rows: [["Legs", "Leg swings, bodyweight squats, walking lunges, glute bridges"], ["Push", "Arm circles, press-ups against a bench, light band pull-aparts"], ["Pull", "Cat-cow, hanging from a bar, light band rows"], ["Running", "Brisk walk, leg swings, high knees, then a few minutes’ slow jog"]] } },
      { p: "After your first exercise, you’re warm. Later ones usually need one lighter set at most." },
      { h: "What about stretching?" },
      { p: "Holding a stretch makes the muscle a little weaker straight afterwards, and **longer holds make it worse**. Moving stretches, like leg swings, give you a small boost instead.{2}" },
      { bars: { title: "Performance lost right after a held stretch", rows: [["Held under 60 seconds", 1.1, "1.1%"], ["Held 60 seconds or more", 4.6, "4.6%"]], note: "If you do a few minutes of moving afterwards, the loss mostly disappears." } },
      { p: "So a quick stretch for something that feels tight is fine. Just keep it short, and move afterwards." },
      { h: "How sure are we?" },
      { sure: [["Warming up helps you perform", "Good", "32 studies"], ["Long stretches first cost you strength", "Strong", "A review of 106 studies{5}"], ["Foam rolling first", "Mixed", "Slightly looser, not much stronger{3}"], ["Stretching first prevents injury", "Weak", "No clear effect overall{2}"]] },
      { h: "Questions people ask" },
      { faq: [
        ["I’ve only got half an hour. Can I skip it?", "Skip the cardio and shorten the moves, but keep the lighter sets. Two of them takes three minutes."],
        ["Do I need one for light weights or machines?", "A lighter set of the same exercise is usually enough."],
        ["What if something still feels tight?", "Do another lighter set, and try a smaller range of movement. If it hurts rather than feels stiff, swap the exercise and tell your coach."],
        ["Do I need a cool-down?", "It’s optional. A few easy minutes can feel nice, but it won’t stop you being sore."],
      ] },
      { care: "Stop if you feel pain or unwell. Tell your coach, and call 111 or see a GP or physio if it doesn’t settle. Call 999 for sudden chest pain that doesn’t go away." },
    ],
    sources: [
      { label: "Warming up and performance: a review of 32 studies (2010)", url: "https://pubmed.ncbi.nlm.nih.gov/19996770/" },
      { label: "Stretching, performance and injury: a review (2016)", url: "https://pubmed.ncbi.nlm.nih.gov/26642915/" },
      { label: "Foam rolling: a review of 21 studies (2019)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6465761/" },
      { label: "NHS: How to warm up before exercising", url: "https://www.nhs.uk/live-well/exercise/how-to-warm-up-before-exercising/" },
      { label: "Held stretches and performance: a review of 106 studies (2012)", url: "https://pubmed.ncbi.nlm.nih.gov/21659901/" },
    ],
  },

  "sore-muscles": {
    blocks: [
      { short: ["Aching **one to three days** after training is normal, and it isn’t a sign of a good workout.", "**Gentle movement and massage** help most. Stretching barely does.", "It’s much milder the next time you do the same session."] },
      { h: "What’s going on" },
      { p: "It’s called DOMS, short for delayed onset muscle soreness. It comes from doing something new, more than usual, or lots of slow lowering, like walking downhill or the way down in a squat. It isn’t lactic acid, which is gone within an hour or so." },
      { table: { head: ["When", "What’s normal"], rows: [["Same day", "Tired, maybe a bit shaky"], ["Next day", "Stiff and tender"], ["Day 2 or 3", "The worst of it. Stairs are a problem"], ["Day 4 or 5", "Nearly gone"], ["Over a week", "Not normal. Get it checked"]] } },
      { h: "What helps, and what doesn’t" },
      { sure: [["Massage", "Good", "Came out best in a review of 99 studies{1}"], ["Easy movement", "Good", "A walk, an easy cycle. It helps for a while{1}"], ["Foam rolling", "Good", "A small drop in soreness{2}"], ["Cold water", "Mixed", "Less sore, but see below{1}"], ["Compression clothes", "Mixed", "Helped in one big review, but a newer one isn’t sure{1}"], ["Stretching", "Weak", "About 1 point less sore out of 100{3}"]] },
      { p: "Sleep and enough food, with protein in each meal, matter too. They’re what your body rebuilds with." },
      { h: "Think twice about ice baths" },
      { p: "Cold water does take the edge off. But if you get in **straight after lifting, week after week, you may build less muscle**. A review of 8 small studies pointed that way, though it couldn’t be certain.{4} Save it for when you need to feel fresh again quickly, like a tournament, or have it on a different day. Check with your GP first if you have a heart condition or high blood pressure." },
      { h: "Can I train?" },
      { table: { head: ["How sore?", "What to do"], rows: [["A bit stiff", "Train as planned. It’ll ease as you warm up"], ["Properly sore", "Train something else, or go about half as heavy"], ["Hurts to move normally", "Walk, eat, sleep. Try again tomorrow"]] } },
      { h: "Why it gets better" },
      { p: "One session protects you from the next. When you repeat it, you’ll be much less sore, and that protection still shows weeks later.{5} So the cure for being sore every time is to **train regularly**, change things gradually, and ease back in after time off." },
      { tip: "Coming back after a break? Do about half the sets you remember for the first week. You’ll still be ready for more by the second." },
      { h: "Sore or injured?" },
      { table: { head: ["Probably just sore", "Could be an injury"], rows: [["Dull ache or stiffness", "Sharp or sudden pain"], ["Comes on hours later", "Starts during the exercise"], ["Across the muscles you worked", "One spot, or in a joint"], ["Eases as you move", "Gets worse as you move"], ["Better in a few days", "Not improving, or swollen"]] } },
      { h: "Questions people ask" },
      { faq: [
        ["I’m not sore. Did it work?", "Yes. Soreness mostly tells you something was new. Judge it by whether your weights and reps go up over time."],
        ["Should I take ibuprofen?", "It’s fine now and then if it’s safe for you, but don’t make it a routine. It hides pain you might need to notice, and it can upset your stomach."],
        ["Do protein shakes or BCAAs stop it?", "Getting enough protein helps you recover, but don’t expect a shake to stop the ache."],
      ] },
      { care: "Get medical help straight away for severe pain with weakness or swelling, or dark, cola-coloured pee after hard exercise. It can start a few days after the workout. Go to A&E or call 111. For anything milder, see a GP or physio if it lasts more than a week." },
    ],
    sources: [
      { label: "What helps recovery: a review of 99 studies (2018)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC5932411/" },
      { label: "Foam rolling: a review of 21 studies (2019)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6465761/" },
      { label: "Cochrane: Stretching and muscle soreness (2011)", url: "https://pubmed.ncbi.nlm.nih.gov/21735398/" },
      { label: "Cold water after weight training: a review (2024)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC11235606/" },
      { label: "Why the second time hurts less: a review of 35 studies (2026)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC13751514/" },
      { label: "Cleveland Clinic: Delayed onset muscle soreness", url: "https://my.clevelandclinic.org/health/diseases/delayed-onset-muscle-soreness" },
      { label: "Healthdirect: Rhabdomyolysis", url: "https://www.healthdirect.gov.au/conditions/kidney-and-urinary-problems/rhabdomyolysis" },
    ],
  },

  "how-hard-should-it-feel": {
    blocks: [
      { short: ["End most sets with **1 to 3 good reps left** in you. That’s RPE 7 to 9.", "Going close to your limit matters for **size**. For **strength**, it matters much less.", "You’ve probably got one more rep than you think."] },
      { h: "The scale" },
      { p: "Your plan might say “RPE 8”. It’s a score out of 10 for how hard a set was. The easiest way to use it is to count the reps you had left." },
      { table: { head: ["RPE", "Reps left", "What it’s like"], rows: [["10", "None", "You couldn’t have done another"], ["9", "1", "The last rep was slow and a real fight"], ["8", "2", "Slowing down, but still tidy"], ["7", "3", "Working, and in control"], ["5 to 6", "4 to 6", "Comfortable"], ["4 or less", "Lots", "A warm-up"]] } },
      { tip: "Watch the speed. When the weight slows down and you didn’t mean it to, you’re probably getting close to your limit." },
      { h: "How close should you go?" },
      { p: "A 2024 review pulled together studies on exactly this. **Muscle grew more when sets ended nearer the limit.** The link isn’t exact, though, so there’s no need to chase failure. Strength gains were about the same whether people stopped close or well short.{1}" },
      { table: { head: ["Goal, or exercise", "Aim for"], rows: [["Getting stronger: squats, deadlifts, presses", "RPE 7 to 8"], ["Building muscle, most exercises", "RPE 8 to 9"], ["Machines, curls and raises, last set", "RPE 9 to 10 is fine"], ["New to lifting", "RPE 6 to 7, while you learn"], ["Tired, stressed or short of sleep", "One point lower than planned"]] } },
      { h: "Most people guess low" },
      { p: "Across 12 studies, people could do about **one more rep than they thought**. Experience didn’t make them any better at guessing. Guesses were better close to the limit, and with heavier weights.{2}" },
      { p: "To test yourself, pick a safe machine once in a while. Say how many reps you think you’ve got left, then keep going until you can’t. How far off were you?" },
      { h: "When to go up" },
      { steps: ["Your plan gives you a range, say **8 to 12 reps at RPE 8**.", "Start with a weight you can do for 8.", "Keep the weight, and add reps week by week until every set gets to 12.", "Go up by the smallest jump you can, and start again at 8."] },
      { p: "Adding reps or adding weight both work. In an 8-week trial, the two groups ended up in much the same place.{3}" },
      { table: { head: ["You wanted RPE 8. It felt like", "Next set"], rows: [["6 or less", "Add about 5%"], ["7", "Add a little, or do another rep"], ["8", "Same again"], ["9 to 10", "Take off about 5%"]] } },
      { h: "For cardio, talk" },
      { table: { head: ["Effort", "You can", "Use it for"], rows: [["Easy", "Chat in full sentences", "Most of your cardio"], ["Moderate", "Talk, but singing would be a struggle", "Steady sessions"], ["Hard", "Get out a few words at a time", "Short intervals, once or twice a week"]] } },
      { h: "Questions people ask" },
      { faq: [
        ["Should I ever train to failure?", "Now and then, on safer exercises, usually on the last set. Doing it on everything leaves you more tired without much more to show for it. Don’t do it on squats or bench press without safety bars or someone spotting you."],
        ["The same weight felt much harder today. Why?", "Sleep, food, stress, heat and time of day all change it. That’s the point of the score. Hit the right effort, and let the weight move."],
        ["My plan has weights as well as RPE. Which wins?", "Start with the weight. If it’s more than a point off, change it and leave your coach a note."],
      ] },
      { care: "Stop if you have chest pain, feel faint or are unusually breathless. Call 999 if you get sudden chest pain that doesn’t go away, if it spreads to your arm, neck, jaw, back or stomach, or if it comes with sweating, sickness, light-headedness or breathlessness. If you haven’t exercised for a while or have a medical condition, speak to your GP before you start." },
    ],
    sources: [
      { label: "How close to failure? A review of the studies (2024)", url: "https://pubmed.ncbi.nlm.nih.gov/38970765/" },
      { label: "How well people guess their reps left: a review (2022)", url: "https://pubmed.ncbi.nlm.nih.gov/34542869/" },
      { label: "Adding reps or adding weight: a trial (2022)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9528903/" },
      { label: "RPE and reps in reserve for weight training: a review (2016)", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4961270/" },
      { label: "NHS: Physical activity guidelines for adults", url: "https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/" },
      { label: "NHS: Chest pain", url: "https://www.nhs.uk/symptoms/chest-pain/" },
    ],
  },
}

/** How long one takes to read, at an unhurried 200 words a minute, without the folded-away questions. */
export function minutesToRead({ blocks }: GuideArticleText) {
  const words = blocks.filter((b) => !("faq" in b)).map((b) => JSON.stringify(Object.values(b)).replace(/","/g, " ")).join(" ").split(/\s+/).length
  return Math.ceil(words / 200)
}
