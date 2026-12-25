/**
 * Practice's own templates: well-known, sensible programs a coach can start from. Each is only a starting
 * point: using one copies its days and exercises into a new program that's the coach's own. Loads are left
 * for the coach to set per client.
 *
 * Exercises are named as they are in the exercise library, so they match up (and reach Strong and Hevy);
 * a name that isn't there is kept as a custom exercise. Each exercise is [name, sets, reps, rest, notes?].
 * Only a few, one for each common need: a long list is harder to choose from than a blank page.
 * Plain data, so the gallery can show them without loading the exercise library.
 */
export type Row = [name: string, sets: number, reps: string, rest: string, notes?: string]
export type TemplateDay = { name: string; exercises: Row[] }

export type PracticeTemplate = {
  key: string
  name: string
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
    level: "Beginner", perWeek: 3, equipment: "Gym", weeks: 8,
    summary: "A simple start for clients new to the gym.",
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
    key: "upper_lower",
    name: "Upper / lower",
    level: "Intermediate", perWeek: 4, equipment: "Gym", weeks: null,
    summary: "Strength and size, for clients with some experience.",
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
    level: "Intermediate", perWeek: 6, equipment: "Gym", weeks: null,
    summary: "The classic split, for clients who train most days.",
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
    key: "glutes",
    name: "Glute focus",
    level: "Intermediate", perWeek: 3, equipment: "Gym", weeks: 10,
    summary: "Two lower days and one upper.",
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
    level: "Beginner", perWeek: 3, equipment: "Dumbbells and a bench", weeks: 8,
    summary: "Full-body sessions with one pair of dumbbells.",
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
    key: "runners_strength",
    name: "Strength for runners",
    level: "Intermediate", perWeek: 2, equipment: "Gym", weeks: 12,
    summary: "Two short sessions to fit around running.",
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
]

export const practiceTemplate = (key: string) => PRACTICE_TEMPLATES.find((t) => t.key === key)
