// Authored motion, in the avatar's unscaled local coordinates. Contact is at .45.
// Fists are targets for two-bone arms, not rotations of a rigid windmilling limb.
const punchGuard = {
  shiftX: 0, drop: .085, shiftZ: -.025, pelvisYaw: -.10,
  torsoX: .055, torsoY: -.13, torsoZ: -.025,
  leftX: -.23, leftY: .43, leftZ: -.40,
  rightX: .235, rightY: .35, rightZ: -.36,
  leftRX: 1.30, leftRY: -.10, leftRZ: -.12,
  rightRX: 1.22, rightRY: .12, rightRZ: .12,
  leftKick: 0, rightKick: 0,
  leftFootX: -.23, leftFootY: .12, leftFootZ: -.14, leftFootRX: 0, leftFootRY: -.10, leftFootRZ: 0,
  rightFootX: .23, rightFootY: .12, rightFootZ: .12, rightFootRX: 0, rightFootRY: .10, rightFootRZ: 0,
  fpLeftFootVisible: 0, fpLeftFootX: -.17, fpLeftFootY: -.95, fpLeftFootZ: -.25, fpLeftFootRX: .5, fpLeftFootRY: 0, fpLeftFootRZ: 0,
  fpRightFootVisible: 0, fpRightFootX: .17, fpRightFootY: -.95, fpRightFootZ: -.25, fpRightFootRX: .5, fpRightFootRY: 0, fpRightFootRZ: 0,
  fpLX: -.20, fpLY: -.20, fpLZ: -.40,
  fpRX: .21, fpRY: -.23, fpRZ: -.37,
  fpLRX: -.15, fpLRY: .14, fpLRZ: -.12,
  fpRRX: -.15, fpRRY: -.14, fpRRZ: .12,
  fpBladeX: 0, fpBladeY: 0, fpBladeZ: 0,
};
const kunaiGuard = {
  ...punchGuard, drop: .085, pelvisYaw: -.10, torsoY: -.12,
  leftX: -.25, leftY: .46, leftZ: -.32,
  rightX: .38, rightY: .25, rightZ: -.35,
  rightRX: -.66, rightRY: .08, rightRZ: .26,
  fpRX: .25, fpRY: -.21, fpRZ: -.42, fpRRZ: .30,
  fpBladeX: -.62, fpBladeY: .18, fpBladeZ: .33,
};
export const ATTACK_POSE_FIELDS = Object.freeze(Object.keys(punchGuard));
const key = (t, guard, edits = {}, ease = 'smooth') => ({ t, ease, pose: {...guard, ...edits} });
const p = (t, edits, ease) => key(t, punchGuard, edits, ease);
const k = (t, edits, ease) => key(t, kunaiGuard, edits, ease);
const punchClips = [
  [p(0), p(.22, {torsoY: .03, leftX: -.28, leftY: .42, leftZ: -.32, shiftZ: .015,
    fpLX: -.23, fpLY: -.18, fpLZ: -.33}),
   p(.45, {torsoY: -.34, pelvisYaw: -.18, shiftX: -.025, shiftZ: -.095, drop: .07,
    leftX: -.12, leftY: .39, leftZ: -.67, leftRX: 1.57, leftRZ: -.65,
    fpLX: -.055, fpLY: -.10, fpLZ: -.78, fpLRX: .04, fpLRZ: -.6}, 'strike'),
   p(.57, {torsoY: -.36, pelvisYaw: -.20, shiftX: -.028, shiftZ: -.10, drop: .075,
    leftX: -.10, leftY: .37, leftZ: -.66, leftRX: 1.58, leftRZ: -.72,
    fpLX: -.04, fpLY: -.11, fpLZ: -.76, fpLRZ: -.65}),
   p(.78, {torsoY: -.21, leftX: -.20, leftY: .44, leftZ: -.44,
    fpLX: -.16, fpLY: -.18, fpLZ: -.48}), p(1)],
  [p(0), p(.23, {torsoY: -.36, pelvisYaw: -.20, shiftX: .035, shiftZ: .025, drop: .11,
    rightX: .29, rightY: .30, rightZ: -.25,
    fpRX: .26, fpRY: -.22, fpRZ: -.29}),
   p(.45, {torsoY: .36, pelvisYaw: .18, shiftX: .035, shiftZ: -.12, drop: .065, torsoX: .09,
    rightX: .08, rightY: .40, rightZ: -.68, rightRX: 1.57, rightRZ: .8,
    leftX: -.24, leftY: .45, leftZ: -.33,
    fpRX: .025, fpRY: -.095, fpRZ: -.82, fpRRX: .07, fpRRZ: .8}, 'strike'),
   p(.58, {torsoY: .43, pelvisYaw: .22, shiftX: .04, shiftZ: -.13, drop: .075,
    rightX: .025, rightY: .38, rightZ: -.66, rightRX: 1.57, rightRZ: .9,
    fpRX: -.015, fpRY: -.11, fpRZ: -.78, fpRRZ: .9}),
   p(.81, {torsoY: .04, rightX: .22, rightY: .37, rightZ: -.43,
    fpRX: .15, fpRY: -.19, fpRZ: -.49}), p(1)],
  // Lift the lead knee, drive the sole through the target, then plant before the next link.
  [p(0), p(.23, {drop: .055, shiftX: .08, shiftZ: -.025, pelvisYaw: -.12, torsoX: -.10, torsoY: -.06, torsoZ: -.10,
    leftFootX: -.13, leftFootY: .66, leftFootZ: -.20, leftFootRX: .85,
    leftX: -.24, leftY: .45, leftZ: -.35, rightX: .23, rightY: .42, rightZ: -.33,
    fpLX: -.25, fpLY: -.16, fpRX: .26, fpRY: -.18,
    leftKick: 1, fpLeftFootVisible: 1, fpLeftFootX: -.16, fpLeftFootY: -.43, fpLeftFootZ: -.36, fpLeftFootRX: 1.05}),
   p(.45, {drop: .06, shiftX: .09, shiftZ: -.16, pelvisYaw: -.13, torsoX: -.20, torsoY: .04, torsoZ: -.10,
    leftFootX: -.10, leftFootY: 1.02, leftFootZ: -.86, leftFootRX: 1.10,
    leftX: -.25, leftY: .44, leftZ: -.34, rightX: .24, rightY: .43, rightZ: -.33,
    fpLX: -.26, fpLY: -.14, fpRX: .27, fpRY: -.17,
    leftKick: 1, fpLeftFootVisible: 1, fpLeftFootX: -.055, fpLeftFootY: -.17, fpLeftFootZ: -.82, fpLeftFootRX: 1.12, fpLeftFootRY: -.10}, 'strike'),
   p(.54, {drop: .065, shiftX: .09, shiftZ: -.15, pelvisYaw: -.13, torsoX: -.18, torsoY: .04, torsoZ: -.10,
    leftFootX: -.09, leftFootY: .98, leftFootZ: -.82, leftFootRX: 1.08,
    leftX: -.25, leftY: .44, leftZ: -.34, rightX: .24, rightY: .43, rightZ: -.33,
    fpLX: -.26, fpLY: -.14, fpRX: .27, fpRY: -.17,
    leftKick: 1, fpLeftFootVisible: 1, fpLeftFootX: -.05, fpLeftFootY: -.18, fpLeftFootZ: -.79, fpLeftFootRX: 1.10}),
   p(.62, {drop: .07, shiftX: .055, shiftZ: -.07, torsoX: -.06,
    leftFootX: -.16, leftFootY: .50, leftFootZ: -.20, leftFootRX: .65,
    leftKick: 1, fpLeftFootVisible: 1, fpLeftFootX: -.13, fpLeftFootY: -.46, fpLeftFootZ: -.39, fpLeftFootRX: .80}),
   p(.68, {shiftX: .025, shiftZ: -.04}), p(1)],
  // The rear hip turns through a horizontal kick; the lead boot pivots but stays planted.
  [p(0), p(.24, {drop: .05, shiftX: -.10, shiftZ: -.015, pelvisYaw: -.23, torsoX: -.10, torsoY: -.35, torsoZ: .11,
    rightFootX: .40, rightFootY: .69, rightFootZ: -.12, rightFootRX: .55, rightFootRY: -.70, rightFootRZ: .55,
    leftFootRY: .15,
    leftX: -.25, leftY: .44, leftZ: -.33, rightX: .25, rightY: .43, rightZ: -.30,
    fpLX: -.26, fpLY: -.15, fpRX: .27, fpRY: -.16,
    rightKick: 1, fpRightFootVisible: 1, fpRightFootX: .45, fpRightFootY: -.40, fpRightFootZ: -.34, fpRightFootRX: .80, fpRightFootRY: -.65, fpRightFootRZ: .55}),
   p(.45, {drop: .025, shiftX: -.10, shiftZ: -.14, pelvisYaw: .65, torsoX: -.17, torsoY: -.30, torsoZ: .18,
    rightFootX: -.02, rightFootY: 1.08, rightFootZ: -.91, rightFootRX: .30, rightFootRY: .55, rightFootRZ: 1.0,
    leftFootRY: .55,
    leftX: -.27, leftY: .45, leftZ: -.32, rightX: .25, rightY: .42, rightZ: -.30,
    fpLX: -.27, fpLY: -.14, fpRX: .28, fpRY: -.15,
    rightKick: 1, fpRightFootVisible: 1, fpRightFootX: .035, fpRightFootY: -.14, fpRightFootZ: -.79, fpRightFootRX: .45, fpRightFootRY: .55, fpRightFootRZ: .90}, 'strike'),
   p(.60, {drop: .04, shiftX: -.10, shiftZ: -.12, pelvisYaw: .92, torsoX: -.13, torsoY: -.42, torsoZ: .17,
    rightFootX: -.38, rightFootY: .96, rightFootZ: -.61, rightFootRX: .28, rightFootRY: 1.05, rightFootRZ: 1.10,
    leftFootRY: .65,
    leftX: -.27, leftY: .45, leftZ: -.32, rightX: .25, rightY: .42, rightZ: -.30,
    fpLX: -.26, fpLY: -.14, fpRX: .27, fpRY: -.15,
    rightKick: 1, fpRightFootVisible: 1, fpRightFootX: -.35, fpRightFootY: -.18, fpRightFootZ: -.63, fpRightFootRX: .40, fpRightFootRY: 1.0, fpRightFootRZ: 1.1}),
   p(.78, {drop: .06, shiftX: -.065, shiftZ: -.04, pelvisYaw: .24, torsoY: -.16, torsoZ: .07,
    rightFootX: .14, rightFootY: .54, rightFootZ: -.18, rightFootRX: .35, rightFootRY: .15, rightFootRZ: .3,
    leftFootRY: .15,
    rightKick: 1, fpRightFootVisible: 1, fpRightFootX: .18, fpRightFootY: -.49, fpRightFootZ: -.37, fpRightFootRX: .7, fpRightFootRY: .15, fpRightFootRZ: .3}),
   p(.94), p(1)],
];
// Each follow-through doubles as the next chamber, so fast clicks keep the
// blade on the same side of the body while the hips change direction.
const lowCut = {
  pelvisYaw: .25, torsoX: .15, torsoY: .53, torsoZ: .10, shiftZ: -.10, drop: .12,
  rightX: -.23, rightY: .18, rightZ: -.45,
  rightRX: -2.10, rightRY: .20, rightRZ: .88,
  leftX: -.34, leftY: .49, leftZ: -.17,
  fpLX: -.28, fpLY: -.13, fpLZ: -.37,
  fpRX: -.15, fpRY: -.24, fpRZ: -.54, fpRRX: .32, fpRRY: .46, fpRRZ: .70,
  fpBladeX: -1.97, fpBladeY: .08, fpBladeZ: .81,
};
const highCut = {
  pelvisYaw: -.12, torsoX: .02, torsoY: -.26, torsoZ: -.05, shiftZ: -.04, drop: .055,
  rightX: .56, rightY: .57, rightZ: -.32,
  rightRX: -.62, rightRY: -.12, rightRZ: -.54,
  fpRX: .32, fpRY: -.07, fpRZ: -.48, fpRRX: .26, fpRRY: .07, fpRRZ: -.30,
  fpBladeX: -.72, fpBladeY: -.10, fpBladeZ: -.43,
};
const kunaiClips = [
  // Shoulder-high draw, diagonal downward cut, then lift back to guard.
  [k(0), k(.22, {...highCut, torsoY: -.36, rightZ: -.17, rightY: .64, shiftZ: .01}),
   k(.45, {pelvisYaw: .14, torsoY: .31, torsoX: .11, shiftZ: -.11, shiftX: .02,
    rightX: .10, rightY: .45, rightZ: -.58, rightRX: -1.64, rightRY: .11, rightRZ: .21,
    leftX: -.31, leftY: .46, leftZ: -.23,
    fpLX: -.26, fpLY: -.15, fpRX: .19, fpRY: -.165, fpRZ: -.68, fpRRX: .55, fpRRY: .27, fpRRZ: .50,
    fpBladeX: -.86, fpBladeY: -.38, fpBladeZ: .58}, 'slice'),
   k(.68, lowCut),
   k(.84, {torsoY: .16, rightX: .13, rightY: .15, rightZ: -.39, rightRX: -1.38, rightRZ: .38,
    fpRX: .11, fpRY: -.27, fpRZ: -.46, fpBladeX: -1.16}), k(1)],
  // Uncoil from the left hip into a rising backhand.
  [k(0, lowCut), k(.22, {...lowCut, torsoY: .58, rightX: -.27, rightY: .11, shiftZ: -.045, drop: .14}),
   k(.45, {pelvisYaw: .12, torsoY: .19, torsoX: .09, shiftZ: -.105, drop: .09,
    rightX: .04, rightY: .39, rightZ: -.55, rightRX: -1.43, rightRY: -.08, rightRZ: .07,
    leftX: -.31, leftY: .46, leftZ: -.23,
    fpLX: -.26, fpLY: -.16, fpRX: -.15, fpRY: -.145, fpRZ: -.67, fpRRX: .52, fpRRY: .34, fpRRZ: -.19,
    fpBladeX: -.92, fpBladeY: .38, fpBladeZ: -.55}, 'slice'),
   k(.68, highCut), k(1)],
  // Pull the elbow in and rotate through the shoulder for a straight finish.
  [k(0, highCut), k(.22, {pelvisYaw: -.16, torsoY: -.24, shiftZ: .015, drop: .12,
    rightX: .41, rightY: .30, rightZ: -.17, rightRX: -1.34, rightRZ: .48,
    fpRX: .29, fpRY: -.24, fpRZ: -.33, fpBladeX: -1.04, fpBladeZ: .65}),
   k(.45, {pelvisYaw: .22, torsoY: .41, torsoX: .15, shiftZ: -.15, shiftX: .03, drop: .075,
    rightX: .06, rightY: .44, rightZ: -.68, rightRX: -1.48, rightRZ: .16,
    leftX: -.31, leftY: .47, leftZ: -.19,
    fpLX: -.27, fpLY: -.18, fpRX: .19, fpRY: -.147, fpRZ: -.78, fpRRX: .6, fpRRY: .22, fpRRZ: .18,
    fpBladeX: -.93, fpBladeY: -.38, fpBladeZ: .58}, 'strike'),
   k(.58, {pelvisYaw: .23, torsoY: .44, torsoX: .17, shiftZ: -.16, shiftX: .03,
    rightX: .05, rightY: .42, rightZ: -.68, rightRX: -1.50, rightRZ: .14,
    leftX: -.31, leftY: .47, leftZ: -.19,
    fpLX: -.27, fpLY: -.18, fpRX: .18, fpRY: -.16, fpRZ: -.79, fpRRX: .6, fpRRY: .22, fpRRZ: .20,
    fpBladeX: -.91, fpBladeY: -.38, fpBladeZ: .56}),
   k(.82, {torsoY: .11, rightX: .31, rightY: .26, rightZ: -.41, rightRX: -1.08,
    fpRX: .21, fpRY: -.24, fpRZ: -.47, fpBladeX: -.90}), k(1)],
];
const smooth = t => t * t * (3 - 2 * t);
export function createAttackPose() { return {...punchGuard}; }
export function sampleAttackPose(kind, stage, progress, out = createAttackPose()) {
  const guard = kind === 'kunai' ? kunaiGuard : punchGuard;
  if (!Number.isFinite(progress)) {
    for (const name of ATTACK_POSE_FIELDS) out[name] = guard[name];
    return out;
  }
  const clips = kind === 'kunai' ? kunaiClips : punchClips;
  const clip = clips[Math.min(clips.length, Math.max(1, Math.round(stage) || 1)) - 1];
  const t = Math.max(0, Math.min(1, progress));
  let i = 1;
  while (i < clip.length - 1 && clip[i].t < t) i++;
  const a = clip[i - 1], b = clip[i];
  const u = (t - a.t) / (b.t - a.t);
  // A cut carries momentum through contact. Use a cubic with a shared
  // tangent at contact and zero velocity at each end of the swing.
  if (b.ease === 'slice' || a.ease === 'slice') {
    const entering = b.ease === 'slice';
    const start = entering ? a : clip[i - 2], end = entering ? clip[i + 1] : b;
    const h = (entering ? u * u * (u - 1) : u * (1 - u) ** 2) * 1.5 * (b.t - a.t) / (end.t - start.t);
    const weight = smooth(u);
    for (const name of ATTACK_POSE_FIELDS) {
      out[name] = a.pose[name] + (b.pose[name] - a.pose[name]) * weight + (end.pose[name] - start.pose[name]) * h;
    }
    return out;
  }
  // The strike accelerates out of the chamber; recovery is deliberately softer.
  const weight = b.ease === 'strike' ? u * u : smooth(u);
  for (const name of ATTACK_POSE_FIELDS) out[name] = a.pose[name] + (b.pose[name] - a.pose[name]) * weight;
  return out;
}
