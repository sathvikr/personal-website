// Combat rules have no renderer or browser dependency. Time is measured in seconds.
export const COMBOS = Object.freeze([
  { id: 'basic-punch', name: 'Spark Jab', description: 'Snap a quick left jab from guard.', kind: 'punch', steps: 1, requiredHits: 0 },
  { id: 'double-strike', name: 'Thunderclap', description: 'Follow the jab with a right cross.', kind: 'punch', steps: 2, requiredHits: 8 },
  { id: 'rising-strike', name: 'Rising Gale', description: 'Drive a rising kick through the opening after the jab and cross.', kind: 'punch', steps: 3, requiredHits: 20, requires: 'double-strike' },
  { id: 'storm-rush', name: 'Storm Rush', description: 'Jab, cross, then chain a front kick into a roundhouse.', kind: 'punch', steps: 4, requiredHits: 45, requires: 'rising-strike' },
  { id: 'kunai-flurry', name: 'Kunai Flurry', description: 'Cut diagonally, reverse the blade, then finish with a thrust.', kind: 'kunai', steps: 3, requiredHits: 12 },
].map(Object.freeze));

const combosById = new Map(COMBOS.map(combo => [combo.id, combo]));
const basicKunai = { id: 'basic-kunai', name: 'Kunai Cut', kind: 'kunai', steps: 1 };
// Windup, contact and follow-through are all inside these authored clip lengths.
const attacks = {
  punch: [
    { move: 'jab', duration: .24, reach: .60, strikeHeight: .85, damage: 10 },
    { move: 'cross', duration: .26, reach: .62, strikeHeight: .85, damage: 14 },
    { move: 'front-kick', duration: .34, reach: .73, strikeHeight: .72, damage: 18 },
    { move: 'roundhouse', duration: .40, reach: .80, strikeHeight: .72, damage: 22 },
  ],
  kunai: [
    { move: 'cut', duration: .24, reach: .82, strikeHeight: .80, damage: 14 },
    { move: 'reverse-cut', duration: .25, reach: .80, strikeHeight: .82, damage: 18 },
    { move: 'thrust', duration: .32, reach: .91, strikeHeight: .85, damage: 22 },
  ],
};
const recoveryTime = attack => attack.combo.steps > 1 && attack.stage === attack.combo.steps ? .055 : .025;
const count = value => Number.isFinite(value) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(value))) : 0;
const practiceFor = (progress, combo) => combo.kind === 'kunai' ? count(progress.weaponHits) : count(progress.hits);

// Keep the existing browser storage key. Legacy saves go through the same
// threshold, prerequisite, and selection checks as a current save.
function migrateSave(saved) {
  if (saved?.version === 2) return saved;
  if (saved?.version !== 1) return {};
  const rename = id => id === 'dragon-rush' ? 'storm-rush' : id === 'pole-flurry' ? 'kunai-flurry' : id;
  return {
    hits: saved.hits,
    weaponHits: saved.poleHits,
    unlocked: Array.isArray(saved.unlocked) ? saved.unlocked.map(rename) : [],
    selectedCombo: rename(saved.selectedCombo),
    selectedWeaponCombo: rename(saved.selectedPoleCombo),
    selectedGadgetId: saved.selectedGadgetId === 'power-pole' ? 'kunai' : saved.selectedGadgetId,
  };
}

export function createProgress(saved) {
  const source = migrateSave(saved);
  const progress = {
    version: 2,
    hits: count(source.hits),
    weaponHits: Math.min(count(source.weaponHits), count(source.hits)),
    unlocked: ['basic-punch'],
    selectedCombo: 'basic-punch',
    selectedWeaponCombo: null,
    selectedGadgetId: typeof source.selectedGadgetId === 'string' ? source.selectedGadgetId : null,
  };
  const savedUnlocks = new Set(Array.isArray(source.unlocked) ? source.unlocked : []);
  for (const combo of COMBOS) {
    if (combo.id === 'basic-punch' || !savedUnlocks.has(combo.id)) continue;
    if (practiceFor(progress, combo) >= combo.requiredHits && (!combo.requires || progress.unlocked.includes(combo.requires))) {
      progress.unlocked.push(combo.id);
    }
  }
  if (combosById.get(source.selectedCombo)?.kind === 'punch') selectCombo(progress, source.selectedCombo);
  if (combosById.get(source.selectedWeaponCombo)?.kind === 'kunai') selectCombo(progress, source.selectedWeaponCombo);
  return progress;
}

export function getComboStatus(progress, id) {
  const combo = combosById.get(id);
  if (!combo) return { learned: false, available: false, remainingHits: 0 };
  const learned = progress.unlocked.includes(id);
  const remainingHits = Math.max(0, combo.requiredHits - practiceFor(progress, combo));
  const missingPrerequisite = combo.requires && !progress.unlocked.includes(combo.requires);
  return {
    learned,
    available: !learned && remainingHits === 0 && !missingPrerequisite,
    remainingHits,
    ...(missingPrerequisite ? { requiresLabel: combosById.get(combo.requires).name } : {}),
  };
}

export function learnCombo(progress, id) {
  if (!getComboStatus(progress, id).available) return false;
  progress.unlocked.push(id);
  return selectCombo(progress, id);
}

export function selectCombo(progress, id) {
  const combo = combosById.get(id);
  if (!combo || !progress.unlocked.includes(id)) return false;
  progress[combo.kind === 'kunai' ? 'selectedWeaponCombo' : 'selectedCombo'] = id;
  return true;
}

export function registerHit(progress, kind) {
  if (kind !== 'punch' && kind !== 'kunai') return false;
  progress.hits = count(count(progress.hits) + 1);
  if (kind === 'kunai') progress.weaponHits = count(count(progress.weaponHits) + 1);
  return true;
}

export function createCombat({ gadgets = [], progress = createProgress() } = {}) {
  const inventory = new Map();
  for (const gadget of Array.isArray(gadgets) ? gadgets : []) {
    if (gadget && typeof gadget.id === 'string' && gadget.id && !inventory.has(gadget.id)) {
      inventory.set(gadget.id, { ...gadget });
    }
  }
  if (!inventory.has(progress.selectedGadgetId)) progress.selectedGadgetId = inventory.keys().next().value ?? null;
  let equippedId = null;
  let active = null;
  const queuedClicks = [];
  let chain = null;
  let clock = 0;
  let blockedUntil = 0;
  let nextId = 1;
  const pendingStrikes = [];

  function selectedCombo() {
    const kind = equippedId ? 'kunai' : 'punch';
    const id = equippedId ? progress.selectedWeaponCombo : progress.selectedCombo;
    const selected = combosById.get(id);
    return selected?.kind === kind && progress.unlocked.includes(id)
      ? selected
      : equippedId ? basicKunai : combosById.get('basic-punch');
  }

  function start(combo, stage, startedAt, chained = false) {
    active = {
      id: nextId++, kind: combo.kind, stage, comboId: combo.id,
      label: combo.steps > 1 ? `${combo.name} · ${stage}/${combo.steps}` : combo.name,
      ...attacks[combo.kind][stage - 1], chained, startedAt,
      combo, struck: false,
    };
  }

  function snapshot(attack = active) {
    if (!attack) return null;
    const { id, kind, stage, comboId, label, move, chained, reach, strikeHeight, damage } = attack;
    return { id, kind, stage, comboId, label, move, chained, reach, strikeHeight, damage,
      progress: Math.max(0, Math.min(1, (clock - attack.startedAt) / attack.duration)) };
  }

  function advance(time) {
    if (Number.isFinite(time)) clock = Math.max(clock, time);
    while (active) {
      const endsAt = active.startedAt + active.duration;
      if (!active.struck && clock >= active.startedAt + active.duration * .45) {
        active.struck = true;
        const { progress: unused, ...strike } = snapshot();
        pendingStrikes.push(strike);
      }
      // A queued continuation cuts only the recovery, never the contact. Late
      // presses start at their actual time instead of backdating the next hit.
      const linksAt = Math.max(active.startedAt + active.duration * .68, queuedClicks[0] ?? Infinity);
      if (queuedClicks.length && active.stage < active.combo.steps && clock >= linksAt) {
        const finished = active;
        queuedClicks.shift();
        start(finished.combo, finished.stage + 1, linksAt, true);
        continue;
      }
      if (clock < endsAt) break;
      const finished = active;
      active = null;
      queuedClicks.length = 0;
      if (finished.stage >= finished.combo.steps) {
        chain = null;
        blockedUntil = Math.max(blockedUntil, endsAt + recoveryTime(finished));
      } else {
        chain = { comboId: finished.comboId, stage: finished.stage, endedAt: endsAt };
      }
    }
    if (chain && clock > chain.endedAt + .65) chain = null;
  }

  return {
    get attack() { return snapshot(); },
    get equipped() { return inventory.get(equippedId) ?? null; },
    get selectedGadgetId() { return progress.selectedGadgetId; },
    selectGadget(id) {
      if (active || !inventory.has(id)) return false;
      progress.selectedGadgetId = id;
      if (equippedId) equippedId = id;
      chain = null;
      return true;
    },
    toggleGadget() {
      if (active || !inventory.has(progress.selectedGadgetId)) return false;
      equippedId = equippedId ? null : progress.selectedGadgetId;
      chain = null;
      return true;
    },
    click(time) {
      advance(time);
      if (active) {
        // One press per remaining learned move, with no automatic extra loop.
        if (queuedClicks.length >= active.combo.steps - active.stage) return false;
        queuedClicks.push(clock);
        advance(clock);
        return true;
      }
      if (clock < blockedUntil) return false;
      const combo = selectedCombo();
      const stage = chain?.comboId === combo.id && chain.stage < combo.steps ? chain.stage + 1 : 1;
      start(combo, stage, clock, stage > 1);
      return true;
    },
    tick(time) {
      advance(time);
      return { attack: snapshot(), strikes: pendingStrikes.splice(0) };
    },
    cancel() {
      if (active) blockedUntil = Math.max(blockedUntil, active.startedAt + active.duration + recoveryTime(active));
      active = null;
      queuedClicks.length = 0;
      chain = null;
      pendingStrikes.length = 0;
    },
  };
}
