/**
 * Practice's own templates: well-known, sensible programs a coach can start from. Each is only a starting
 * point: using one copies its days and exercises into a new program that's the coach's own. Loads are left
 * for the coach to set per client.
 *
 * Exercises are named as they are in the exercise library, so they match up (and reach Strong and Hevy);
 * a name that isn't there is kept as a custom exercise. Each exercise is [name, sets, reps, rest, notes?].
 * Plain data, so the gallery can show them without loading the exercise library.
 */
export type Row = [name: string, sets: number, reps: string, rest: string, notes?: string]
export type TemplateDay = { name: string; exercises: Row[] }

export const TEMPLATE_GOALS = {
  start: "Getting started",
  strength: "Strength",
  muscle: "Muscle",
  home: "Home and minimal kit",
  conditioning: "Conditioning",
  running: "Runners",
} as const
export type TemplateGoal = keyof typeof TEMPLATE_GOALS

export type PracticeTemplate = {
  key: string
  name: string
  goal: TemplateGoal
  level: "Beginner" | "Intermediate" | "Advanced"
  /** Training days a week, which can be more than the number of different days (A/B alternating). */
  perWeek: number
  equipment: string
  summary: string
  weeks: number | null
  days: TemplateDay[]
}

export const PRACTICE_TEMPLATES: PracticeTemplate[] = [
  {
    key: "beginner_full_body",
    name: "Beginner full body",
    goal: "start", level: "Beginner", perWeek: 3, equipment: "Gym", weeks: 8,
    summary: "Two simple full-body sessions, alternated three days a week. Machines and dumbbells, easy to learn.",
    days: [
      { name: "Full body A", exercises: [
        ["Goblet squat", 3, "8–10", "90 s", "Sit between your heels, chest up"],
        ["Dumbbell bench press", 3, "8–10", "90 s"],
        ["Lat pulldown", 3, "10–12", "90 s"],
        ["Dumbbell Romanian deadlift", 3, "10", "90 s", "Soft knees, push the hips back"],
        ["Plank", 3, "30 s", "60 s"],
      ] },
      { name: "Full body B", exercises: [
        ["Leg press", 3, "10–12", "90 s"],
        ["Seated dumbbell shoulder press", 3, "8–10", "90 s"],
        ["Seated cable row", 3, "10–12", "90 s"],
        ["Glute bridge", 3, "12", "60 s"],
        ["Dead bug", 3, "8 each side", "60 s"],
      ] },
    ],
  },
  {
    key: "strength_balance",
    name: "Strength and balance",
    goal: "start", level: "Beginner", perWeek: 2, equipment: "Gym or home",
    weeks: 12,
    summary: "Gentle strength for older adults and anyone coming back to training: legs, posture, grip and balance.",
    days: [
      { name: "Session A", exercises: [
        ["Chair squat", 3, "8–10", "90 s", "Hands across the chest if you can"],
        ["Incline push-up", 3, "8–10", "90 s"],
        ["Seated cable row", 3, "10–12", "90 s"],
        ["Dumbbell step-up", 2, "8 each leg", "90 s", "Hold a rail if you need to"],
        ["Farmer's carry", 3, "20 m", "60 s"],
      ] },
      { name: "Session B", exercises: [
        ["Leg press", 3, "10–12", "90 s"],
        ["Seated dumbbell shoulder press", 3, "8–10", "90 s"],
        ["Lat pulldown", 3, "10–12", "90 s"],
        ["Glute bridge", 3, "10–12", "60 s"],
        ["Standing calf raise", 3, "12–15", "60 s"],
        ["Pallof press", 2, "10 each side", "60 s"],
      ] },
    ],
  },
  {
    key: "full_body",
    name: "Full body",
    goal: "muscle", level: "Intermediate", perWeek: 3, equipment: "Gym", weeks: null,
    summary: "Two heavier full-body days, alternated three times a week. Big lifts first, then accessories.",
    days: [
      { name: "Full body A", exercises: [
        ["Back squat", 3, "6–8", "2–3 min"],
        ["Bench press", 3, "6–8", "2–3 min"],
        ["Chest-supported row", 3, "8–10", "2 min"],
        ["Romanian deadlift", 3, "8–10", "2 min"],
        ["Plank", 3, "30–45 s", "60 s"],
      ] },
      { name: "Full body B", exercises: [
        ["Trap bar deadlift", 3, "5–6", "2–3 min"],
        ["Overhead press", 3, "6–8", "2 min"],
        ["Lat pulldown", 3, "8–10", "90 s"],
        ["Walking lunge", 3, "10 each leg", "90 s"],
        ["Farmer's carry", 3, "30 m", "90 s"],
      ] },
    ],
  },
  {
    key: "simple_strength",
    name: "Simple strength",
    goal: "strength", level: "Beginner", perWeek: 3, equipment: "Barbell", weeks: 12,
    summary: "Five sets of five on the main barbell lifts, alternating two days. Add a little weight each session.",
    days: [
      { name: "Workout A", exercises: [
        ["Back squat", 5, "5", "3 min", "Add 2.5 kg when every set is clean"],
        ["Bench press", 5, "5", "3 min"],
        ["Barbell row", 5, "5", "2 min"],
      ] },
      { name: "Workout B", exercises: [
        ["Back squat", 5, "5", "3 min"],
        ["Overhead press", 5, "5", "3 min"],
        ["Deadlift", 1, "5", "3 min", "One heavy set after warm-ups"],
      ] },
    ],
  },
  {
    key: "upper_lower",
    name: "Upper / lower",
    goal: "strength", level: "Intermediate", perWeek: 4, equipment: "Gym", weeks: null,
    summary: "Four days: a heavier and a lighter version of each. Good balance of strength and size.",
    days: [
      { name: "Upper A", exercises: [
        ["Bench press", 4, "5–6", "2–3 min"],
        ["Barbell row", 4, "6–8", "2 min"],
        ["Seated dumbbell shoulder press", 3, "8–10", "90 s"],
        ["Lat pulldown", 3, "10–12", "90 s"],
        ["Dumbbell curl", 2, "10–12", "60 s"],
        ["Triceps pushdown", 2, "10–12", "60 s"],
      ] },
      { name: "Lower A", exercises: [
        ["Back squat", 4, "5–6", "2–3 min"],
        ["Romanian deadlift", 3, "8–10", "2 min"],
        ["Bulgarian split squat", 3, "8–10 each leg", "90 s"],
        ["Lying leg curl", 3, "10–12", "60 s"],
        ["Standing calf raise", 3, "10–15", "60 s"],
      ] },
      { name: "Upper B", exercises: [
        ["Incline dumbbell press", 4, "8–10", "2 min"],
        ["Pull-up", 4, "6–10", "2 min", "Assisted or weighted as needed"],
        ["Seated cable row", 3, "10–12", "90 s"],
        ["Lateral raise", 3, "12–15", "60 s"],
        ["Face pull", 3, "12–15", "60 s"],
      ] },
      { name: "Lower B", exercises: [
        ["Deadlift", 3, "4–5", "3 min"],
        ["Leg press", 3, "10–12", "90 s"],
        ["Walking lunge", 3, "10 each leg", "90 s"],
        ["Seated leg curl", 3, "10–12", "60 s"],
        ["Hanging leg raise", 3, "10–12", "60 s"],
      ] },
    ],
  },
  {
    key: "push_pull_legs",
    name: "Push / pull / legs",
    goal: "muscle", level: "Intermediate", perWeek: 6, equipment: "Gym", weeks: null,
    summary: "The classic three-day rotation. Run it once a week, or twice through for six days.",
    days: [
      { name: "Push", exercises: [
        ["Bench press", 4, "6–8", "2–3 min"],
        ["Seated dumbbell shoulder press", 3, "8–10", "90 s"],
        ["Incline dumbbell press", 3, "8–12", "90 s"],
        ["Cable lateral raise", 3, "12–15", "60 s"],
        ["Overhead cable triceps extension", 3, "10–12", "60 s"],
      ] },
      { name: "Pull", exercises: [
        ["Pull-up", 4, "6–10", "2 min", "Assisted or weighted as needed"],
        ["Barbell row", 3, "8–10", "2 min"],
        ["Seated cable row", 3, "10–12", "90 s"],
        ["Face pull", 3, "12–15", "60 s"],
        ["Hammer curl", 3, "10–12", "60 s"],
      ] },
      { name: "Legs", exercises: [
        ["Back squat", 4, "6–8", "2–3 min"],
        ["Romanian deadlift", 3, "8–10", "2 min"],
        ["Leg press", 3, "10–12", "90 s"],
        ["Lying leg curl", 3, "10–12", "60 s"],
        ["Standing calf raise", 4, "10–15", "60 s"],
      ] },
    ],
  },
  {
    key: "body_part",
    name: "Body part split",
    goal: "muscle", level: "Advanced", perWeek: 3, equipment: "Gym", weeks: null,
    summary: "Three days, each focused on a few muscle groups, with plenty of volume for each.",
    days: [
      { name: "Chest and back", exercises: [
        ["Bench press", 4, "6–8", "2–3 min"],
        ["Pull-up", 4, "6–10", "2 min", "Assisted or weighted as needed"],
        ["Incline dumbbell press", 3, "8–12", "90 s"],
        ["Seated cable row", 3, "10–12", "90 s"],
        ["Cable crossover", 3, "12–15", "60 s"],
      ] },
      { name: "Legs", exercises: [
        ["Back squat", 4, "6–8", "2–3 min"],
        ["Romanian deadlift", 3, "8–10", "2 min"],
        ["Walking lunge", 3, "10 each leg", "90 s"],
        ["Leg extension", 3, "12–15", "60 s"],
        ["Standing calf raise", 4, "10–15", "60 s"],
      ] },
      { name: "Shoulders and arms", exercises: [
        ["Overhead press", 4, "6–8", "2 min"],
        ["Lateral raise", 3, "12–15", "60 s"],
        ["Reverse dumbbell fly", 3, "12–15", "60 s"],
        ["EZ-bar curl", 3, "8–12", "60 s"],
        ["Close-grip bench press", 3, "8–10", "90 s"],
      ] },
    ],
  },
  {
    key: "glutes",
    name: "Glute focus",
    goal: "muscle", level: "Intermediate", perWeek: 3, equipment: "Gym", weeks: 10,
    summary: "Two lower days built around the glutes, plus an upper day to keep things balanced.",
    days: [
      { name: "Glutes and hamstrings", exercises: [
        ["Hip thrust", 4, "8–10", "2 min", "Pause for a second at the top"],
        ["Romanian deadlift", 3, "8–10", "2 min"],
        ["Bulgarian split squat", 3, "10 each leg", "90 s", "Lean forward slightly"],
        ["Seated leg curl", 3, "10–12", "60 s"],
        ["Hip abduction", 3, "15–20", "60 s"],
      ] },
      { name: "Upper body", exercises: [
        ["Lat pulldown", 3, "10–12", "90 s"],
        ["Dumbbell bench press", 3, "8–10", "90 s"],
        ["Seated cable row", 3, "10–12", "90 s"],
        ["Lateral raise", 3, "12–15", "60 s"],
        ["Face pull", 3, "12–15", "60 s"],
      ] },
      { name: "Glutes and quads", exercises: [
        ["Back squat", 4, "6–8", "2–3 min"],
        ["Walking lunge", 3, "12 each leg", "90 s"],
        ["Leg press", 3, "10–12", "90 s", "Feet high on the platform"],
        ["Glute bridge", 3, "15", "60 s"],
        ["Cable crunch", 3, "12–15", "60 s"],
      ] },
    ],
  },
  {
    key: "dumbbells_home",
    name: "Dumbbells at home",
    goal: "home", level: "Beginner", perWeek: 3, equipment: "Dumbbells and a bench", weeks: 8,
    summary: "Three full-body sessions that only need a pair of dumbbells and something to lie on.",
    days: [
      { name: "Day 1", exercises: [
        ["Goblet squat", 3, "10–12", "90 s"],
        ["Dumbbell bench press", 3, "8–12", "90 s", "Or a floor press"],
        ["One-arm dumbbell row", 3, "10 each side", "60 s"],
        ["Dumbbell Romanian deadlift", 3, "10–12", "90 s"],
        ["Plank", 3, "30–45 s", "60 s"],
      ] },
      { name: "Day 2", exercises: [
        ["Walking lunge", 3, "10 each leg", "90 s"],
        ["Seated dumbbell shoulder press", 3, "8–12", "90 s"],
        ["Reverse dumbbell fly", 3, "12–15", "60 s"],
        ["Glute bridge", 3, "15", "60 s", "Dumbbell on the hips to make it harder"],
        ["Dead bug", 3, "8 each side", "60 s"],
      ] },
      { name: "Day 3", exercises: [
        ["Bulgarian split squat", 3, "8–10 each leg", "90 s"],
        ["Push-up", 3, "As many as you can", "90 s"],
        ["Dumbbell curl", 3, "10–12", "60 s"],
        ["Dumbbell step-up", 3, "10 each leg", "60 s"],
        ["Side plank", 2, "30 s each side", "45 s"],
      ] },
    ],
  },
  {
    key: "bodyweight",
    name: "Bodyweight anywhere",
    goal: "home", level: "Beginner", perWeek: 3, equipment: "None", weeks: 6,
    summary: "No kit at all. Short circuits for hotel rooms, holidays and busy weeks.",
    days: [
      { name: "Lower and core", exercises: [
        ["Bodyweight squat", 3, "15–20", "60 s"],
        ["Bodyweight walking lunge", 3, "10 each leg", "60 s"],
        ["Single leg glute bridge", 3, "10 each leg", "45 s"],
        ["Plank", 3, "45 s", "45 s"],
      ] },
      { name: "Upper and core", exercises: [
        ["Push-up", 4, "As many as you can, minus 2", "60 s"],
        ["Inverted row", 3, "8–12", "60 s", "Under a sturdy table"],
        ["Superman", 3, "12", "45 s"],
        ["Side plank", 2, "30 s each side", "45 s"],
      ] },
      { name: "Conditioning", exercises: [
        ["Burpees", 5, "10", "60 s"],
        ["Mountain climbers", 5, "30 s", "30 s"],
        ["Bodyweight squat", 3, "20", "45 s"],
      ] },
    ],
  },
  {
    key: "kettlebell",
    name: "Kettlebell conditioning",
    goal: "conditioning", level: "Intermediate", perWeek: 2, equipment: "One or two kettlebells", weeks: 8,
    summary: "Two sessions with a single bell: swings, carries and full-body strength in under 40 minutes.",
    days: [
      { name: "Power", exercises: [
        ["Kettlebell swing", 5, "15", "60 s", "Snap the hips, arms just guide the bell"],
        ["Goblet squat", 4, "10", "90 s"],
        ["Alternating kettlebell row", 3, "8 each side", "60 s"],
        ["Farmer's carry", 3, "40 m", "60 s"],
      ] },
      { name: "Strength", exercises: [
        ["Kettlebell Turkish Get-Up (Squat style)", 3, "2 each side", "90 s", "Slow and controlled"],
        ["Kettlebell thruster", 4, "8", "90 s"],
        ["Kettlebell one-legged deadlift", 3, "8 each leg", "60 s"],
        ["Kettlebell swing", 3, "20", "60 s"],
      ] },
    ],
  },
  {
    key: "hybrid",
    name: "Hybrid",
    goal: "conditioning", level: "Intermediate", perWeek: 2, equipment: "Gym", weeks: null,
    summary: "A heavy strength day and a hard conditioning day, for clients who want both.",
    days: [
      { name: "Strength", exercises: [
        ["Back squat", 4, "5", "2–3 min"],
        ["Bench press", 4, "5", "2–3 min"],
        ["Romanian deadlift", 3, "8", "2 min"],
        ["Pull-up", 3, "6–10", "2 min", "Assisted or weighted as needed"],
      ] },
      { name: "Conditioning", exercises: [
        ["Rowing machine", 8, "250 m", "90 s", "Hard effort, easy recovery"],
        ["Kettlebell swing", 4, "15", "60 s"],
        ["Sled push", 4, "20 m", "90 s"],
        ["Farmer's carry", 3, "40 m", "60 s"],
      ] },
    ],
  },
  {
    key: "runners_strength",
    name: "Strength for runners",
    goal: "running", level: "Intermediate", perWeek: 2, equipment: "Gym", weeks: 12,
    summary: "Two short sessions alongside running: single-leg strength, calves and hamstrings to stay injury-free.",
    days: [
      { name: "Strength A", exercises: [
        ["Bulgarian split squat", 3, "6–8 each leg", "90 s"],
        ["Dumbbell Romanian deadlift", 3, "8–10", "90 s"],
        ["Standing calf raise", 3, "12–15", "60 s", "Slow on the way down"],
        ["Box jump", 3, "5", "90 s", "Step down, don't jump down"],
        ["Side plank", 2, "30 s each side", "45 s"],
      ] },
      { name: "Strength B", exercises: [
        ["Trap bar deadlift", 3, "5", "2 min"],
        ["Dumbbell step-up", 3, "8 each leg", "90 s"],
        ["Nordic hamstring curl", 3, "4–6", "90 s", "Lower as slowly as you can"],
        ["Single leg glute bridge", 3, "10 each leg", "60 s"],
        ["Pallof press", 3, "10 each side", "60 s"],
      ] },
    ],
  },
  {
    key: "running",
    name: "Running base",
    goal: "running", level: "Beginner", perWeek: 3, equipment: "None", weeks: 8,
    summary: "Three runs a week: easy, intervals and a long run. Build the long run by about 10 minutes a week.",
    days: [
      { name: "Easy run", exercises: [["Easy run", 1, "30–40 min", "", "Conversational pace"]] },
      { name: "Intervals", exercises: [
        ["Warm-up jog", 1, "10 min", "", "Easy, then a few strides"],
        ["Hard intervals", 6, "3 min", "2 min", "Around 5 km pace, easy jog between"],
        ["Cool-down jog", 1, "10 min", ""],
      ] },
      { name: "Long run", exercises: [["Long run", 1, "60–90 min", "", "Easy pace"]] },
    ],
  },
]

export const practiceTemplate = (key: string) => PRACTICE_TEMPLATES.find((t) => t.key === key)
