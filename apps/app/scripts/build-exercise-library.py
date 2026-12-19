"""
Builds Practice's exercise library from free-exercise-db (https://github.com/yuhonas/free-exercise-db),
whose data is public domain (the Unlicense). Its images are not cleared for reuse, so they're left out.

  python3 -I scripts/build-exercise-library.py path/to/exercises.json

Writes src/lib/exercises/library.json (what search and the builder need) and
src/lib/exercises/instructions.json (step-by-step instructions, loaded only where shown).
"""
import json, os, re, sys

EQUIPMENT = {
    "body only": "none", "barbell": "barbell", "e-z curl bar": "barbell", "dumbbell": "dumbbell", "cable": "cable",
    "machine": "machine", "kettlebells": "kettlebell", "bands": "resistance_band", "other": "other",
    "medicine ball": "other", "exercise ball": "other", "foam roll": "other", None: "none",
}
MUSCLE = {
    "abdominals": "abdominals", "abductors": "abductors", "adductors": "adductors", "biceps": "biceps", "calves": "calves",
    "chest": "chest", "forearms": "forearms", "glutes": "glutes", "hamstrings": "hamstrings", "lats": "lats",
    "lower back": "lower_back", "middle back": "upper_back", "neck": "traps", "quadriceps": "quadriceps",
    "shoulders": "shoulders", "traps": "traps", "triceps": "triceps",
}

def measure(x):
    eq, cat, force = x.get("equipment"), x.get("category"), x.get("force")
    if cat == "cardio":
        return "distance_duration"
    if cat == "stretching" or (force == "static" and eq in ("body only", None)):
        return "duration"
    if cat == "plyometrics" and eq in ("body only", None):
        return "reps_only"
    if eq in ("body only", None):
        return "bodyweight_reps"
    return "weight_reps"

def tidy(name):
    name = re.sub(r"\s+-\s+", ", ", name.strip())
    return re.sub(r"\s+", " ", name)

def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def main(src):
    data = json.load(open(src))
    here = os.path.join(os.path.dirname(__file__), "..", "src", "lib", "exercises")
    library, instructions = [], {}
    for x in data:
        if not x.get("primaryMuscles"):
            continue
        muscle = "cardio" if x.get("category") == "cardio" else MUSCLE[x["primaryMuscles"][0]]
        secondary = [MUSCLE[m] for m in x["primaryMuscles"][1:] + x.get("secondaryMuscles", []) if MUSCLE[m] != muscle]
        library.append({
            "id": "fx-" + slug(x["id"]),
            "name": tidy(x["name"]),
            "equipment": EQUIPMENT.get(x.get("equipment"), "other"),
            "muscle": muscle,
            "secondary": list(dict.fromkeys(secondary)),
            "measure": measure(x),
            "category": x.get("category"),
            "level": x.get("level"),
            "apps": {},
        })
        if x.get("instructions"):
            instructions["fx-" + slug(x["id"])] = x["instructions"]
    library.sort(key=lambda e: e["name"].lower())
    with open(os.path.join(here, "library.json"), "w") as f:
        json.dump(library, f, separators=(",", ":"), ensure_ascii=False)
    with open(os.path.join(here, "instructions.json"), "w") as f:
        json.dump(instructions, f, separators=(",", ":"), ensure_ascii=False)
    print(f"{len(library)} exercises, {len(instructions)} with instructions")

if __name__ == "__main__":
    main(sys.argv[1])
