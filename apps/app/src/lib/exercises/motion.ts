import {
  add, backrest, bench, boundsOf, figureShapes, joints, LEN, off, placeFigure, POSES, seat,
  type Box, type Drawn, type Figure, type Joints, type Pose, type Prop, type Pt,
} from "./figure"
import type { Exercise, Muscle } from "./types"

/**
 * Exercises, moving. A motion is a few key poses for the jointed figure in ./figure; everything between them is
 * worked out here. Angles are blended, and then hands and feet that should travel straight or stay put are placed
 * exactly, with the elbow or knee bending to reach.
 *
 * Only exercises whose name says plainly that they are one of these movements get one (see motionFor). Showing
 * someone the wrong movement would be worse than showing none.
 */

const DEG = 180 / Math.PI

type Limb = "arm" | "farArm" | "leg" | "farLeg"
type Key = Pose & {
  /** Where the anchored joint is, when the whole body travels. */
  at?: Pt
}
type Motion = {
  keys: Key[]
  /** What stays still while everything else moves. */
  anchor: keyof Joints
  /** Hands or feet that move in a straight line between the key poses. */
  straight?: Limb[]
  /** Hands or feet that don't move at all: held where the given key pose has them. */
  pinned?: Partial<Record<Limb, number>>
  /** The key pose that fixed equipment is set up around. */
  set?: number
  /** Equipment: `now` is the figure as it is, `set` is where it was set up. Without this, the pose's own, staying still. */
  props?: (now: Joints, set: Joints) => Prop[]
  load?: (now: Joints) => Pt[]
  cable?: (set: Joints) => Pt
  /** Goes round and round, rather than there and back. */
  loops?: boolean
  /** Seconds for once through all the keys. */
  secs?: number
}

const STAND: Pick<Pose, "torso" | "leg" | "farLeg"> = { torso: 180, leg: [3, -3, 90], farLeg: [-4, -5, 90] }
const FRONT: Pose = { front: true, torso: 180, arm: [10, 4], farArm: [-10, -4], leg: [6, 1, 40], farLeg: [-6, -1, -40] }
const both = (j: Joints) => [j.hand, j.farHand]
const inHand = (j: Joints) => [j.hand]
const PLANTED = { leg: 0, farLeg: 0 } as const
/** Front views share a mirrored pose: give the near side, and the far side matches. */
const front = (arm: [number, number], more: Partial<Pose> = {}): Pose => ({ ...FRONT, arm, farArm: [-arm[0], -arm[1]], ...more })
const pushup = (far: Pose): Motion => ({ keys: [POSES.pushup, far], anchor: "toe", pinned: { arm: 0, farArm: 0 } })

const pedal = (turn: number): Key => {
  const crank = (a: number, hip: Pt) => {
    const target: Pt = [9 + 6.5 * Math.sin(a), 29 + 6.5 * Math.cos(a)]
    const [th, sh] = reach(hip, target, LEN.thigh, LEN.shin, 90)
    return [th, sh, 88] as [number, number, number]
  }
  return { torso: 146, head: 160, arm: [62, 84], farArm: [58, 80], leg: crank(turn, [0, 0]), farLeg: crank(turn + Math.PI, [-1.3, -0.4]) }
}
const stride = (a: Pose["leg"], b: Pose["leg"], arm: Pose["arm"], farArm: Pose["arm"], torso = 172): Key => ({ torso, head: 178, arm, farArm, leg: a, farLeg: b })

export const MOTIONS = {
  // ---- legs ----
  backSquat: {
    keys: [{ ...STAND, torso: 174, head: 178, arm: [-36, 176], farArm: [-30, 182] }, { torso: 146, head: 172, arm: [-64, 148], farArm: [-58, 154], leg: [84, -22, 90], farLeg: [88, -18, 90] }],
    anchor: "ankle", load: (j: Joints) => [off(j.shoulder, -6.5, -1.5)],
  },
  frontSquat: {
    keys: [{ ...STAND, torso: 178, arm: [86, 232], farArm: [82, 236] }, { torso: 160, head: 174, arm: [84, 228], farArm: [80, 232], leg: [86, -22, 90], farLeg: [90, -18, 90] }],
    anchor: "ankle", load: (j: Joints) => [off(j.shoulder, 6.5, -2.5)],
  },
  gobletSquat: {
    keys: [{ ...STAND, arm: [24, 160], farArm: [32, 164] }, { ...POSES.gobletSquat, leg: [86, -22, 90], farLeg: [90, -18, 90] }],
    anchor: "ankle", load: (j: Joints) => [off(j.hand, 1, -1)],
  },
  bodyweightSquat: {
    keys: [{ ...STAND, arm: [14, 24], farArm: [8, 18] }, { torso: 150, head: 172, arm: [86, 90], farArm: [82, 86], leg: [84, -22, 90], farLeg: [88, -18, 90] }],
    anchor: "ankle",
  },
  hackSquat: {
    keys: [
      { torso: 200, head: 196, arm: [20, 150], farArm: [24, 154], leg: [22, 8, 100], farLeg: [26, 12, 100], at: [0, 0] },
      { torso: 200, head: 196, arm: [20, 150], farArm: [24, 154], leg: [92, -28, 100], farLeg: [96, -24, 100], at: [7, 19] },
    ],
    anchor: "hip", pinned: PLANTED,
    props: (j: Joints, s: Joints) => [
      { kind: "bar", a: add(s.hip, 200, 34), b: add(add(s.hip, 20, 34), 110, -8), w: 2.2 }, backrest(j, 200, 28),
      { kind: "block", at: off(s.ankle, 3, 3.6), w: 17, h: 3, angle: 10, r: 1.4, tone: "frame" },
    ],
  },
  legPress: {
    keys: [{ ...POSES.legPress, leg: [168, 88, 172], farLeg: [162, 82, 168] }, { ...POSES.legPress, leg: [134, 122, 208], farLeg: [130, 118, 204] }],
    anchor: "hip", straight: ["leg", "farLeg"],
    props: (j: Joints, s: Joints) => [
      backrest(s, -128, 30),
      { kind: "bar", a: add(s.hip, 0, 7), b: [s.hip[0] - 4, s.hip[1] + 14], w: 2.2 },
      { kind: "bar", a: [s.hip[0] - 14, s.hip[1] + 14], b: [s.hip[0] + 36, s.hip[1] + 14], w: 2.2 },
      { kind: "bar", a: off(s.hip, 22, 13), b: off(s.hip, 42, -20), w: 2.2 },
      { kind: "block", at: add(j.ankle, 124, 3.4), w: 3.4, h: 20, angle: 34, r: 1.7, tone: "frame" },
    ],
  },
  lunge: {
    keys: [{ ...POSES.lunge, at: [0, -11] }, { ...POSES.lunge, at: [0, 0] }],
    anchor: "hip", pinned: { leg: 1, farLeg: 1 }, load: inHand,
  },
  bulgarian: {
    keys: [
      { torso: 174, arm: [2, 2], farArm: [-4, -4], leg: [70, -4, 90], farLeg: [-20, -104, -70], at: [0, -13] },
      { torso: 166, head: 176, arm: [2, 2], farArm: [-4, -4], leg: [74, -4, 90], farLeg: [-14, -116, -70], at: [0, 0] },
    ],
    anchor: "hip", pinned: { leg: 1, farLeg: 1 }, load: inHand, set: 1,
    props: (_: Joints, s: Joints) => bench([s.farToe[0] - 6, s.farToe[1] + 1.2], 22, s.ankle[1] + 2 - s.farToe[1] - 1.2),
  },
  stepUp: {
    keys: [
      { torso: 164, head: 174, arm: [2, 2], farArm: [-2, -2], leg: [84, -8, 90], farLeg: [-6, -14, 80] },
      { torso: 170, head: 176, arm: [2, 2], farArm: [-2, -2], leg: [44, -8, 90], farLeg: [14, -66, 50] },
      { torso: 180, arm: [2, 2], farArm: [-2, -2], leg: [3, -3, 90], farLeg: [-4, -5, 90] },
    ],
    anchor: "ankle", load: inHand,
    props: (_: Joints, s: Joints) => [{ kind: "block", at: [s.ankle[0] + 4, (s.ankle[1] + 2 + s.farAnkle[1] + 2) / 2], w: 20, h: s.farAnkle[1] - s.ankle[1], r: 2, tone: "frame" }],
  },
  legExtension: {
    keys: [{ ...POSES.legExtension, leg: [90, -8, 82], farLeg: [92, -6, 84] }, { ...POSES.legExtension, leg: [90, 84, 172], farLeg: [92, 86, 174] }],
    anchor: "hip",
    props: (j: Joints, s: Joints) => [...seat({ ...s, ankle: off(s.hip, 20, 28) }), { kind: "bar", a: s.knee, b: j.ankle, w: 1.6 }, { kind: "wheel", at: add(j.ankle, bearing(j.ankle, j.toe), 4.4), r: 2.6 }],
  },
  lyingLegCurl: {
    keys: [{ ...POSES.legCurl, leg: [90, 90, 14], farLeg: [91, 91, 16] }, { ...POSES.legCurl, leg: [90, 186, 104], farLeg: [91, 182, 100] }],
    anchor: "hip",
    props: (j: Joints, s: Joints) => [...bench([s.hip[0] - 4, s.hip[1] + 5.4], 52, 19), { kind: "wheel", at: add(j.ankle, bearing(j.knee, j.ankle) + 90, 4.6), r: 2.6 }],
  },
  seatedLegCurl: {
    keys: [{ torso: 186, arm: [20, 60], farArm: [24, 64], leg: [90, 80, 168], farLeg: [92, 82, 170] }, { torso: 186, arm: [20, 60], farArm: [24, 64], leg: [90, -28, 62], farLeg: [92, -24, 66] }],
    anchor: "hip",
    props: (j: Joints, s: Joints) => [...seat({ ...s, ankle: off(s.hip, 20, 28) }, true, 186), { kind: "wheel", at: add(j.ankle, bearing(j.knee, j.ankle) - 90, 4.6), r: 2.6 }],
  },
  nordic: {
    keys: [{ torso: 180, arm: [40, 130], farArm: [44, 134], leg: [0, -90, -90], farLeg: [0, -90, -90] }, { torso: 128, head: 132, arm: [70, 120], farArm: [74, 124], leg: [-52, -90, -90], farLeg: [-52, -90, -90] }],
    anchor: "knee", secs: 3.4,
    props: (_: Joints, s: Joints) => [{ kind: "wheel", at: off(s.ankle, 1, -5), r: 2.8 }],
  },
  hipThrust: {
    keys: [{ ...POSES.hipThrust, torso: -122, head: -140, arm: [100, 70], farArm: [96, 66] }, POSES.hipThrust],
    anchor: "shoulder", pinned: { leg: 1, farLeg: 1 }, set: 1, load: (j: Joints) => [off(j.hip, 2.5, -8)],
  },
  gluteBridge: {
    keys: [
      { torso: -90, head: -90, arm: [88, 90], farArm: [88, 90], leg: [128, 4, 90], farLeg: [124, 2, 90] },
      { torso: -64, head: -92, arm: [88, 90], farArm: [88, 90], leg: [104, 0, 90], farLeg: [100, -2, 90] },
    ],
    anchor: "shoulder", pinned: PLANTED,
  },
  hipAbduction: {
    keys: [
      front([22, -30], { torso: 180, leg: [24, 0, 40], farLeg: [-24, 0, -40], legLen: [0.42, 0.95] }),
      front([22, -30], { torso: 180, leg: [72, 4, 60], farLeg: [-72, -4, -60], legLen: [0.72, 0.95] }),
    ],
    anchor: "pelvis",
    props: (j: Joints, s: Joints) => [
      { kind: "block", at: off(s.pelvis, 0, -12), w: 21, h: 34, r: 3, tone: "pad" }, { kind: "block", at: off(s.pelvis, 0, 5.5), w: 24, h: 5, r: 2, tone: "pad" },
      { kind: "bar", a: off(s.pelvis, 0, 8), b: off(s.pelvis, 0, 27), w: 2.4 },
      { kind: "block", at: off(j.knee, 4.6, 0), w: 3, h: 11, r: 1.5, tone: "frame" }, { kind: "block", at: off(j.farKnee, -4.6, 0), w: 3, h: 11, r: 1.5, tone: "frame" },
    ],
  },
  hipAdduction: {
    keys: [
      front([22, -30], { torso: 180, leg: [72, 4, 60], farLeg: [-72, -4, -60], legLen: [0.72, 0.95] }),
      front([22, -30], { torso: 180, leg: [24, 0, 40], farLeg: [-24, 0, -40], legLen: [0.42, 0.95] }),
    ],
    anchor: "pelvis",
    props: (_: Joints, s: Joints) => [
      { kind: "block", at: off(s.pelvis, 0, -12), w: 21, h: 34, r: 3, tone: "pad" }, { kind: "block", at: off(s.pelvis, 0, 5.5), w: 24, h: 5, r: 2, tone: "pad" },
      { kind: "bar", a: off(s.pelvis, 0, 8), b: off(s.pelvis, 0, 27), w: 2.4 },
    ],
  },
  calfRaise: {
    keys: [{ ...POSES.calfRaise, leg: [2, -2, 104], farLeg: [-2, -4, 100] }, { ...POSES.calfRaise, leg: [1, -1, 40], farLeg: [-2, -3, 38] }],
    anchor: "toe", load: inHand,
  },
  seatedCalf: {
    keys: [
      { torso: 180, arm: [30, 80], farArm: [34, 84], leg: [86, 0, 104], farLeg: [88, 2, 102] },
      { torso: 180, arm: [30, 80], farArm: [34, 84], leg: [101, 2, 44], farLeg: [103, 4, 42] },
    ],
    anchor: "hip",
    props: (j: Joints, s: Joints) => [
      ...seat({ ...s, ankle: off(s.ankle, 0, 5) }, false), { kind: "block", at: off(s.toe, 2, 3.4), w: 12, h: 4.4, r: 1.2, tone: "frame" },
      { kind: "block", at: off(j.knee, -3, -6), w: 11, h: 4.4, r: 2, tone: "frame" },
    ],
  },

  // ---- hinge ----
  deadlift: {
    keys: [{ ...POSES.deadlift, leg: [64, -16, 90], farLeg: [60, -13, 90] }, { ...STAND, arm: [2, 2], farArm: [4, 4] }],
    anchor: "ankle", load: inHand,
  },
  rdl: {
    keys: [{ ...STAND, arm: [2, 2], farArm: [4, 4] }, { torso: 112, head: 130, arm: [-2, -2], farArm: [2, 2], leg: [32, -8, 90], farLeg: [28, -6, 90] }],
    anchor: "ankle", load: inHand,
  },
  goodMorning: {
    keys: [{ ...STAND, torso: 176, arm: [-36, 176], farArm: [-30, 182] }, { torso: 114, head: 130, arm: [-98, 114], farArm: [-92, 120], leg: [30, -8, 90], farLeg: [26, -6, 90] }],
    anchor: "ankle", load: (j: Joints) => [add(j.shoulder, bearing(j.pelvis, j.neck) + 90, 6.4)],
  },
  swing: {
    keys: [{ torso: 118, head: 136, arm: [-26, -28], farArm: [-24, -26], leg: [38, -10, 90], farLeg: [34, -8, 90] }, { ...STAND, arm: [86, 90], farArm: [84, 88] }],
    anchor: "ankle", load: (j: Joints) => [add(j.hand, bearing(j.elbow, j.hand), 3)], secs: 1.7,
  },
  powerClean: {
    keys: [
      { ...POSES.deadlift, leg: [66, -16, 90], farLeg: [62, -13, 90] },
      { torso: 176, arm: [2, 2], farArm: [4, 4], leg: [6, -4, 74], farLeg: [0, -5, 72] },
      { torso: 184, arm: [64, -34], farArm: [68, -30], leg: [2, -2, 48], farLeg: [-3, -4, 46] },
      { torso: 170, head: 178, arm: [82, -130], farArm: [78, -126], leg: [44, -20, 90], farLeg: [40, -18, 90] },
      { ...STAND, arm: [82, -130], farArm: [78, -126] },
    ],
    anchor: "toe", load: inHand, secs: 3,
  },

  // ---- chest and shoulders ----
  benchPress: {
    keys: [{ ...POSES.bench, arm: [58, 182], farArm: [62, 184] }, { ...POSES.bench, arm: [176, 180], farArm: [178, 182] }],
    anchor: "hip", straight: ["arm", "farArm"], load: inHand,
  },
  inclinePress: {
    keys: [{ ...POSES.incline, arm: [30, 172], farArm: [34, 174] }, POSES.incline],
    anchor: "hip", straight: ["arm", "farArm"], load: inHand,
  },
  fly: {
    // From above, lying on the bench.
    keys: [front([84, 100], { leg: [16, 4, 40], farLeg: [-16, -4, -40], legLen: [0.6, 0.35] }), front([60, 200], { armLen: [0.42, 0.42], leg: [16, 4, 40], farLeg: [-16, -4, -40], legLen: [0.6, 0.35] })],
    anchor: "pelvis", load: both,
    props: (_: Joints, s: Joints) => [{ kind: "block", at: off(s.pelvis, 0, -13), w: 17, h: 46, r: 4, tone: "pad" }],
  },
  cableFly: {
    keys: [front([98, 128], { leg: [9, 3, 40], farLeg: [-9, -3, -40] }), front([24, -34], { leg: [9, 3, 40], farLeg: [-9, -3, -40] })],
    anchor: "pelvis",
    props: (j: Joints, s: Joints) => [
      { kind: "cable", from: j.hand, to: off(s.neck, 38, -16) }, { kind: "cable", from: j.farHand, to: off(s.neck, -38, -16) },
      { kind: "wheel", at: off(s.neck, 38, -16), r: 2.2 }, { kind: "wheel", at: off(s.neck, -38, -16), r: 2.2 },
    ],
  },
  pushup: pushup({ torso: 97, head: 101, arm: [-70, 20], farArm: [-66, 24], leg: [-83, -83, 4], farLeg: [-84, -84, 4] }),
  dip: {
    keys: [{ ...POSES.dip, torso: 176, arm: [2, 2], farArm: [4, 4] }, { ...POSES.dip, torso: 162, arm: [-74, 12], farArm: [-70, 14] }],
    anchor: "hand", straight: ["arm"],
  },
  benchDip: {
    keys: [
      { torso: 184, arm: [-12, -8], farArm: [-8, -4], leg: [76, 60, 150], farLeg: [78, 62, 152] },
      { torso: 184, arm: [-84, 2], farArm: [-80, 6], leg: [100, 60, 150], farLeg: [102, 62, 152] },
    ],
    anchor: "hand", straight: ["arm"], pinned: PLANTED,
    props: (_: Joints, s: Joints) => bench([s.hand[0] - 6, s.hand[1] + 2], 22, s.ankle[1] + 2 - s.hand[1] - 2),
  },
  overheadPress: {
    keys: [{ ...STAND, arm: [26, 168], farArm: [30, 172] }, { ...STAND, arm: [176, 182], farArm: [178, 184] }],
    anchor: "ankle", straight: ["arm", "farArm"], load: inHand,
  },
  seatedPress: {
    keys: [{ ...POSES.seatedPress, arm: [24, 170], farArm: [28, 174] }, { ...POSES.seatedPress, arm: [174, 182], farArm: [176, 184] }],
    anchor: "hip", straight: ["arm", "farArm"], load: inHand,
  },
  lateralRaise: { keys: [front([8, 4]), front([86, 92])], anchor: "pelvis", load: both },
  cableLateral: {
    keys: [front([-16, -30], { farArm: [-12, 20] }), front([86, 92], { farArm: [-12, 20] })], anchor: "pelvis",
    cable: (s: Joints) => [s.farAnkle[0] - 12, s.farAnkle[1]],
  },
  frontRaise: { keys: [{ ...STAND, arm: [6, 6], farArm: [2, 2] }, { ...STAND, arm: [90, 94], farArm: [2, 2] }], anchor: "ankle", load: inHand },
  reverseFly: {
    // Bent over, from the front.
    keys: [front([4, 0], { torsoLen: 0.55, neckLen: 0.05, head: 0 }), front([84, 88], { torsoLen: 0.55, neckLen: 0.05, head: 0 })],
    anchor: "pelvis", load: both,
  },
  facePull: {
    keys: [{ ...STAND, torso: 184, arm: [94, 92], farArm: [90, 88] }, { ...STAND, torso: 184, arm: [70, 160], farArm: [74, 164], armLen: [0.4, 0.8] }],
    anchor: "ankle", cable: (s: Joints) => off(s.hand, 20, -3),
  },
  uprightRow: { keys: [front([2, -8]), front([98, -52], { armLen: [0.92, 0.9] })], anchor: "pelvis", load: both },
  pallof: { keys: [{ ...STAND, leg: [12, 2, 90], farLeg: [-12, -8, 90], arm: [8, 112], farArm: [12, 116] }, { ...STAND, leg: [12, 2, 90], farLeg: [-12, -8, 90], arm: [84, 90], farArm: [80, 86] }], anchor: "ankle", straight: ["arm", "farArm"] },

  // ---- back ----
  pullup: {
    keys: [{ ...POSES.pullup, torso: 180, arm: [178, 180], farArm: [180, 182] }, { ...POSES.pullup, torso: 184, arm: [48, 188], farArm: [52, 192] }],
    anchor: "hand", straight: ["arm"],
  },
  pulldown: {
    keys: [{ ...POSES.pulldown, torso: 186, arm: [166, 172], farArm: [170, 176] }, { ...POSES.pulldown, torso: 194, arm: [34, 184], farArm: [38, 188] }],
    anchor: "hip", straight: ["arm", "farArm"], cable: (s: Joints) => off(s.hand, 0, -16),
    props: (j: Joints, s: Joints) => [...seat(s, false), { kind: "bar", a: off(j.hand, -7, -1), b: off(j.hand, 7, -1), w: 2.4 }],
  },
  straightArmPulldown: {
    keys: [{ torso: 162, head: 172, arm: [128, 134], farArm: [124, 130], leg: [10, -6, 90], farLeg: [4, -6, 90] }, { torso: 166, head: 174, arm: [12, 14], farArm: [8, 10], leg: [10, -6, 90], farLeg: [4, -6, 90] }],
    anchor: "ankle", cable: (s: Joints) => off(s.hand, 12, -14),
  },
  seatedRow: {
    keys: [{ ...POSES.seatedRow, torso: 172, arm: [78, 84], farArm: [82, 88] }, { ...POSES.seatedRow, torso: 184, arm: [-46, 82], farArm: [-42, 78] }],
    anchor: "hip", straight: ["arm", "farArm"], cable: (s: Joints) => [s.toe[0] + 10, s.toe[1] - 8],
  },
  row: {
    keys: [{ ...POSES.row, arm: [0, 0], farArm: [3, 3] }, { ...POSES.row, arm: [-62, 14], farArm: [-58, 18] }],
    anchor: "ankle", straight: ["arm", "farArm"], load: inHand,
  },
  oneArmRow: {
    keys: [
      { torso: 101, head: 112, arm: [4, 4], farArm: [6, 6], leg: [-14, -18, 90], farLeg: [6, -92, -80] },
      { torso: 101, head: 112, arm: [-70, 4], farArm: [6, 6], leg: [-14, -18, 90], farLeg: [6, -92, -80] },
    ],
    anchor: "ankle", straight: ["arm"], load: inHand,
    props: (_: Joints, s: Joints) => bench([(s.farKnee[0] + s.farHand[0]) / 2 - 4, s.farKnee[1] + 3], 50, s.ankle[1] + 2 - s.farKnee[1] - 3),
  },
  chestSupportedRow: {
    keys: [
      { torso: 128, head: 136, arm: [0, 0], farArm: [3, 3], leg: [-26, -40, 40], farLeg: [-22, -36, 44] },
      { torso: 128, head: 136, arm: [-62, 12], farArm: [-58, 16], leg: [-26, -40, 40], farLeg: [-22, -36, 44] },
    ],
    anchor: "hip", straight: ["arm", "farArm"], load: inHand,
    props: (_: Joints, s: Joints) => {
      const c = add(add(s.hip, 128, 11), 38, 7.6)
      return [{ kind: "block", at: c, w: 3.6, h: 32, angle: 52, r: 1.8, tone: "pad" }, { kind: "bar", a: c, b: [c[0] + 3, s.toe[1] + 1], w: 2.4 }, { kind: "bar", a: [c[0] - 9, s.toe[1] + 1], b: [c[0] + 14, s.toe[1] + 1], w: 2.4 }]
    },
  },
  shrug: { keys: [front([5, 2]), front([5, 2], { torsoLen: 1.13, neckLen: 0.55 })], anchor: "pelvis", load: both, secs: 1.8 },

  // ---- arms ----
  curl: { keys: [{ ...STAND, arm: [-2, 8], farArm: [2, 12] }, { ...STAND, arm: [6, 146], farArm: [10, 150] }], anchor: "ankle", load: inHand },
  inclineCurl: {
    keys: [{ torso: 214, head: 200, arm: [-4, 2], farArm: [0, 6], leg: [84, -2, 90], farLeg: [88, 2, 90] }, { torso: 214, head: 200, arm: [2, 138], farArm: [6, 142], leg: [84, -2, 90], farLeg: [88, 2, 90] }],
    anchor: "hip", load: inHand,
    props: (_: Joints, s: Joints) => [backrest(s, 214, 28), ...bench(off(s.hip, 3, 5.6), 16, s.ankle[1] + 2 - s.hip[1] - 5.6)],
  },
  preacherCurl: {
    keys: [{ torso: 166, head: 172, arm: [50, 56], farArm: [54, 60], leg: [88, 0, 90], farLeg: [92, 4, 90] }, { torso: 166, head: 172, arm: [50, 168], farArm: [54, 172], leg: [88, 0, 90], farLeg: [92, 4, 90] }],
    anchor: "hip", load: inHand,
    props: (_: Joints, s: Joints) => {
      const c = add(add(s.shoulder, 50, 11), -40, 4.8)
      return [...seat(s, false), { kind: "block", at: c, w: 3.6, h: 22, angle: -50, r: 1.8, tone: "pad" }, { kind: "bar", a: add(c, 0, 3), b: [c[0], s.ankle[1] + 2], w: 2.4 }]
    },
  },
  pushdown: {
    keys: [{ ...POSES.pushdown, arm: [-6, 112], farArm: [-2, 116] }, { ...POSES.pushdown, arm: [-6, 6], farArm: [-2, 10] }],
    anchor: "ankle", cable: (s: Joints) => off(s.hand, 3, -34),
  },
  kickback: {
    keys: [{ torso: 112, head: 124, arm: [-80, 0], farArm: [10, 10], leg: [30, -10, 90], farLeg: [26, -8, 90] }, { torso: 112, head: 124, arm: [-80, -84], farArm: [10, 10], leg: [30, -10, 90], farLeg: [26, -8, 90] }],
    anchor: "ankle", load: inHand,
  },
  overheadExtension: {
    keys: [{ ...STAND, arm: [170, 318], farArm: [174, 322] }, { ...STAND, arm: [172, 184], farArm: [176, 188] }],
    anchor: "ankle", load: inHand,
  },
  cableOverheadExtension: {
    keys: [{ torso: 158, head: 166, arm: [148, 292], farArm: [152, 296], leg: [22, 4, 90], farLeg: [-18, -26, 80] }, { torso: 158, head: 166, arm: [138, 140], farArm: [142, 144], leg: [22, 4, 90], farLeg: [-18, -26, 80] }],
    anchor: "ankle", cable: (s: Joints) => off(s.hand, -16, 14),
  },
  skullcrusher: {
    keys: [{ ...POSES.bench, arm: [190, 292], farArm: [192, 294] }, { ...POSES.bench, arm: [188, 184], farArm: [190, 186] }],
    anchor: "hip", load: inHand,
  },

  // ---- core ----
  plank: { keys: [POSES.plank, { ...POSES.plank, torso: 97, leg: [-79, -79, 16], farLeg: [-80, -80, 16] }], anchor: "toe", secs: 4 },
  sidePlank: {
    keys: [
      { torso: 112, head: 112, arm: [2, 2], farArm: [180, 180], armLen: [1, 0.35], leg: [-68, -68, -10], farLeg: [-68, -68, -10] },
      { torso: 113, head: 113, arm: [2, 2], farArm: [180, 180], armLen: [1, 0.35], leg: [-67, -67, -10], farLeg: [-67, -67, -10] },
    ],
    anchor: "ankle", secs: 4,
  },
  deadBug: {
    keys: [
      { torso: -90, head: -90, arm: [180, 180], farArm: [180, 180], leg: [180, 90, 180], farLeg: [180, 90, 180] },
      { torso: -90, head: -90, arm: [258, 262], farArm: [180, 180], leg: [180, 90, 180], farLeg: [98, 96, 180] },
      { torso: -90, head: -90, arm: [180, 180], farArm: [180, 180], leg: [180, 90, 180], farLeg: [180, 90, 180] },
      { torso: -90, head: -90, arm: [180, 180], farArm: [258, 262], leg: [98, 96, 180], farLeg: [180, 90, 180] },
    ],
    anchor: "hip", loops: true, secs: 6,
  },
  mountainClimber: {
    keys: [
      { ...POSES.pushup, leg: [44, -66, -20] }, POSES.pushup, { ...POSES.pushup, farLeg: [44, -66, -20] }, POSES.pushup,
    ],
    anchor: "hand", loops: true, secs: 1.6,
  },
  hangingRaise: { keys: [{ ...POSES.hangingRaise, leg: [2, -2, 60], farLeg: [-2, -6, 56] }, { ...POSES.hangingRaise, leg: [92, 88, 160], farLeg: [88, 84, 156] }], anchor: "hand" },
  legRaise: { keys: [{ torso: -90, head: -90, arm: [88, 90], farArm: [88, 90], leg: [96, 96, 180], farLeg: [97, 97, 181] }, { torso: -90, head: -90, arm: [88, 90], farArm: [88, 90], leg: [176, 174, 260], farLeg: [177, 175, 261] }], anchor: "hip" },
  crunch: {
    keys: [{ torso: -90, head: -92, arm: [214, 330], farArm: [218, 334], leg: [136, 14, 90], farLeg: [130, 10, 90] }, { torso: -114, head: -134, arm: [190, 306], farArm: [194, 310], leg: [136, 14, 90], farLeg: [130, 10, 90] }],
    anchor: "hip",
  },
  situp: {
    keys: [{ torso: -90, head: -92, arm: [214, 330], farArm: [218, 334], leg: [136, 14, 90], farLeg: [130, 10, 90] }, { torso: -166, head: -176, arm: [140, 256], farArm: [144, 260], leg: [136, 14, 90], farLeg: [130, 10, 90] }],
    anchor: "hip",
  },
  cableCrunch: {
    keys: [{ torso: 168, head: 164, arm: [120, 172], farArm: [124, 176], leg: [4, -88, -88], farLeg: [6, -86, -86] }, { torso: 104, head: 70, arm: [58, 116], farArm: [62, 120], leg: [-8, -88, -88], farLeg: [-6, -86, -86] }],
    anchor: "knee", cable: (s: Joints) => off(s.hand, 5, -14),
  },
  abWheel: {
    keys: [{ torso: 112, head: 100, arm: [6, 8], farArm: [8, 10], leg: [-8, -90, -90], farLeg: [-6, -90, -90] }, { torso: 97, head: 97, arm: [66, 68], farArm: [68, 70], leg: [-58, -90, -90], farLeg: [-56, -90, -90] }],
    anchor: "knee", props: (j: Joints) => [{ kind: "wheel", at: j.hand, r: 4.4 }],
  },

  // ---- whole body and cardio ----
  carry: { keys: [stride([20, 6, 92], [-14, -26, 70], [2, 0], [-2, -2], 180), stride([2, -2, 90], [16, -40, 60], [2, 0], [-2, -2], 180), stride([-14, -26, 70], [20, 6, 92], [2, 0], [-2, -2], 180), stride([16, -40, 60], [2, -2, 90], [2, 0], [-2, -2], 180)], anchor: "hip", loops: true, load: both, secs: 1.8 },
  run: {
    keys: [
      stride([46, 8, 96], [-26, -62, 30], [-46, 44], [36, 124], 170), stride([6, -8, 88], [34, -78, 40], [-10, 76], [6, 96], 170),
      stride([-26, -62, 30], [46, 8, 96], [36, 124], [-46, 44], 170), stride([34, -78, 40], [6, -8, 88], [6, 96], [-10, 76], 170),
    ],
    anchor: "hip", loops: true, secs: 1,
  },
  cycle: {
    keys: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => pedal((-i * Math.PI) / 4)), anchor: "hip", loops: true, secs: 1.6,
    props: (j: Joints, s: Joints) => [
      { kind: "block", at: off(s.hip, -1, 6.4), w: 12, h: 3, r: 1.5, tone: "pad" }, { kind: "bar", a: off(s.hip, 0, 7), b: off(s.hip, 9, 29), w: 2.4 },
      { kind: "wheel", at: off(s.hip, 25, 30), r: 9 }, { kind: "bar", a: off(s.hip, 9, 29), b: off(s.hip, 25, 30), w: 2.4 }, { kind: "bar", a: off(s.hand, 1, 1), b: off(s.hip, 25, 30), w: 2.4 },
      { kind: "wheel", at: off(s.hip, 9, 29), r: 3 }, { kind: "bar", a: off(s.hip, -4, 40), b: off(s.hip, 32, 40), w: 2.4 },
      { kind: "bar", a: j.ankle, b: off(s.hip, 9, 29), w: 1.4 },
    ],
  },
  rower: {
    keys: [
      { torso: 154, head: 166, arm: [78, 84], farArm: [82, 88], leg: [118, 12, 122], farLeg: [122, 14, 124] },
      { torso: 158, head: 168, arm: [76, 82], farArm: [80, 86], leg: [84, 68, 156], farLeg: [86, 70, 158] },
      { torso: 198, head: 192, arm: [-40, 84], farArm: [-36, 80], leg: [84, 68, 156], farLeg: [86, 70, 158] },
    ],
    anchor: "ankle", straight: ["leg", "farLeg"], secs: 1.5, set: 2, cable: (s: Joints) => [s.toe[0] + 12, s.toe[1] - 9],
    props: (j: Joints, s: Joints) => [
      { kind: "block", at: off(j.hip, -1, 6.2), w: 10, h: 3, r: 1.5, tone: "pad" }, { kind: "bar", a: [s.hip[0] - 10, s.hip[1] + 8.8], b: [s.toe[0] + 14, s.hip[1] + 8.8], w: 2.2 },
      { kind: "wheel", at: [s.toe[0] + 12, s.toe[1] - 9], r: 6 },
    ],
  },
  boxJump: {
    keys: [
      { torso: 140, head: 160, arm: [-60, -40], farArm: [-56, -36], leg: [76, -30, 90], farLeg: [80, -27, 90], at: [-26, 0] },
      { torso: 172, arm: [120, 130], farArm: [124, 134], leg: [4, -4, 40], farLeg: [0, -8, 38], at: [-18, -20] },
      { torso: 158, head: 168, arm: [90, 100], farArm: [94, 104], leg: [104, -22, 80], farLeg: [100, -26, 78], at: [4, -34] },
      { torso: 146, head: 164, arm: [50, 70], farArm: [54, 74], leg: [82, -24, 90], farLeg: [86, -20, 90], at: [8, -20] },
      { ...STAND, arm: [6, 8], farArm: [2, 4], at: [16, -37.8] },
    ],
    anchor: "hip", secs: 2.4,
    props: () => [{ kind: "block", at: [22, 13.4], w: 28, h: 18, r: 2, tone: "frame" }],
  },
  jumpSquat: {
    keys: [
      { torso: 146, head: 166, arm: [-50, -30], farArm: [-46, -26], leg: [78, -26, 90], farLeg: [82, -23, 90], at: [0, 0] },
      { torso: 178, arm: [10, 14], farArm: [6, 10], leg: [3, -3, 34], farLeg: [-3, -5, 32], at: [8, -20] },
      { torso: 180, arm: [20, 30], farArm: [16, 26], leg: [4, -6, 30], farLeg: [-2, -8, 28], at: [8, -32] },
    ],
    anchor: "hip", secs: 1.6,
  },
  jumpingJack: {
    keys: [front([8, 4]), front([160, 172], { leg: [24, 20, 60], farLeg: [-24, -20, -60] })], anchor: "pelvis", secs: 1.1,
  },
} satisfies Record<string, Motion>

export type MotionName = keyof typeof MOTIONS

// ---- which exercises get one ----

/** Names that only sound like one of the movements below. */
const NOT = /one[- ]?legg?ed|single[- ]leg|one leg|pistol|jump|jerk|snatch|with (chains|bands)|reverse band|, with bands|with bands|sled|smith|bosu|exercise ball|physioball|on an? .*ball|suspended|sissy|sumo|car |rickshaw|turkish|side (split|deadlift)|behind (the )?(neck|back)|power squat|partials|weighted ball|overhead (kettlebell )?squat|box squat|to a bench|board|guillotine|decline|depth|plyo|clock|handstand|elevated|single-arm push|one[- ]arm push|incline push|kneeling squat|jefferson|zercher|frankenstein|speed|movers|lying machine|plie|foot|wrist|finger|reverse curl|floor press|leg-over|neck|bent press|alternat|reverse grip triceps bench|standing (cable )?chest|seated good|hanging bar|off pins|from deficit|deficit|leverage|machine|with pull|pull through|throw|side to side|medicine/i

const RULES: [RegExp, MotionName][] = [
  // Machines whose name would otherwise be ruled out.
  [/^(narrow stance )?leg press$/i, "legPress"], [/^(narrow stance )?hack squats?$/i, "hackSquat"], [/^dip machine$/i, "dip"], [/^rowing machine$/i, "rower"],
  [/^bench press(, powerlifting| with chains|, with bands)?$|^(close-grip|wide-grip barbell|barbell|dumbbell|smith machine( close-grip)?) bench press$|^dumbbell bench press with neutral grip$/i, "benchPress"],
  [/^incline (bench|dumbbell|barbell)( bench)? press$|^hammer grip incline db bench press$|^smith machine incline bench press$|^incline dumbbell bench with palms facing in$/i, "inclinePress"],
  [/^bulgarian split squat$/i, "bulgarian"], [/^nordic (hamstring )?curls?$/i, "nordic"], [/^cable crossover$|^standing cable fl(y|ye|yes)$/i, "cableFly"],
  [/^smith machine squat$|^squat with (bands|chains)$/i, "backSquat"], [/^deadlift with (bands|chains)$/i, "deadlift"],
  [/^smith machine stiff-legged deadlift$/i, "rdl"], [/^(freehand|weighted) jump squat$|^jump squats?$/i, "jumpSquat"], [/^box jump/i, "boxJump"], [/^jumping jacks?$|^star jumps?$/i, "jumpingJack"],
  [/^seated calf raise$|^barbell seated calf raise$/i, "seatedCalf"], [/^(standing|smith machine)( barbell| dumbbell)? calf raises?$|^calf raises?( on a dumbbell)?$/i, "calfRaise"],
  [/^hip abduction$|^hip abductor|^thigh abductor$/i, "hipAbduction"], [/^hip adduction$|^hip adductor|^thigh adductor$/i, "hipAdduction"],
  [/^leg extensions?$/i, "legExtension"], [/^(lying )?leg curls?$/i, "lyingLegCurl"], [/^seated leg curls?$/i, "seatedLegCurl"],
  [/^chest[- ]supported row$|^dumbbell incline row$/i, "chestSupportedRow"], [/^(one|single)[- ]arm dumbbell row$|^dumbbell row$/i, "oneArmRow"],
  [/^(seated )?cable rows?$|^seated row$|^seated cable rows?$/i, "seatedRow"],
  [/^reverse (dumbbell )?fl(y|yes|ye)$|^seated bent-over rear delt raise$|^rear delt (fly|raise)$/i, "reverseFly"],
  [/^cable lateral raises?$/i, "cableLateral"], [/^face pulls?$/i, "facePull"], [/^pallof press$/i, "pallof"],
  [/^overhead cable triceps extension$|^triceps overhead extension with rope$|^cable rope overhead triceps extension$/i, "cableOverheadExtension"],
  [/^treadmill run$|^running?$|^(jogging|running), treadmill$|^easy run$|^long run$|^wind sprints$|jog$/i, "run"],
  [/^(air|fan|assault|exercise|spin|stationary) bike$|^bicycling(, stationary)?$|^cycling$/i, "cycle"],
  [/^mountain climbers?$/i, "mountainClimber"], [/^side (plank|bridge)$/i, "sidePlank"], [/^dead bugs?$/i, "deadBug"], [/^plank$/i, "plank"],
  [/^ab (wheel|roller)( rollout)?$/i, "abWheel"], [/^cable crunch$|^rope crunch$/i, "cableCrunch"], [/^power clean$|^clean$/i, "powerClean"],
]

const LOOSER: [RegExp, MotionName][] = [
  [/^((wide|close|v)[- ](grip|bar) )?pull[- ]?ups?$|^weighted pull ups$|^chin[- ]?ups?$|^mixed grip chin$|^v-bar pullup$|^band assisted pull-up$/i, "pullup"],
  [/straight-arm pulldown$/i, "straightArmPulldown"], [/^(?!rocky).*pulldowns?$/i, "pulldown"],
  [/^(bent[- ]over (barbell|two-dumbbell|two-arm long bar) row( with palms in)?|barbell row|t-bar row.*|reverse grip bent-over rows|two-arm kettlebell row|pendlay row)$/i, "row"],
  [/^goblet squat$/i, "gobletSquat"], [/^front squats?( \(clean grip\))?$/i, "frontSquat"], [/^(bodyweight|air) squats?$/i, "bodyweightSquat"],
  [/^(back|barbell|barbell full|olympic|narrow stance|wide stance barbell) squats?$/i, "backSquat"],
  [/^hip thrusts?$|^barbell hip thrust$/i, "hipThrust"], [/^glute bridges?$|^butt lift \(bridge\)$/i, "gluteBridge"],
  [/^(stiff leg barbell )?good morning$/i, "goodMorning"], [/romanian|^rdl$|^stiff[- ]leg/i, "rdl"], [/^(trap bar |axle |barbell |clean )?deadlift$/i, "deadlift"],
  [/^(barbell|dumbbell|bodyweight|walking|barbell walking|bodyweight walking|dumbbell rear|reverse)?( walking)? ?lunges?$|^split squats?$/i, "lunge"], [/^(barbell|dumbbell)? ?step[- ]?ups?$/i, "stepUp"],
  [/^push[- ]?ups?$|^push-up wide$|^push-ups, close triceps position$/i, "pushup"], [/^bench dips?$|^weighted bench dip$/i, "benchDip"], [/^dips?(, chest version)?$|^parallel bar dip$/i, "dip"],
  [/^dumbbell fl(y|ye|yes)$/i, "fly"],
  [/^(overhead|military|barbell shoulder|standing dumbbell|standing palms-in dumbbell|standing military) press$/i, "overheadPress"],
  [/^(seated (dumbbell|barbell)( shoulder| military)? press|dumbbell shoulder press|arnold (dumbbell )?press|kettlebell seated press)$/i, "seatedPress"],
  [/^(seated )?(side )?lateral raises?$|^side laterals?$/i, "lateralRaise"], [/^front (dumbbell|plate|two-dumbbell)? ?raise$/i, "frontRaise"], [/upright (barbell )?row$/i, "uprightRow"],
  [/^(barbell|dumbbell)? ?shrugs?$/i, "shrug"],
  [/^incline (dumbbell|hammer) curls?$/i, "inclineCurl"], [/^(cable |two-arm dumbbell )?preacher curls?$/i, "preacherCurl"],
  [/^(barbell|dumbbell|hammer|ez-bar|bicep|biceps|drag|dumbbell bicep|close-grip ez bar|close-grip standing barbell|wide-grip standing barbell|standing biceps cable) curls?$/i, "curl"],
  [/^(reverse grip )?triceps pushdowns?(, .*attachment)?$/i, "pushdown"], [/^tricep dumbbell kickback$|^triceps? kickbacks?$/i, "kickback"],
  [/^(ez[- ]bar )?skull ?crushers?$|^lying triceps press$|^lying dumbbell tricep extension$/i, "skullcrusher"],
  [/^(standing overhead barbell triceps|kettlebell overhead triceps|standing dumbbell triceps|overhead triceps) extension$/i, "overheadExtension"],
  [/^hanging leg raises?$/i, "hangingRaise"], [/^(flat bench )?(lying )?leg raises?$/i, "legRaise"], [/^crunch(es)?$/i, "crunch"], [/^sit[- ]?ups?$/i, "situp"],
  [/^farmer.?s (carry|walk)$/i, "carry"], [/^kettlebell swings?$/i, "swing"],
]

/** The movement an exercise is, if it's plainly one of the ones drawn here. */
export function motionFor(ex: Pick<Exercise, "name"> & Partial<Pick<Exercise, "category">>): MotionName | null {
  // The library's "Split Squats", for one, is a stretch.
  if (ex.category === "stretching") return null
  const n = ex.name.trim()
  for (const [re, m] of RULES) if (re.test(n)) return m
  if (NOT.test(n)) return null
  for (const [re, m] of LOOSER) if (re.test(n)) return m
  return null
}

// ---- working out each moment ----

/** The way from one point to another, as an angle in the figure's terms. */
function bearing(a: Pt, b: Pt) { return Math.atan2(b[0] - a[0], b[1] - a[1]) * DEG }
function near360(a: number, to: number) { return a + 360 * Math.round((to - a) / 360) }

/** The two angles that put the end of a limb on a point, bending whichever way is closest to `like`. */
function reach(from: Pt, to: Pt, l1: number, l2: number, like: number): [number, number] {
  const d = Math.min(l1 + l2 - 0.01, Math.max(Math.abs(l1 - l2) + 0.01, Math.hypot(to[0] - from[0], to[1] - from[1])))
  const way = bearing(from, to)
  const bend = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)) * DEG
  const [a, b] = [near360(way + bend, like), near360(way - bend, like)]
  const first = Math.abs(a - like) <= Math.abs(b - like) ? a : b
  const middle = add(from, first, l1)
  return [first, bearing(middle, to)]
}

const LIMBS = {
  arm: { root: "shoulder", end: "hand", lens: "armLen", l: [LEN.upper, LEN.fore] },
  farArm: { root: "farShoulder", end: "farHand", lens: "armLen", l: [LEN.upper, LEN.fore] },
  leg: { root: "hip", end: "ankle", lens: "legLen", l: [LEN.thigh, LEN.shin] },
  farLeg: { root: "farHip", end: "farAnkle", lens: "legLen", l: [LEN.thigh, LEN.shin] },
} as const

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const mixAll = <T extends number[]>(a: T, b: T, t: number) => a.map((n, i) => mix(n, b[i], t)) as T
const mixPt = (a: Pt, b: Pt, t: number): Pt => [mix(a[0], b[0], t), mix(a[1], b[1], t)]
const minus = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]]
const plus = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]]
const shiftBy = (j: Joints, by: Pt) => Object.fromEntries(Object.entries(j).map(([k, p]) => [k, plus(p, by)])) as Joints

const FULL: [number, number] = [1, 1]
function blend(a: Key, b: Key, t: number): Key {
  return {
    ...a,
    torso: mix(a.torso, b.torso, t), head: mix(a.head ?? a.torso, b.head ?? b.torso, t),
    arm: mixAll(a.arm, b.arm, t), farArm: mixAll(a.farArm ?? a.arm, b.farArm ?? b.arm, t),
    leg: mixAll(a.leg, b.leg, t), farLeg: mixAll(a.farLeg ?? a.leg, b.farLeg ?? b.leg, t),
    armLen: mixAll(a.armLen ?? FULL, b.armLen ?? FULL, t), legLen: mixAll(a.legLen ?? FULL, b.legLen ?? FULL, t),
    torsoLen: mix(a.torsoLen ?? 1, b.torsoLen ?? 1, t), neckLen: mix(a.neckLen ?? 1, b.neckLen ?? 1, t),
    at: mixPt(a.at ?? [0, 0], b.at ?? [0, 0], t),
  }
}

/** The key poses either side of a moment, and how far between them it is. `at` runs from 0 to 1 over the whole motion. */
function between(m: Motion, at: number) {
  const n = m.loops ? m.keys.length : m.keys.length - 1
  const x = Math.min(Math.max(at, 0), 1) * n
  const i = Math.min(Math.floor(x), n - 1)
  return { a: i, b: (i + 1) % m.keys.length, t: x - i }
}

const anchored = (m: Motion, key: Key, j: Joints) => shiftBy(j, minus(key.at ?? [0, 0], j[m.anchor]))

/** The pose at a moment, and where every joint is. */
function pose(m: Motion, at: number): { key: Key; j: Joints } {
  const { a, b, t } = between(m, at)
  const key = blend(m.keys[a], m.keys[b], t)
  const fit = (limb: Limb, target: Pt, from: Joints) => {
    const { root, lens, l } = LIMBS[limb]
    const size = key[lens]!
    const was = key[limb]!
    const [first, second] = reach(from[root], target, l[0] * size[0], l[1] * size[1], was[0])
    if (limb === "arm" || limb === "farArm") key[limb] = [first, second]
    else key[limb] = [first, second, was[2]!]
  }
  for (const limb of m.straight ?? []) {
    const { root, end } = LIMBS[limb]
    const [ja, jb] = [joints(m.keys[a]), joints(m.keys[b])]
    const now = joints(key)
    fit(limb, plus(now[root], mixPt(minus(ja[end], ja[root]), minus(jb[end], jb[root]), t)), now)
  }
  for (const [limb, held] of Object.entries(m.pinned ?? {}) as [Limb, number][]) {
    const target = anchored(m, m.keys[held], joints(m.keys[held]))[LIMBS[limb].end]
    fit(limb, target, anchored(m, key, joints(key)))
  }
  return { key, j: anchored(m, key, joints(key)) }
}

function shapesAt(ex: Drawn, name: MotionName, at: number) {
  const m: Motion = MOTIONS[name]
  const { key, j } = pose(m, at)
  const set = pose(m, (m.set ?? 0) / (m.loops ? m.keys.length : m.keys.length - 1)).j
  // Shoulder presses and the like are drawn with what's in their hands; a machine or cable stays out of them.
  const drawn: Drawn = /^smith/i.test(ex.name) ? { ...ex, equipment: "barbell" } : ex
  return figureShapes(drawn, { ...key, loadBehind: name === "backSquat" }, j, {
    props: m.props?.(j, set) ?? key.props?.(set) ?? [],
    loads: m.load?.(j) ?? [],
    anchor: m.cable && ex.equipment !== "barbell" && ex.equipment !== "dumbbell" ? m.cable(set) : undefined,
  })
}

/** Everything the motion covers, so the picture doesn't move or change size as it plays. */
export function motionBox(ex: Drawn, name: MotionName): Box {
  const boxes = Array.from({ length: 13 }, (_, i) => boundsOf(shapesAt(ex, name, i / 12)))
  return [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))]
}

/** The exercise at a moment: 0 is the start and 1 the end. */
export function drawMotion(ex: Drawn, name: MotionName, at: number, box = motionBox(ex, name)): Figure {
  const m: Motion = MOTIONS[name]
  return placeFigure(ex, shapesAt(ex, name, at), m.keys[0].floor !== false, box)
}

/** How long once through takes, and whether it goes round or there and back. */
export const motionTiming = (name: MotionName) => { const m: Motion = MOTIONS[name]; return { secs: m.secs ?? 2.6, loops: Boolean(m.loops) } }

/** A plain figure from the front with the muscles worked picked out, for exercises without a motion. */
export function drawMuscles(muscle: Muscle, secondary: Muscle[] = []): Figure {
  const ex: Drawn = { name: "", muscle, category: null, equipment: "none" }
  return placeFigure(ex, figureShapes(ex, FRONT, joints(FRONT), undefined, secondary), true)
}
