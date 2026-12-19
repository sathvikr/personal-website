// Combat rules have no renderer or browser dependency. Time is measured in seconds.
export const COMBOS = Object.freeze([
  { id: 'basic-punch', name: 'Basic Punch', description: 'A single straight punch.', kind: 'punch', steps: 1, requiredHits: 0 },
  { id: 'double-strike', name: 'Double Strike', description: 'Chain a left jab into a right cross.', kind: 'punch', steps: 2, requiredHits: 8 },
  { id: 'rising-strike', name: 'Rising Strike', description: 'Chain a jab and cross into a rising kick.', kind: 'punch', steps: 3, requiredHits: 20, requires: 'double-strike' },
  { id: 'dragon-rush', name: 'Dragon Rush', description: 'Chain a jab, cross, and rising kick into a roundhouse.', kind: 'punch', steps: 4, requiredHits: 45, requires: 'rising-strike' },
  { id: 'pole-flurry', name: 'Pole Flurry', description: 'Chain three Power Pole strikes into a spinning finish.', kind: 'pole', steps: 3, requiredHits: 12 },
].map(Object.freeze));

const combosById = new Map(COMBOS.map(combo => [combo.id, combo]));
const basicPole = { id: 'basic-pole', name: 'Power Pole', kind: 'pole', steps: 1 };
// Windup, contact and follow-through are all inside these authored clip lengths.
const attackDurations = { punch: [.24, .26, .34, .40], pole: [.32, .34, .44] };
const attackMoves = { punch: ['jab', 'cross', 'front-kick', 'roundhouse'], pole: ['pole-sweep', 'pole-thrust', 'pole-spin'] };
const recoveryTime = attack => attack.combo.steps > 1 && attack.stage === attack.combo.steps ? .055 : .025;
const count = value => Number.isFinite(value) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(value))) : 0;
const practiceFor = (progress, combo) => combo.kind === 'pole' ? count(progress.poleHits) : count(progress.hits);

export function createProgress(saved) {
  const source = saved && typeof saved === 'object' && saved.version === 1 ? saved : {};
  const progress = {
    version: 1,
    hits: count(source.hits),
    poleHits: Math.min(count(source.poleHits), count(source.hits)),
    unlocked: ['basic-punch'],
    selectedCombo: 'basic-punch',
    selectedPoleCombo: null,
  };
  const savedUnlocks = new Set(Array.isArray(source.unlocked) ? source.unlocked : []);
  for (const combo of COMBOS) {
    if (combo.id === 'basic-punch' || !savedUnlocks.has(combo.id)) continue;
    if (practiceFor(progress, combo) >= combo.requiredHits && (!combo.requires || progress.unlocked.includes(combo.requires))) {
      progress.unlocked.push(combo.id);
    }
  }
  selectCombo(progress, source.selectedCombo);
  selectCombo(progress, source.selectedPoleCombo);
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
  progress[combo.kind === 'pole' ? 'selectedPoleCombo' : 'selectedCombo'] = id;
  return true;
}

export function registerHit(progress, kind) {
  if (kind !== 'punch' && kind !== 'pole') return false;
  progress.hits = count(count(progress.hits) + 1);
  if (kind === 'pole') progress.poleHits = count(count(progress.poleHits) + 1);
  return true;
}

export function createCombat({ gadgets = [], progress = createProgress() } = {}) {
  const inventory = new Map();
  for (const gadget of Array.isArray(gadgets) ? gadgets : []) {
    if (gadget && typeof gadget.id === 'string' && gadget.id && !inventory.has(gadget.id)) {
      inventory.set(gadget.id, { ...gadget });
    }
  }
  let selectedGadgetId = inventory.keys().next().value ?? null;
  let equippedId = null;
  let active = null;
  const queuedClicks = [];
  let chain = null;
  let clock = 0;
  let blockedUntil = 0;
  let nextId = 1;
  const pendingStrikes = [];

  function selectedCombo() {
    const kind = equippedId ? 'pole' : 'punch';
    const id = kind === 'pole' ? progress.selectedPoleCombo : progress.selectedCombo;
    const selected = combosById.get(id);
    return selected?.kind === kind && progress.unlocked.includes(id)
      ? selected
      : kind === 'pole' ? basicPole : combosById.get('basic-punch');
  }

  function start(combo, stage, startedAt, chained = false) {
    const kick = combo.kind === 'punch' && stage >= 3;
    active = {
      id: nextId++, kind: combo.kind, stage, comboId: combo.id,
      label: combo.steps > 1 ? `${combo.name} · ${stage}/${combo.steps}` : combo.name,
      move: attackMoves[combo.kind][stage - 1], chained,
      reach: kick ? (stage === 3 ? .73 : .80) : (combo.kind === 'pole' ? 1.0 : .60) + (stage - 1) * .02,
      strikeHeight: kick ? .72 : .85,
      damage: (combo.kind === 'pole' ? 14 : 10) + (stage - 1) * 4,
      startedAt, duration: attackDurations[combo.kind][stage - 1],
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
    get selectedGadgetId() { return selectedGadgetId; },
    selectGadget(id) {
      if (active || !inventory.has(id)) return false;
      selectedGadgetId = id;
      if (equippedId) equippedId = id;
      chain = null;
      return true;
    },
    toggleGadget() {
      if (active || !selectedGadgetId) return false;
      equippedId = equippedId ? null : selectedGadgetId;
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
