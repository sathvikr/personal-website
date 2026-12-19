// Authored motion, in the avatar's unscaled local coordinates. Contact is at .45.
// Fists are targets for two-bone arms, not rotations of a rigid windmilling limb.
const punchGuard = {
  shiftX: 0, drop: .085, shiftZ: -.025, pelvisYaw: -.10,
  torsoX: .055, torsoY: -.13, torsoZ: -.025,
  leftX: -.23, leftY: .43, leftZ: -.40,
  rightX: .235, rightY: .35, rightZ: -.36,
  leftRX: 1.30, leftRY: -.10, leftRZ: -.12,
  rightRX: 1.22, rightRY: .12, rightRZ: .12,
  grip: 0, staffX: 0, staffY: 0, staffZ: 0,
  fpLX: -.20, fpLY: -.20, fpLZ: -.40,
  fpRX: .21, fpRY: -.23, fpRZ: -.37,
  fpLRX: -.15, fpLRY: .14, fpLRZ: -.12,
  fpRRX: -.15, fpRRY: -.14, fpRRZ: .12,
  fpStaffX: -.18, fpStaffY: 0, fpStaffZ: -.20,
};
const poleGuard = {
  ...punchGuard, drop: .075, pelvisYaw: -.12, torsoY: -.16,
  rightX: .16, rightY: .30, rightZ: -.30,
  leftX: -.12, leftY: .38, leftZ: -.35,
  grip: 1, staffX: -.22, staffY: 0, staffZ: -.62,
  fpRX: .23, fpRY: -.18, fpRZ: -.43,
  fpLX: -.09, fpLY: -.13, fpLZ: -.49,
  fpStaffX: -.25, fpStaffZ: -.64,
};
export const ATTACK_POSE_FIELDS = Object.freeze(Object.keys(punchGuard));
const key = (t, guard, edits = {}, ease = 'smooth') => ({ t, ease, pose: {...guard, ...edits} });
const p = (t, edits, ease) => key(t, punchGuard, edits, ease);
const s = (t, edits, ease) => key(t, poleGuard, edits, ease);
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
  [p(0), p(.25, {drop: .17, shiftX: -.045, shiftZ: .025, torsoX: .17, torsoY: .22, pelvisYaw: .08,
    leftX: -.29, leftY: .07, leftZ: -.26, leftRX: .45,
    fpLX: -.25, fpLY: -.37, fpLZ: -.30, fpLRX: -.5}),
   p(.45, {drop: .055, shiftX: -.035, shiftZ: -.11, torsoX: -.06, torsoY: -.36, pelvisYaw: -.18,
    leftX: -.11, leftY: .56, leftZ: -.59, leftRX: 2.25, leftRZ: -.3,
    rightX: .22, rightY: .43, rightZ: -.34,
    fpLX: -.05, fpLY: .035, fpLZ: -.69, fpLRX: -.85, fpLRZ: -.3}, 'strike'),
   p(.59, {drop: .035, shiftX: -.03, shiftZ: -.095, torsoX: -.08, torsoY: -.43, pelvisYaw: -.20,
    leftX: -.09, leftY: .67, leftZ: -.48, leftRX: 2.6, leftRZ: -.25,
    fpLX: -.025, fpLY: .13, fpLZ: -.58, fpLRX: -1.1}),
   p(.80, {drop: .07, torsoY: -.25, leftX: -.20, leftY: .53, leftZ: -.39,
    fpLX: -.15, fpLY: -.04, fpLZ: -.47}), p(1)],
  [p(0), p(.27, {drop: .14, shiftZ: .045, shiftX: .04, torsoY: -.48, pelvisYaw: -.25, torsoX: .02,
    rightX: .38, rightY: .32, rightZ: -.16,
    fpRX: .32, fpRY: -.20, fpRZ: -.26, fpRRZ: -.3}),
   p(.45, {drop: .075, shiftZ: -.16, shiftX: .055, torsoY: .56, pelvisYaw: .26, torsoX: .16,
    rightX: .0, rightY: .40, rightZ: -.71, rightRX: 1.7, rightRY: -.4, rightRZ: 1.15,
    leftX: -.27, leftY: .46, leftZ: -.30,
    fpRX: -.075, fpRY: -.07, fpRZ: -.83, fpRRX: .12, fpRRY: -.35, fpRRZ: 1.15}, 'strike'),
   p(.60, {drop: .09, shiftZ: -.17, shiftX: .06, torsoY: .64, pelvisYaw: .30, torsoX: .15,
    rightX: -.11, rightY: .37, rightZ: -.63, rightRX: 1.7, rightRZ: 1.3,
    fpRX: -.17, fpRY: -.10, fpRZ: -.69, fpRRY: -.5, fpRRZ: 1.3}),
   p(.82, {torsoY: .14, drop: .10, rightX: .16, rightY: .36, rightZ: -.39,
    fpRX: .12, fpRY: -.19, fpRZ: -.46}), p(1)],
];
const poleClips = [
  [s(0), s(.23, {torsoY: -.44, pelvisYaw: -.23, shiftZ: .02, drop: .105,
    rightX: .32, rightY: .33, rightZ: -.10, staffX: .05, staffY: -.20, staffZ: -.80,
    fpRX: .36, fpRY: -.10, fpRZ: -.33, fpStaffX: .2, fpStaffZ: -.75}),
   s(.45, {torsoY: .30, pelvisYaw: .15, shiftZ: -.11, shiftX: .02,
    rightX: .055, rightY: .22, rightZ: -.36, staffX: -1.12, staffY: .10, staffZ: .20,
    fpRX: .005, fpRY: -.20, fpRZ: -.65, fpStaffX: -1.05, fpStaffZ: 1.12}, 'strike'),
   s(.61, {torsoY: .43, pelvisYaw: .22, shiftZ: -.10,
    rightX: -.04, rightY: .13, rightZ: -.30, staffX: -1.25, staffY: .15, staffZ: 1.40,
    fpRX: -.19, fpRY: -.31, fpRZ: -.52, fpStaffX: -.80, fpStaffZ: 1.7}),
   s(.82, {torsoY: .08, rightX: .12, rightY: .18, rightZ: -.29, staffX: -.42, staffZ: -.15,
    fpRX: .10, fpRY: -.26, fpRZ: -.45, fpStaffZ: -.2}), s(1)],
  [s(0), s(.23, {drop: .105, shiftZ: .045, torsoY: .27, pelvisYaw: .15,
    rightX: .20, rightY: .20, rightZ: -.18, staffX: -1.1, staffY: -.35, staffZ: .15,
    fpRX: .25, fpRY: -.27, fpRZ: -.30, fpStaffX: -1.12, fpStaffZ: .2}),
   s(.45, {drop: .07, shiftZ: -.15, torsoY: -.25, pelvisYaw: -.15,
    rightX: .17, rightY: .31, rightZ: -.48, staffX: -1.55, staffY: .10, staffZ: .08,
    fpRX: .065, fpRY: -.17, fpRZ: -.79, fpStaffX: -1.47, fpStaffZ: .08}, 'strike'),
   s(.60, {drop: .075, shiftZ: -.16, torsoY: -.29, pelvisYaw: -.16,
    rightX: .15, rightY: .31, rightZ: -.48, staffX: -1.58, staffY: .10, staffZ: .08,
    fpRX: .055, fpRY: -.18, fpRZ: -.76, fpStaffX: -1.5, fpStaffZ: .1}),
   s(.80, {torsoY: -.23, rightX: .22, rightY: .23, rightZ: -.36, staffX: -.75, staffZ: .3,
    fpRX: .18, fpRY: -.24, fpRZ: -.49, fpStaffX: -.8, fpStaffZ: .4}), s(1)],
  [s(0), s(.22, {drop: .12, shiftZ: .02, torsoY: .42, pelvisYaw: .20,
    rightX: .32, rightY: .45, rightZ: -.14, staffX: -.1, staffZ: -1.65, grip: 0,
    leftX: -.22, leftY: .41, leftZ: -.34,
    fpRX: .32, fpRY: .02, fpRZ: -.37, fpStaffX: -.05, fpStaffZ: -1.65}),
   s(.45, {drop: .065, shiftZ: -.14, torsoY: -.58, pelvisYaw: -.28, torsoX: .13,
    rightX: .13, rightY: .40, rightZ: -.49, staffX: 1.55, staffY: .12, staffZ: -3.05, grip: 0,
    leftX: -.24, leftY: .42, leftZ: -.30,
    fpRX: .07, fpRY: -.08, fpRZ: -.69, fpStaffX: 1.5, fpStaffZ: -3.05}, 'strike'),
   s(.63, {drop: .10, shiftZ: -.11, torsoY: -.66, pelvisYaw: -.30, torsoX: .13,
    rightX: -.04, rightY: .18, rightZ: -.35, staffX: .1, staffZ: -4.65, grip: 0,
    fpRX: -.17, fpRY: -.29, fpRZ: -.52, fpStaffX: .1, fpStaffZ: -4.65}),
   s(.84, {torsoY: -.32, rightX: .10, rightY: .19, rightZ: -.31, staffX: -.22, staffZ: -5.35, grip: .5,
    fpRX: .10, fpRY: -.27, fpRZ: -.45, fpStaffZ: -5.45}),
   s(1, {staffZ: -.62 - Math.PI * 2, fpStaffZ: -.64 - Math.PI * 2})],
];
const smooth = t => t * t * (3 - 2 * t);
export function createAttackPose() { return {...punchGuard}; }
export function sampleAttackPose(kind, stage, progress, out = createAttackPose()) {
  const guard = kind === 'pole' ? poleGuard : punchGuard;
  if (!Number.isFinite(progress)) {
    for (const name of ATTACK_POSE_FIELDS) out[name] = guard[name];
    return out;
  }
  const clips = kind === 'pole' ? poleClips : punchClips;
  const clip = clips[Math.min(clips.length, Math.max(1, Math.round(stage) || 1)) - 1];
  const t = Math.max(0, Math.min(1, progress));
  let i = 1;
  while (i < clip.length - 1 && clip[i].t < t) i++;
  const a = clip[i - 1], b = clip[i];
  let u = (t - a.t) / (b.t - a.t);
  // The strike accelerates out of the chamber; recovery is deliberately softer.
  u = b.ease === 'strike' ? u * u : smooth(u);
  for (const name of ATTACK_POSE_FIELDS) out[name] = a.pose[name] + (b.pose[name] - a.pose[name]) * u;
  return out;
}
