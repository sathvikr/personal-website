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
  leftKick: 0, rightKick: 0,
  leftFootX: -.23, leftFootY: .12, leftFootZ: -.14, leftFootRX: 0, leftFootRY: -.10, leftFootRZ: 0,
  rightFootX: .23, rightFootY: .12, rightFootZ: .12, rightFootRX: 0, rightFootRY: .10, rightFootRZ: 0,
  fpLeftFootVisible: 0, fpLeftFootX: -.17, fpLeftFootY: -.95, fpLeftFootZ: -.25, fpLeftFootRX: .5, fpLeftFootRY: 0, fpLeftFootRZ: 0,
  fpRightFootVisible: 0, fpRightFootX: .17, fpRightFootY: -.95, fpRightFootZ: -.25, fpRightFootRX: .5, fpRightFootRY: 0, fpRightFootRZ: 0,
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
