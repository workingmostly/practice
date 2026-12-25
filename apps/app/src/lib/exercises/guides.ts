import "server-only"
import INSTRUCTIONS from "./instructions.json"
import type { Exercise, ExerciseGuide as Guide } from "./types"

/**
 * Practice's own guides, for the everyday exercises: [steps, tip]. The rest of the library uses the steps that come
 * with free-exercise-db (public domain), tidied up by `tidy` below.
 */
const OURS: Record<string, [steps: string[], tip: string]> = {
  "bench-press-barbell": [["Lie with your eyes under the bar, feet flat and shoulder blades squeezed together.", "Grip just wider than your shoulders. Lower the bar to your mid chest.", "Press back up until your arms are straight."], "Keep your wrists stacked over your elbows, and use a spotter or safety bars when it’s heavy."],
  "incline-bench-press-barbell": [["Set the bench to a low incline, about 30 degrees. Plant your feet and squeeze your shoulder blades together.", "Lower the bar to your upper chest.", "Press up until your arms are straight, finishing over your shoulders."], "Too steep an incline turns this into a shoulder press."],
  "bench-press-dumbbell": [["Lie back with a dumbbell in each hand, just outside your chest.", "Press both up until your arms are straight, without banging them together.", "Lower slowly until you feel a light stretch across your chest."], "Keep your elbows a little tucked, not straight out to the sides."],
  "incline-bench-press-dumbbell": [["Set the bench to about 30 degrees and sit back with the dumbbells at your upper chest.", "Press up and slightly in until your arms are straight.", "Lower slowly back to the sides of your chest."], "Keep your lower back close to the bench as it gets hard."],
  "chest-fly-dumbbell": [["Lie back with the dumbbells above your chest, palms facing each other and elbows slightly bent.", "Open your arms wide until you feel a stretch across your chest.", "Bring them back together the same way, as if hugging a barrel."], "Hold the same elbow bend throughout. Go lighter than you would for a press."],
  "cable-crossover": [["Set both pulleys high. Take a handle in each hand and step forward.", "With a slight bend in your elbows, sweep your hands down and together in front of you.", "Squeeze your chest, then let your arms open slowly."], "Move from your shoulders, not your elbows."],
  "push-up": [["Put your hands just wider than your shoulders, with your body in a straight line from head to heels.", "Bend your elbows and lower your chest close to the floor.", "Push the floor away until your arms are straight."], "If your hips sag, put your hands on a bench or your knees on the floor."],
  "dip": [["Hold yourself up on the bars with straight arms.", "Lean slightly forward and bend your elbows until your upper arms are about level with the floor.", "Press back up to straight arms."], "Only go as low as your shoulders are comfortable."],
  "overhead-press-barbell": [["Stand with the bar on the front of your shoulders, hands just outside them.", "Brace your stomach and squeeze your glutes, then press the bar straight up.", "Move your head through as it passes, and finish with the bar over the middle of your feet."], "If your back arches, the weight is too heavy."],
  "shoulder-press-dumbbell": [["Sit tall with a dumbbell at each shoulder, palms forward.", "Press up until your arms are straight.", "Lower slowly to about ear height."], "Keep your ribs down and your back against the pad."],
  "lateral-raise-dumbbell": [["Stand with a dumbbell in each hand and a slight bend in your elbows.", "Raise your arms out to the sides until they’re level with your shoulders.", "Lower slowly."], "Lead with your elbows. If you have to swing, go lighter."],
  "lateral-raise-cable": [["Stand side-on to a low pulley and hold the handle in your far hand.", "Raise your arm out to the side until it’s level with your shoulder.", "Lower slowly, keeping tension on the cable. Then switch sides."], "Stand still: only your arm should move."],
  "face-pull": [["Set a rope at about head height and step back with your arms straight.", "Pull the rope towards your face, with your elbows high and wide.", "Pause with your hands beside your ears, then return slowly."], "Think about pulling the rope apart as it reaches you."],
  "reverse-fly-dumbbell": [["Hinge at your hips until your chest faces the floor, dumbbells hanging down.", "With a slight bend in your elbows, raise your arms out to the sides.", "Squeeze your upper back, then lower slowly."], "Keep your chest still. Light weights work best here."],
  "pull-up": [["Hang from the bar with your palms facing away and your arms straight.", "Pull your elbows down until your chin is over the bar.", "Lower all the way under control."], "Use a band or assisted machine if you can’t yet do full reps."],
  "chin-up": [["Hang from the bar with your palms facing you, hands about shoulder width apart.", "Pull your chest towards the bar until your chin is over it.", "Lower slowly to straight arms."], "Start each rep by drawing your shoulders down."],
  "lat-pulldown": [["Sit with your thighs under the pads and hold the bar wider than your shoulders.", "Lean back slightly and pull the bar to your upper chest.", "Let it rise slowly until your arms are straight."], "Drive your elbows down, not back, and don’t rock."],
  "seated-row-cable": [["Sit tall with your feet braced, knees soft and arms straight.", "Pull the handle to your stomach, squeezing your shoulder blades together.", "Let your arms straighten slowly."], "Keep your chest up and your body still."],
  "bent-over-row-barbell": [["Hold the bar just outside your knees. Hinge forward with a flat back.", "Pull the bar to your lower ribs.", "Lower it until your arms are straight."], "If your chest keeps rising, use less weight."],
  "one-arm-row-dumbbell": [["Put one hand and the same knee on a bench, with your back flat.", "Pull the dumbbell towards your hip, keeping your elbow close.", "Lower it until your arm is straight. Then switch sides."], "Keep your shoulders level: don’t twist to lift it."],
  "chest-supported-row": [["Lie chest down on an incline bench with a dumbbell in each hand.", "Pull your elbows back and squeeze your shoulder blades together.", "Lower slowly until your arms are straight."], "Keep your chest on the pad the whole time."],
  "t-bar-row": [["Stand over the bar with knees soft. Hinge forward with a flat back.", "Pull the handle to your chest or stomach.", "Lower until your arms are straight."], "Keep your lower back still from start to finish."],
  "shrug-dumbbell": [["Stand tall with a dumbbell in each hand.", "Lift your shoulders straight up towards your ears.", "Pause, then lower slowly."], "Don’t roll your shoulders. Just up and down."],
  "deadlift-barbell": [["Stand with the bar over the middle of your feet. Bend down and grip it just outside your legs.", "Flatten your back, take a breath and brace.", "Push the floor away and stand up tall, keeping the bar close.", "Push your hips back to lower it the same way."], "Your hips and shoulders should rise together. Stop the set if your back starts to round."],
  "romanian-deadlift-barbell": [["Stand tall with the bar at your thighs and your knees soft.", "Push your hips back and slide the bar down your legs, keeping your back flat.", "Stop when you feel a stretch in your hamstrings, then push your hips forward to stand."], "It’s hips back, not chest down. The bar stays close to your legs."],
  "romanian-deadlift-dumbbell": [["Stand tall with the dumbbells in front of your thighs and your knees soft.", "Push your hips back and lower the dumbbells close to your legs.", "Stop at a hamstring stretch, then push your hips forward to stand."], "Keep your back flat and your neck in line with it."],
  "trap-bar-deadlift": [["Stand in the middle of the bar. Bend your hips and knees and take the handles.", "Lift your chest, flatten your back and brace.", "Push through your whole foot to stand tall, then lower under control."], "Think of pushing the floor away rather than pulling the bar up."],
  "hip-thrust-barbell": [["Sit with your upper back against a bench and a padded bar over your hips.", "Plant your feet so your shins are upright at the top.", "Push your hips up until your body is level, and squeeze your glutes.", "Lower slowly."], "Tuck your chin and keep your ribs down, so your lower back doesn’t arch."],
  "glute-bridge": [["Lie on your back with your knees bent and feet flat.", "Push through your heels and lift your hips until your body is straight from shoulders to knees.", "Squeeze your glutes, then lower slowly."], "If you feel it in your hamstrings, bring your feet closer."],
  "back-squat-barbell": [["Rest the bar across your upper back. Stand with your feet about shoulder width apart.", "Take a breath, brace, and sit down between your hips.", "Go as low as you can with a flat back, then drive up through your whole foot."], "Keep your knees in line with your toes, and set the safety bars just below your lowest point."],
  "front-squat-barbell": [["Rest the bar on the front of your shoulders with your elbows high.", "Brace, and sit straight down with your chest up.", "Drive up, leading with your elbows."], "If your elbows drop, the bar rolls forward. Keep them up."],
  "goblet-squat": [["Hold a dumbbell upright against your chest.", "Sit down between your knees, keeping your chest up.", "Push through your whole foot to stand."], "Let your elbows travel inside your knees at the bottom."],
  "hack-squat": [["Set your back and shoulders against the pads, feet about shoulder width apart.", "Release the handles and lower until your thighs are at least level with the platform.", "Push up without locking your knees hard."], "Keep your lower back and heels down."],
  "leg-press": [["Sit back with your feet about shoulder width apart on the platform.", "Release the handles and bend your knees towards your chest.", "Push back until your legs are nearly straight."], "Stop lowering before your hips lift off the seat."],
  "bulgarian-split-squat": [["Stand in front of a bench and rest the top of your back foot on it.", "Lower straight down until your back knee is just off the floor.", "Push through your front foot to stand. Finish the set, then switch legs."], "If you’re wobbly, start without weights and hold on to something."],
  "walking-lunge-dumbbell": [["Hold a dumbbell in each hand and take a long step forward.", "Lower until your back knee is just off the floor.", "Push through your front foot and step straight into the next one."], "Keep your chest up and your front knee over your foot."],
  "step-up-dumbbell": [["Hold a dumbbell in each hand and put one whole foot on a box.", "Push through that foot to stand up on the box.", "Step down slowly with control. Finish the set, then switch legs."], "Let the top leg do the work, without bouncing off the floor."],
  "leg-extension": [["Line your knees up with the machine’s pivot, with the pad just above your feet.", "Straighten your legs and squeeze your thighs.", "Lower slowly."], "Hold the handles so your hips stay down."],
  "lying-leg-curl": [["Lie face down with the pad just above your heels.", "Curl your heels towards your bottom.", "Lower slowly until your legs are nearly straight."], "Keep your hips pressed into the pad."],
  "seated-leg-curl": [["Sit back with the lower pad just above your heels and the top pad snug on your legs.", "Pull your heels down and under you.", "Let them come back up slowly."], "The slow return is as useful as the curl."],
  "nordic-curl": [["Kneel on something soft with your ankles held down.", "Keep a straight line from knees to head and lower yourself forward as slowly as you can.", "Catch yourself with your hands and push back up."], "These are hard, and make you sore. Start with just a few."],
  "hip-abduction": [["Sit back with the pads on the outside of your knees.", "Push your knees apart as far as is comfortable.", "Bring them back slowly, without letting the weights touch."], "Pause for a second with your knees wide."],
  "hip-adduction": [["Sit back with the pads on the inside of your knees.", "Squeeze your knees together.", "Let them open slowly to a comfortable stretch."], "Start light: these muscles strain easily if you rush."],
  "standing-calf-raise": [["Stand with the balls of your feet on the edge of a step or platform.", "Lower your heels until you feel a stretch.", "Rise as high as you can onto your toes and pause."], "Go slowly. Bouncing makes it easier, not better."],
  "seated-calf-raise": [["Sit with the pad across your lower thighs and the balls of your feet on the platform.", "Lower your heels to a stretch.", "Press up as high as you can and pause."], "Use the full range on every rep."],
  "bicep-curl-barbell": [["Stand tall holding the bar with your palms up, elbows at your sides.", "Curl the bar towards your shoulders.", "Lower slowly to straight arms."], "Keep your elbows still. If you’re leaning back, go lighter."],
  "bicep-curl-dumbbell": [["Stand with a dumbbell in each hand and your arms straight.", "Curl them up, turning your palms towards your shoulders.", "Lower slowly."], "Keep your elbows by your sides."],
  "hammer-curl": [["Stand with a dumbbell in each hand, palms facing each other.", "Curl them up without turning your wrists.", "Lower slowly."], "Hold the dumbbells like hammers the whole way."],
  "incline-curl": [["Sit back on an incline bench with your arms hanging straight down.", "Curl the dumbbells up, keeping your upper arms still.", "Lower slowly to a full stretch."], "You’ll need less weight than for a standing curl."],
  "preacher-curl": [["Rest the backs of your upper arms on the pad.", "Curl the weight towards your shoulders.", "Lower slowly until your arms are almost straight."], "Don’t drop into the bottom: that’s where it’s hardest on your elbows."],
  "triceps-pushdown": [["Stand facing a high pulley with your elbows by your sides.", "Push the handle down until your arms are straight.", "Let it rise slowly to about chest height."], "Only your forearms should move."],
  "overhead-triceps-extension": [["Face away from the pulley with the rope behind your head and your elbows bent.", "Straighten your arms up and forward.", "Bend your elbows slowly until you feel a stretch."], "Keep your elbows pointing forward and your ribs down."],
  "skullcrusher": [["Lie on a bench with the bar over your shoulders, arms straight.", "Bend only your elbows and lower the bar towards the top of your head.", "Straighten your arms to press it back up."], "Keep your elbows pointing at the ceiling. Start light."],
  "close-grip-bench": [["Lie on the bench and grip the bar about shoulder width apart.", "Lower it to your lower chest with your elbows close to your sides.", "Press back up to straight arms."], "Don’t grip narrower than your shoulders: it strains your wrists."],
  "plank": [["Rest on your forearms and toes, with your elbows under your shoulders.", "Make a straight line from your head to your heels.", "Squeeze your glutes, brace your stomach and keep breathing."], "Stop when your hips start to sag. Good seconds count, not extra ones."],
  "side-plank": [["Lie on your side and prop yourself up on your forearm or a straight arm, with your shoulder over it.", "Lift your hips so your body makes a straight line.", "Hold, then switch sides."], "To make it easier, bend your knees and rest on the lower one."],
  "hanging-leg-raise": [["Hang from a bar with straight arms.", "Raise your legs in front of you without swinging.", "Lower them slowly."], "Bend your knees if straight legs are too hard."],
  "cable-crunch": [["Kneel facing a high pulley and hold the rope beside your head.", "Curl your ribs down towards your hips.", "Come back up slowly."], "Keep your hips still: your stomach should do the pulling, not your arms."],
  "ab-wheel": [["Kneel with your hands on the wheel under your shoulders.", "Brace your stomach and roll forward as far as you can without your back arching.", "Pull the wheel back to the start."], "Start with short rolls and go further as you get stronger."],
  "dead-bug": [["Lie on your back with your arms up and your knees bent over your hips.", "Slowly reach one arm back and straighten the opposite leg, just above the floor.", "Return, then do the other side."], "Keep your lower back pressed into the floor."],
  "pallof-press": [["Stand side-on to a cable at chest height, holding the handle at your chest.", "Press it straight out in front of you and pause.", "Bring it back in. Finish the set, then face the other way."], "The cable will try to turn you. Don’t let it."],
  "farmers-carry": [["Pick up a heavy weight in each hand and stand tall.", "Walk with short, steady steps.", "Put them down with a flat back."], "Keep your shoulders back and don’t let the weights swing."],
  "kettlebell-swing": [["Stand with the kettlebell a little in front of you. Push your hips back and swing it between your legs.", "Snap your hips forward so it floats up to chest height.", "Let it fall, and push your hips back to catch it."], "It’s a hip movement, not a squat or an arm raise."],
  "power-clean": [["Start as for a deadlift, with the bar over the middle of your feet and your back flat.", "Lift it smoothly past your knees, then jump and shrug hard.", "Pull yourself under it and catch it on the front of your shoulders, elbows high.", "Stand up tall."], "Learn this one with a coach watching, and start with an empty bar."],
  "box-jump": [["Stand a short step from the box. Swing your arms back and bend your knees.", "Jump up and land softly with both whole feet on the box.", "Stand up tall, then step down."], "Step down rather than jumping. Pick a box you can land on quietly."],
  "rowing-machine": [["Start with your knees bent, arms straight and body leaning slightly forward.", "Push with your legs, then lean back, then pull the handle to your ribs.", "Go back the other way: arms, body, then legs."], "Most of the power comes from your legs."],
  "treadmill-run": [["Clip on the safety key and start at a walk.", "Build up to your pace with short, quick steps.", "Slow to a walk for a few minutes before you stop."], "Look ahead, relax your shoulders, and don’t hold the rails."],
  "assault-bike": [["Set the seat so your knee is slightly bent at the bottom of the pedal.", "Push and pull the handles as you pedal.", "Ease off gradually at the end."], "The harder you go, the harder it pushes back. Start slower than you think."],
}

const same = (a: string, b: string) => a.toLowerCase().replace(/[^a-z]/g, "") === b.toLowerCase().replace(/[^a-z]/g, "")

/** Cuts the filler from free-exercise-db's steps, and keeps each a sentence or two. */
export function tidy(steps: string[]): Guide {
  let tip: string | undefined
  const out = steps.flatMap((raw) => {
    const sentences = raw.replace(/\s+/g, " ").trim().match(/[^.!?]+(?:[.!?]+(?!\d)|$)/g) ?? []
    const kept = sentences.map((s) => s.trim()).filter((s) => {
      if (!/[a-z]{3}/i.test(s)) return false
      if (/^(this|that) (will be|is) your start(ing)? position/i.test(s) || /^repeat\b.*(recommended|prescribed|desired|repetitions|reps)/i.test(s)) return false
      if (/^variations?:/i.test(s) || /\bI (recommend|like|prefer|personally)\b|for the purposes of this discussion|calories|^(this|that) is one repetition/i.test(s)) return false
      if (/(until you complete|for) the (recommended|prescribed|desired) (amount|number|rep)/i.test(s) && s.length < 90) return false
      const t = /^tip:\s*(.+)/i.exec(s)
      if (t) { tip ??= t[1][0].toUpperCase() + t[1].slice(1); return false }
      return true
    })
    return kept.length ? [kept.join(" ").replace(/\(?note: ?/gi, "").replace(/your breathe/g, "you breathe").replace(/ \)/g, ")").replace(/[,;]? ?this will be your starting position\.?$/i, ".")] : []
  })
  return { steps: out.filter((s, i) => !out.slice(0, i).some((x) => same(x, s))), tip }
}

/** How to do an exercise from the library, or null for one of the coach's own. */
export function guideFor(ex: Pick<Exercise, "id" | "sourceId" | "custom">): Guide | null {
  const ours = OURS[ex.id]
  if (ours) return { steps: ours[0], tip: ours[1] }
  if (ex.custom) return null
  const steps = (INSTRUCTIONS as Record<string, string[]>)[ex.sourceId ?? ex.id]
  const g = steps?.length ? tidy(steps) : null
  return g?.steps.length ? g : null
}
