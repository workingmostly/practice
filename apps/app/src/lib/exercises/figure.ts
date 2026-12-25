import type { Equipment, Exercise, Muscle } from "./types"

/**
 * Exercise illustrations, drawn rather than stored. A jointed figure is posed by angles, so every
 * pose keeps the same proportions, then drawn with tapered limbs: far-side limbs a shade lighter
 * for depth, the muscles the exercise works in colour, and the equipment in the figure's hands.
 *
 * Angles are in degrees: 0 points straight down, 90 forward (the figure faces right), 180 up.
 */

export type Pt = [number, number]
const dir = (a: number): Pt => [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)]
export const add = (p: Pt, a: number, len: number): Pt => { const d = dir(a); return [p[0] + d[0] * len, p[1] + d[1] * len] }
export const off = (p: Pt, x: number, y: number): Pt => [p[0] + x, p[1] + y]

export const LEN = { torso: 24, neck: 2.6, head: 5.3, upper: 13.5, fore: 12.5, thigh: 20, shin: 19, foot: 6 }

type Limb3 = [number, number, number]
type Limb2 = [number, number]

export type Joints = {
  hip: Pt; mid: Pt; shoulder: Pt; head: Pt; farShoulder: Pt; farHip: Pt
  elbow: Pt; hand: Pt; farElbow: Pt; farHand: Pt
  knee: Pt; ankle: Pt; toe: Pt; farKnee: Pt; farAnkle: Pt; farToe: Pt
  /** The middle of the shoulders and hips. The same as the near side, except from the front. */
  neck: Pt; pelvis: Pt
}

export type Prop =
  | { kind: "block"; at: Pt; w: number; h: number; angle?: number; r?: number; tone?: "pad" | "frame" }
  | { kind: "bar"; a: Pt; b: Pt; w?: number }
  | { kind: "cable"; from: Pt; to: Pt }
  | { kind: "wheel"; at: Pt; r: number }

export type Pose = {
  torso: number
  head?: number
  arm: Limb2
  farArm?: Limb2
  leg: Limb3
  farLeg?: Limb3
  /** Seen from the front rather than the side: near is the figure's left, on our right. */
  front?: boolean
  /** How long the limbs look, for ones pointing towards us: 1 is full length. */
  armLen?: Limb2; legLen?: Limb2; torsoLen?: number; neckLen?: number
  /** Fixed equipment: benches, bars, machines. */
  props?: (j: Joints) => Prop[]
  /** Where a held weight sits. */
  load?: (j: Joints) => Pt[]
  /** The weight sits behind the body (a bar across the back). */
  loadBehind?: boolean
  /** Where a cable runs to, when the exercise uses one. */
  cable?: (j: Joints) => Pt
  /** Stands on the floor (the default), or hangs, framed in the middle. */
  floor?: boolean
}

export const bench = (top: Pt, w: number, legH: number): Prop[] => [
  { kind: "block", at: [top[0], top[1] + 1.6], w, h: 3.2, r: 1.6, tone: "pad" },
  { kind: "bar", a: [top[0] - w / 2 + 4, top[1] + 3], b: [top[0] - w / 2 + 4, top[1] + legH], w: 2.2 },
  { kind: "bar", a: [top[0] + w / 2 - 4, top[1] + 3], b: [top[0] + w / 2 - 4, top[1] + legH], w: 2.2 },
]
/** A pad lying along the back, whatever angle the torso is at. */
export const backrest = (j: Joints, torso: number, len = 26): Prop => {
  const c = add(add(j.hip, torso, LEN.torso * 0.5), torso + 90, 7.4)
  return { kind: "block", at: c, w: 3.4, h: len, angle: 180 - torso, r: 1.7, tone: "pad" }
}
export const seat = (j: Joints, back = true, torso = 180): Prop[] => {
  const top: Pt = [j.hip[0] + 3, j.hip[1] + 5.6]
  const legH = j.ankle[1] + 2 - top[1]
  return [
    ...bench([top[0], top[1]], 16, legH),
    ...(back ? [backrest(j, torso, 22)] : []),
  ]
}

export const POSES = {
  squat: {
    torso: 148, head: 172, arm: [-62, 150], farArm: [-56, 156], leg: [80, -20, 90], farLeg: [86, -16, 90],
    load: (j) => [off(j.shoulder, -6.5, -1.5)], loadBehind: true,
  },
  gobletSquat: {
    torso: 160, head: 172, arm: [28, 168], farArm: [36, 172], leg: [80, -20, 90], farLeg: [86, -16, 90],
    load: (j) => [off(j.hand, 1, -1)],
  },
  deadlift: {
    torso: 124, head: 145, arm: [0, 0], farArm: [3, 3], leg: [62, -15, 90], farLeg: [58, -12, 90],
    load: (j) => [j.hand],
  },
  rdl: {
    torso: 132, head: 150, arm: [2, 2], farArm: [5, 5], leg: [40, -4, 90], farLeg: [36, -2, 90],
    load: (j) => [j.hand],
  },
  lunge: {
    torso: 180, arm: [2, 2], farArm: [-4, -4], leg: [80, 0, 90], farLeg: [-8, -96, 12],
    load: (j) => [j.hand],
  },
  hipThrust: {
    torso: -88, head: -112, arm: [128, 76], farArm: [124, 72], leg: [92, 0, 90], farLeg: [96, 4, 90],
    props: (j) => bench([j.shoulder[0] - 2, j.shoulder[1] + 5.4], 18, j.ankle[1] + 2 - j.shoulder[1] - 5.4),
    load: (j) => [off(j.hip, 1.5, -8)],
  },
  legPress: {
    torso: -128, head: -150, arm: [18, 70], farArm: [22, 74], leg: [138, 112, 172], farLeg: [130, 104, 166],
    props: (j) => [
      backrest(j, -128, 30),
      { kind: "block", at: add(j.toe, 172, 2.4), w: 3.4, h: 18, angle: 180 - (112 + 90), r: 1.7, tone: "frame" },
      { kind: "bar", a: add(j.toe, 172, 2.4), b: [j.toe[0] + 10, j.hip[1] + 14], w: 2.2 },
      { kind: "bar", a: add(j.hip, 0, 7), b: [j.hip[0] - 4, j.hip[1] + 14], w: 2.2 },
    ],
    floor: true,
  },
  legExtension: {
    torso: 180, arm: [12, 40], farArm: [16, 44], leg: [90, 76, 160], farLeg: [92, 60, 150],
    props: (j) => [...seat(j), { kind: "wheel", at: off(j.ankle, 1.5, 3.8), r: 2.6 }],
  },
  legCurl: {
    torso: -90, head: -100, arm: [10, 40], farArm: [14, 44], leg: [90, 152, 66], farLeg: [92, 140, 54],
    props: (j) => [
      { kind: "block", at: [j.hip[0] - 2, j.hip[1] + 6.6], w: 50, h: 3.2, r: 1.6, tone: "pad" },
      { kind: "bar", a: [j.hip[0] - 18, j.hip[1] + 8.4], b: [j.hip[0] - 18, j.hip[1] + 24], w: 2.2 },
      { kind: "bar", a: [j.hip[0] + 14, j.hip[1] + 8.4], b: [j.hip[0] + 14, j.hip[1] + 24], w: 2.2 },
      { kind: "wheel", at: off(j.ankle, -2.6, 2.6), r: 2.6 },
    ],
  },
  calfRaise: {
    torso: 180, arm: [4, 8], farArm: [-4, 2], leg: [2, -2, 48], farLeg: [-2, -4, 44],
    props: (j) => [{ kind: "block", at: off(j.toe, -3, 3.6), w: 14, h: 4.4, r: 1.2, tone: "frame" }],
    load: (j) => [j.hand],
  },
  bench: {
    torso: -90, head: -96, arm: [176, 180], farArm: [178, 182], leg: [74, -6, 90], farLeg: [80, -2, 90],
    props: (j) => bench([j.hip[0] - 14, j.hip[1] + 5.6], 34, j.ankle[1] + 2 - j.hip[1] - 5.6),
    load: (j) => [j.hand],
  },
  incline: {
    torso: -122, head: -132, arm: [168, 172], farArm: [170, 174], leg: [80, -6, 90], farLeg: [86, -2, 90],
    props: (j) => [
      backrest(j, -122, 30),
      { kind: "block", at: [j.hip[0] + 2, j.hip[1] + 6.4], w: 14, h: 3.2, r: 1.6, tone: "pad" },
      { kind: "bar", a: [j.hip[0] - 2, j.hip[1] + 8], b: [j.hip[0] - 2, j.ankle[1] + 2], w: 2.2 },
    ],
    load: (j) => [j.hand],
  },
  cableFly: {
    torso: 166, head: 172, arm: [62, 74], farArm: [52, 66], leg: [16, 4, 90], farLeg: [-14, -18, 90],
    cable: (j) => off(j.shoulder, -24, -16),
  },
  pushup: {
    torso: 108, head: 112, arm: [-2, -2], farArm: [2, 2], leg: [-72, -72, 4], farLeg: [-73, -73, 4],
  },
  dip: {
    torso: 168, head: 172, arm: [-6, 2], farArm: [-2, 6], leg: [16, -50, 40], farLeg: [10, -60, 30], floor: false,
    props: (j) => [
      { kind: "bar", a: off(j.hand, -8, 1.8), b: off(j.hand, 10, 1.8), w: 2.6 },
      { kind: "bar", a: off(j.hand, 8, 1.8), b: off(j.hand, 8, 22), w: 2.2 },
    ],
  },
  overheadPress: {
    torso: 180, arm: [172, 182], farArm: [174, 184], leg: [2, -2, 90], farLeg: [-4, -4, 90],
    load: (j) => [j.hand],
  },
  seatedPress: {
    torso: 180, arm: [164, 186], farArm: [168, 190], leg: [90, 0, 90], farLeg: [94, 4, 90],
    props: (j) => seat(j),
    load: (j) => [j.hand],
  },
  raise: {
    torso: 180, arm: [88, 92], farArm: [80, 86], leg: [2, -2, 90], farLeg: [-4, -4, 90],
    load: (j) => [j.hand],
  },
  row: {
    torso: 114, head: 132, arm: [-24, 22], farArm: [-6, 4], leg: [32, -10, 90], farLeg: [28, -8, 90],
    load: (j) => [j.hand],
  },
  seatedRow: {
    torso: 184, arm: [-34, 84], farArm: [-30, 80], leg: [82, 66, 160], farLeg: [86, 70, 164],
    props: (j) => [
      { kind: "block", at: [j.hip[0] - 1, j.hip[1] + 6.4], w: 18, h: 3.2, r: 1.6, tone: "pad" },
      { kind: "block", at: off(j.toe, 1.6, 0), w: 3, h: 12, angle: 16, r: 1.5, tone: "frame" },
    ],
    cable: (j) => [j.toe[0] + 8, j.hand[1] + 4],
  },
  pulldown: {
    torso: 192, head: 186, arm: [150, 176], farArm: [154, 180], leg: [90, 0, 90], farLeg: [94, 4, 90],
    props: (j) => [...seat(j, false), { kind: "bar", a: off(j.hand, -7, -1), b: off(j.hand, 7, -1), w: 2.4 }],
    cable: (j) => off(j.hand, 0, -22),
  },
  pullup: {
    torso: 178, head: 182, arm: [150, 192], farArm: [154, 196], leg: [14, -52, 40], farLeg: [6, -62, 30], floor: false,
    props: (j) => [{ kind: "bar", a: off(j.hand, -16, -1.4), b: off(j.hand, 16, -1.4), w: 2.6 }],
  },
  hangingRaise: {
    torso: 180, arm: [180, 180], farArm: [182, 182], leg: [90, 90, 160], farLeg: [86, 86, 156], floor: false,
    props: (j) => [{ kind: "bar", a: off(j.hand, -16, -1.4), b: off(j.hand, 16, -1.4), w: 2.6 }],
  },
  curl: {
    torso: 180, arm: [-6, 128], farArm: [-2, 96], leg: [3, -2, 90], farLeg: [-4, -5, 90],
    load: (j) => [j.hand],
  },
  pushdown: {
    torso: 170, head: 174, arm: [-6, 20], farArm: [-2, 26], leg: [4, -2, 90], farLeg: [-6, -6, 90],
    cable: (j) => off(j.hand, 6, -44),
  },
  overheadExtension: {
    torso: 180, arm: [166, -40], farArm: [170, -34], leg: [2, -2, 90], farLeg: [-6, -6, 90],
    load: (j) => [j.hand],
  },
  plank: {
    torso: 96, head: 100, arm: [0, 90], farArm: [3, 92], leg: [-80, -80, 16], farLeg: [-81, -81, 16],
  },
  crunch: {
    torso: -116, head: -128, arm: [116, 104], farArm: [112, 100], leg: [136, 22, 90], farLeg: [130, 18, 90],
  },
  carry: {
    torso: 180, arm: [2, 0], farArm: [-2, -2], leg: [18, 4, 90], farLeg: [-16, -30, 70],
    load: (j) => [j.hand],
  },
  swing: {
    torso: 146, head: 160, arm: [84, 86], farArm: [80, 82], leg: [16, -6, 90], farLeg: [12, -4, 90],
    load: (j) => [off(j.hand, 2, 2)],
  },
  run: {
    torso: 168, head: 174, arm: [-38, 52], farArm: [42, 132], leg: [66, -6, 100], farLeg: [-30, -88, 20],
  },
  cycle: {
    torso: 124, head: 150, arm: [62, 84], farArm: [58, 80], leg: [64, -12, 100], farLeg: [118, 30, 110],
    props: (j) => [
      { kind: "block", at: off(j.hip, -1, 5.2), w: 10, h: 3, r: 1.5, tone: "pad" },
      { kind: "bar", a: off(j.hip, 0, 6), b: off(j.hip, 8, 24), w: 2.4 },
      { kind: "bar", a: off(j.hand, 0, 1.4), b: off(j.hip, 18, 24), w: 2.4 },
      { kind: "wheel", at: off(j.hip, 18, 22), r: 7 },
    ],
  },
  rower: {
    torso: 186, arm: [-30, 86], farArm: [-26, 82], leg: [84, 68, 164], farLeg: [88, 72, 168],
    props: (j) => [
      { kind: "block", at: [j.hip[0] - 1, j.hip[1] + 6.2], w: 10, h: 3, r: 1.5, tone: "pad" },
      { kind: "bar", a: [j.hip[0] - 10, j.hip[1] + 8.4], b: [j.toe[0] + 16, j.hip[1] + 8.4], w: 2.2 },
      { kind: "wheel", at: [j.toe[0] + 12, j.hand[1] + 3], r: 6 },
    ],
    cable: (j) => [j.toe[0] + 12, j.hand[1] + 3],
  },
  jump: {
    torso: 158, head: 168, arm: [-60, -20], farArm: [-54, -14], leg: [112, -4, 96], farLeg: [106, -10, 92],
    props: (j) => [{ kind: "block", at: [j.toe[0] + 4, j.ankle[1] + 13], w: 18, h: 20, r: 2, tone: "frame" }],
  },
  stretch: {
    torso: 118, head: 128, arm: [96, 92], farArm: [92, 88], leg: [90, 90, 170], farLeg: [92, 92, 172],
  },
} satisfies Record<string, Pose>

export type PoseName = keyof typeof POSES

// ---- which pose an exercise gets ----

const RULES: [RegExp, PoseName][] = [
  [/stretch|yoga|mobility|pose\b|foam roll|-smr/, "stretch"],
  [/hanging (leg|knee)|toes to bar|knees to elbows/, "hangingRaise"],
  [/pull[- ]?up|chin[- ]?up|muscle[- ]?up/, "pullup"],
  [/pulldown|pull-down|lat pull|straight[- ]arm/, "pulldown"],
  [/rowing|rower|ergometer/, "rower"],
  [/upright.*\brow|reverse (machine )?fly|rear delt|face pull/, "raise"],
  [/seated (cable )?row|cable rows?\b|low row|seated row/, "seatedRow"],
  [/\brows?\b/, "row"],
  [/glute[- ]ham|leg curl|hamstring curl|nordic/, "legCurl"],
  [/glute kickback|donkey kick|hip thrust|glute bridge|bridge|pull through/, "hipThrust"],
  [/romanian|\brdl\b|stiff[- ]leg|good morning|back extension|hyperextension/, "rdl"],
  [/deadlift|rack pull/, "deadlift"],
  [/\bsled\b/, "run"],
  [/leg press|hack squat/, "legPress"],
  [/leg extension/, "legExtension"],
  [/calf|calves/, "calfRaise"],
  [/lunge|split squat|step[- ]?up/, "lunge"],
  [/goblet/, "gobletSquat"],
  [/squat|thruster|wall sit/, "squat"],
  [/crunch|sit[- ]?up|twist|v[- ]?up|rollout|ab wheel|leg raise|flutter|heel touch/, "crunch"],
  [/curl/, "curl"],
  [/push[- ]?up|press[- ]?up/, "pushup"],
  [/\bdips?\b/, "dip"],
  [/skull|crusher|overhead.*extension|extension.*(overhead|behind)|lying.*(triceps|extension)|french press/, "overheadExtension"],
  [/pushdown|push-down|press-?down|kickback|triceps? extension/, "pushdown"],
  [/crossover|cable fly|cable flye|standing fly/, "cableFly"],
  [/incline/, "incline"],
  [/bench press|chest press|floor press|decline|\bfly\b|flye|flyes|flys|butterfly|pec deck|pullover/, "bench"],
  [/raise/, "raise"],
  [/seated.*press|dumbbell shoulder press|arnold/, "seatedPress"],
  [/shoulder press|overhead press|military|push press|jerk|press\b/, "overheadPress"],
  [/shrug|carry|farmer|suitcase|\bwalk/, "carry"],
  [/swing|clean|snatch|burpee/, "swing"],
  [/plank|hollow|dead bug|bird dog|mountain climber/, "plank"],
  [/\brun|sprint|jog|treadmill|stair|step mill/, "run"],
  [/bike|cycl|spin|elliptical/, "cycle"],
  [/jump|skip|\bhops?\b|bound/, "jump"],
]

const BY_MUSCLE: Record<Muscle, PoseName> = {
  chest: "bench", shoulders: "overheadPress", triceps: "pushdown", biceps: "curl", forearms: "curl",
  lats: "pulldown", upper_back: "row", lower_back: "rdl", traps: "carry",
  quadriceps: "squat", hamstrings: "legCurl", glutes: "hipThrust", calves: "calfRaise",
  adductors: "squat", abductors: "lunge", abdominals: "crunch", cardio: "run", full_body: "swing",
}

/** The pose its name points to, if any. */
export function poseByName(name: string): PoseName | null {
  const n = name.toLowerCase()
  for (const [re, pose] of RULES) if (re.test(n)) return pose
  return null
}

/** The pose for a library exercise: by name, or failing that by the muscle it works. */
export function poseFor(ex: Pick<Exercise, "name" | "muscle" | "category">): PoseName {
  if (ex.category === "stretching") return "stretch"
  return poseByName(ex.name) ?? BY_MUSCLE[ex.muscle]
}

// ---- drawing ----

type Part = "torsoUpper" | "torsoLower" | "shoulderCap" | "upper" | "fore" | "thigh" | "shin"
const WORKS: Record<Muscle, Part[]> = {
  chest: ["torsoUpper"], lats: ["torsoUpper"], upper_back: ["torsoUpper"], traps: ["torsoUpper"],
  lower_back: ["torsoLower"], abdominals: ["torsoLower"],
  shoulders: ["shoulderCap"], biceps: ["upper"], triceps: ["upper"], forearms: ["fore"],
  quadriceps: ["thigh"], hamstrings: ["thigh"], glutes: ["thigh", "torsoLower"], adductors: ["thigh"], abductors: ["thigh"],
  calves: ["shin"], cardio: ["thigh", "shin"], full_body: ["thigh", "torsoUpper", "torsoLower"],
}

const HUE: Record<Muscle, number | null> = {
  chest: 45, shoulders: 45, triceps: 45,
  lats: 240, upper_back: 240, lower_back: 240, traps: 240, biceps: 240, forearms: 240,
  quadriceps: 150, hamstrings: 150, glutes: 150, calves: 150, adductors: 150, abductors: 150,
  abdominals: 300, full_body: null, cardio: null,
}

export type Shape =
  | { t: "cap"; a: Pt; b: Pt; ra: number; rb: number; fill: string; outline?: boolean }
  | { t: "circle"; c: Pt; r: number; fill: string; stroke?: string; sw?: number; outline?: boolean }
  | { t: "rect"; c: Pt; w: number; h: number; r: number; angle: number; fill: string }
  | { t: "line"; a: Pt; b: Pt; w: number; stroke: string }
  | { t: "ellipse"; c: Pt; rx: number; ry: number; fill: string }

export type Figure = { bg: string; outline: number; shapes: Shape[] }

function palette(muscle: Muscle) {
  const h = HUE[muscle]
  const c = (l: number, ch: number) => (h === null ? `oklch(${l} ${ch * 0.15} 70)` : `oklch(${l} ${ch} ${h})`)
  return {
    bg: c(0.955, 0.028),
    shadow: c(0.9, 0.03),
    body: c(0.39, 0.035),
    bodyFar: c(0.66, 0.03),
    work: h === null ? "oklch(0.7 0.13 60)" : c(0.68, 0.135),
    workFar: h === null ? "oklch(0.82 0.08 60)" : c(0.81, 0.08),
    kit: c(0.26, 0.02),
    kitSoft: c(0.5, 0.025),
    pad: c(0.83, 0.035),
    frame: c(0.72, 0.03),
  }
}

export function joints(p: Pose): Joints {
  const pelvis: Pt = [0, 0]
  const neck = add(pelvis, p.torso, LEN.torso * (p.torsoLen ?? 1))
  const mid = add(pelvis, p.torso, LEN.torso * 0.48 * (p.torsoLen ?? 1))
  const head = add(neck, p.head ?? p.torso, (LEN.neck + (p.front ? 4.4 : 0)) * (p.neckLen ?? 1) + LEN.head)
  const [ua, fa] = p.arm
  const [fua, ffa] = p.farArm ?? p.arm
  const [th, sh, ft] = p.leg
  const [fth, fsh, fft] = p.farLeg ?? p.leg
  const [ul, fl] = p.armLen ?? [1, 1]
  const [tl, sl] = p.legLen ?? [1, 1]
  // From the side, far limbs start a touch behind the near ones, for depth.
  const shoulder = p.front ? off(neck, 8, 1.4) : neck
  const farShoulder = p.front ? off(neck, -8, 1.4) : off(neck, -1.3, -0.4)
  const hip = p.front ? off(pelvis, 4.2, 0) : pelvis
  const farHip = p.front ? off(pelvis, -4.2, 0) : off(pelvis, -1.3, -0.4)
  const elbow = add(shoulder, ua, LEN.upper * ul)
  const farElbow = add(farShoulder, fua, LEN.upper * ul)
  const knee = add(hip, th, LEN.thigh * tl)
  const farKnee = add(farHip, fth, LEN.thigh * tl)
  const ankle = add(knee, sh, LEN.shin * sl)
  const farAnkle = add(farKnee, fsh, LEN.shin * sl)
  const foot = p.front ? LEN.foot * 0.55 : LEN.foot
  return {
    hip, mid, shoulder, head, farShoulder, farHip, neck, pelvis,
    elbow, hand: add(elbow, fa, LEN.fore * fl), farElbow, farHand: add(farElbow, ffa, LEN.fore * fl),
    knee, ankle, toe: add(ankle, ft, foot), farKnee, farAnkle, farToe: add(farAnkle, fft, foot),
  }
}

/** Draws the exercise as shapes in a 100 × 100 box. */
export function drawFigure(ex: Drawn, poseName = poseFor(ex)): Figure {
  const pose: Pose = POSES[poseName]
  const j = joints(pose)
  return placeFigure(ex, figureShapes(ex, pose, j), pose.floor !== false)
}

/** What's needed of an exercise to draw it. */
export type Drawn = Pick<Exercise, "name" | "muscle" | "category" | "equipment">

/** The figure's parts, wherever its joints are, before it's framed. `also` are other muscles to pick out. */
export function figureShapes(ex: Drawn, pose: Pose, j: Joints, kit?: { props: Prop[]; loads: Pt[]; anchor?: Pt }, also: Muscle[] = []): Shape[] {
  const col = palette(ex.muscle)
  const works = new Set([ex.muscle, ...also].flatMap((m) => WORKS[m]))
  const near: Shape[] = []
  const far: Shape[] = []
  const kitBehind: Shape[] = []
  const kitFront: Shape[] = []

  const tone = (part: Part, far = false) => { const isFar = far && !pose.front; return (works.has(part) ? (isFar ? col.workFar : col.work) : isFar ? col.bodyFar : col.body) }
  const cap = (list: Shape[], a: Pt, b: Pt, ra: number, rb: number, fill: string, outline = false) => list.push({ t: "cap", a, b, ra, rb, fill, outline })

  // Far side first, a shade lighter.
  cap(far, j.farShoulder, j.farElbow, 3, 2.5, tone("upper", true))
  cap(far, j.farElbow, j.farHand, 2.4, 1.8, tone("fore", true))
  far.push({ t: "circle", c: j.farHand, r: 2.1, fill: tone("fore", true) })
  cap(far, j.farHip, j.farKnee, 4.3, 3.2, tone("thigh", true))
  cap(far, j.farKnee, j.farAnkle, 3.1, 2.1, tone("shin", true))
  cap(far, j.farAnkle, j.farToe, 2.1, 1.5, pose.front ? col.body : col.bodyFar)

  // Body, then the near limbs.
  const lower = () => cap(near, j.pelvis, j.mid, pose.front ? 6.8 : 5.4, pose.front ? 6.4 : 5.5, tone("torsoLower"))
  const upper = () => cap(near, j.mid, j.neck, pose.front ? 6.4 : 5.5, pose.front ? 8 : 6.1, tone("torsoUpper"))
  // From the front the stomach would be hidden by the chest, so it goes on top.
  if (pose.front) { upper(); lower() } else { lower(); upper() }
  // Bowed towards us, there's no neck to see.
  const bowed = pose.front && pose.head === 0
  cap(near, bowed ? j.head : pose.front ? add(j.neck, pose.torso, 5) : j.neck, pose.front ? j.head : add(j.neck, pose.head ?? pose.torso, LEN.neck + 1.5), 2.3, 2.1, col.body)
  near.push({ t: "circle", c: j.head, r: LEN.head, fill: col.body, outline: pose.front })
  // Near limbs get a hairline in the background colour, so they read against the body.
  cap(near, j.ankle, j.toe, 2.2, 1.6, col.body, true)
  cap(near, j.knee, j.ankle, 3.3, 2.2, tone("shin"), true)
  cap(near, j.hip, j.knee, 4.6, 3.3, tone("thigh"), true)
  cap(near, j.elbow, j.hand, 2.5, 1.9, tone("fore"), true)
  near.push({ t: "circle", c: j.hand, r: 2.2, fill: tone("fore"), outline: true })
  cap(near, j.shoulder, j.elbow, 3.2, 2.6, tone("upper"), true)
  if (works.has("shoulderCap")) {
    cap(near, j.shoulder, add(j.shoulder, pose.arm[0], 4.5), 4.1, 3.2, col.work, true)
    if (pose.front) cap(near, j.farShoulder, add(j.farShoulder, (pose.farArm ?? pose.arm)[0], 4.5), 4.1, 3.2, col.work, true)
  }

  // Fixed equipment sits behind the figure.
  for (const p of kit?.props ?? pose.props?.(j) ?? []) {
    if (p.kind === "block") kitBehind.push({ t: "rect", c: p.at, w: p.w, h: p.h, r: p.r ?? 1.5, angle: p.angle ?? 0, fill: p.tone === "frame" ? col.frame : col.pad })
    else if (p.kind === "bar") kitBehind.push({ t: "line", a: p.a, b: p.b, w: p.w ?? 2.4, stroke: col.kitSoft })
    else if (p.kind === "wheel") kitBehind.push({ t: "circle", c: p.at, r: p.r, fill: col.pad, stroke: col.kitSoft, sw: 1.6 })
    else kitBehind.push({ t: "line", a: p.from, b: p.to, w: 0.9, stroke: col.kitSoft })
  }

  // What's in their hands depends on the equipment.
  const loads = kit?.loads ?? pose.load?.(j) ?? []
  const eq: Equipment = ex.equipment
  const kitLoad = pose.loadBehind ? kitBehind : kitFront
  for (const at of loads) {
    if (eq === "barbell" || eq === "plate") {
      kitLoad.push({ t: "circle", c: at, r: 8.4, fill: col.kit })
      kitLoad.push({ t: "circle", c: at, r: 5.6, fill: "none", stroke: col.kitSoft, sw: 0.8 })
      kitLoad.push({ t: "circle", c: at, r: 1.5, fill: col.kitSoft })
    } else if (eq === "dumbbell") {
      kitLoad.push({ t: "circle", c: at, r: 3.9, fill: col.kit })
      kitLoad.push({ t: "circle", c: at, r: 1.2, fill: col.kitSoft })
    } else if (eq === "kettlebell") {
      kitLoad.push({ t: "circle", c: off(at, 0, 4.4), r: 4.4, fill: col.kit })
      kitLoad.push({ t: "circle", c: off(at, 0, 0.6), r: 2.1, fill: "none", stroke: col.kit, sw: 1.3 })
    }
  }
  const anchor = kit ? kit.anchor : pose.cable?.(j)
  if (anchor && (eq === "cable" || eq === "machine" || eq === "resistance_band" || pose.cable || kit)) {
    kitBehind.push({ t: "line", a: j.hand, b: anchor, w: 0.9, stroke: col.kitSoft })
    kitBehind.push({ t: "circle", c: anchor, r: 2.2, fill: col.pad, stroke: col.kitSoft, sw: 1.2 })
  }

  // From the front there's no far side: both arms and legs are in front of the body.
  return pose.front ? [...kitBehind, ...near.slice(0, 4), ...far.map((s) => (s.t === "cap" ? { ...s, outline: true } : s)), ...near.slice(4), ...kitFront] : [...kitBehind, ...far, ...near, ...kitFront]
}

export type Box = [x0: number, y0: number, x1: number, y1: number]
export function boundsOf(all: Shape[]): Box {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  const grow = (p: Pt, r: number) => { x0 = Math.min(x0, p[0] - r); y0 = Math.min(y0, p[1] - r); x1 = Math.max(x1, p[0] + r); y1 = Math.max(y1, p[1] + r) }
  for (const s of all) {
    if (s.t === "cap") { grow(s.a, s.ra); grow(s.b, s.rb) }
    else if (s.t === "circle") grow(s.c, s.r)
    else if (s.t === "line") { grow(s.a, s.w / 2); grow(s.b, s.w / 2) }
    else if (s.t === "rect") { const r = Math.max(s.w, s.h) / 2; grow(s.c, Math.abs(s.angle) > 0 ? r : 0); if (!s.angle) { grow(off(s.c, -s.w / 2, -s.h / 2), 0); grow(off(s.c, s.w / 2, s.h / 2), 0) } }
  }
  return [x0, y0, x1, y1]
}

/** Frames it: a consistent size, centred, standing on the floor unless it hangs. */
export function placeFigure(ex: Pick<Drawn, "muscle">, all: Shape[], floor: boolean, [x0, y0, x1, y1]: Box = boundsOf(all)): Figure {
  const col = palette(ex.muscle)
  const scale = Math.min(1.15, 80 / (y1 - y0), 86 / (x1 - x0))
  const groundY = 88
  const tx = 50 - ((x0 + x1) / 2) * scale
  const ty = floor ? groundY - y1 * scale : 50 - ((y0 + y1) / 2) * scale
  const T = (p: Pt): Pt => [+(p[0] * scale + tx).toFixed(2), +(p[1] * scale + ty).toFixed(2)]
  const S = (n: number) => +(n * scale).toFixed(2)
  const placed = all.map((s): Shape => {
    if (s.t === "cap") return { ...s, a: T(s.a), b: T(s.b), ra: S(s.ra), rb: S(s.rb) }
    if (s.t === "circle") return { ...s, c: T(s.c), r: S(s.r), sw: s.sw && S(s.sw) }
    if (s.t === "line") return { ...s, a: T(s.a), b: T(s.b), w: S(s.w) }
    if (s.t === "rect") return { ...s, c: T(s.c), w: S(s.w), h: S(s.h), r: S(s.r) }
    return s
  })
  const shadow: Shape[] = floor
    ? [{ t: "ellipse", c: [50, groundY + 0.6], rx: Math.min(40, ((x1 - x0) * scale) / 2 + 4), ry: 2.4, fill: col.shadow }]
    : []
  return { bg: col.bg, outline: S(1.1), shapes: [...shadow, ...placed] }
}

/** A tapered capsule as one path: two circles joined by their outer tangents. */
export function capsulePath(a: Pt, b: Pt, ra: number, rb: number) {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const d = Math.hypot(dx, dy)
  if (d < Math.abs(ra - rb) + 0.01) {
    const [c, r] = ra > rb ? [a, ra] : [b, rb]
    return `M${c[0] - r},${c[1]}a${r},${r} 0 1,0 ${r * 2},0a${r},${r} 0 1,0 ${-r * 2},0Z`
  }
  const th = Math.atan2(dy, dx)
  const ph = Math.acos((ra - rb) / d)
  const p = (c: Pt, r: number, ang: number) => `${(c[0] + r * Math.cos(ang)).toFixed(2)},${(c[1] + r * Math.sin(ang)).toFixed(2)}`
  const large = ph > Math.PI / 2 ? 1 : 0
  return [
    `M${p(a, ra, th + ph)}`,
    `L${p(b, rb, th + ph)}`,
    `A${rb},${rb} 0 ${1 - large},0 ${p(b, rb, th - ph)}`,
    `L${p(a, ra, th - ph)}`,
    `A${ra},${ra} 0 ${large},0 ${p(a, ra, th + ph)}`,
    "Z",
  ].join("")
}
