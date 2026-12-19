import { COMBOS, getComboStatus, learnCombo, selectCombo } from './combat.mjs';

export function createGameUI({ progress, combat, gadgets, onChange, onMenuChange }) {
  const dialog = document.querySelector('#scrolls-dialog');
  const openButton = document.querySelector('#scrolls');
  const scrollsLabel = document.querySelector('#scrolls-label');
  const cards = document.querySelector('#scroll-list');
  const gadgetSelect = document.querySelector('#gadget-select');
  const message = document.querySelector('#combat-message');
  const equipment = document.querySelector('#equipment-name');
  const chain = document.querySelector('#combo-name');
  const attackLabel = document.querySelector('#attack-chain');
  const touch = matchMedia('(pointer: coarse)').matches;
  let lastAttackLabel = '';
  let messageUntil = 0;

  function notify(text, seconds = 3) {
    message.textContent = text;
    messageUntil = performance.now() + seconds * 1000;
  }

  function refreshEquipment() {
    const equipped = combat.equipped;
    const selected = gadgets.find(gadget => gadget.id === combat.selectedGadgetId);
    equipment.textContent = equipped?.name || 'Unarmed';
    document.querySelector('#gadget-hint').textContent = selected
      ? `F · ${equipped ? 'put away' : 'equip'} ${selected.name}` : 'No gadget available';
    document.querySelector('#touch-gadget').textContent = equipped ? 'Stow' : selected?.name ?? 'Gadget';
    document.querySelector('#touch-gadget').disabled = !selected;
    gadgetSelect.value = selected?.id || '';
    const selectedId = equipped ? progress.selectedWeaponCombo : progress.selectedCombo;
    chain.textContent = COMBOS.find(combo => combo.id === selectedId)?.name || (equipped ? 'Kunai Cut' : COMBOS[0].name);
  }

  function refresh() {
    refreshEquipment();
    const ready = COMBOS.filter(combo => {
      const status = getComboStatus(progress, combo.id);
      return !status.learned && status.available;
    }).length;
    scrollsLabel.textContent = ready ? `Scrolls · ${ready}` : 'Scrolls';
    document.querySelector('#scroll-progress').textContent = `${progress.hits} hits · ${progress.weaponHits} with the kunai`;
    if (!dialog.open) return;
    cards.replaceChildren();
    for (const combo of COMBOS) {
      const status = getComboStatus(progress, combo.id);
      const weapon = combo.kind === 'kunai';
      const selected = (weapon ? progress.selectedWeaponCombo : progress.selectedCombo) === combo.id;
      const card = document.createElement('article');
      card.className = `scroll-card ${status.learned ? 'learned' : status.available ? 'ready' : 'locked'}${selected ? ' selected' : ''}`;
      const header = document.createElement('div');
      header.className = 'scroll-heading';
      const title = document.createElement('h3');
      title.textContent = combo.name;
      const badge = document.createElement('span');
      badge.className = 'scroll-state';
      badge.textContent = status.learned ? 'Learned' : status.available ? 'Ready to learn' : 'Locked';
      header.append(title, badge);
      const inputs = document.createElement('p');
      inputs.className = 'scroll-input';
      inputs.textContent = `${touch ? 'Tap' : 'Click'} × ${combo.steps} · ${weapon ? 'kunai' : 'unarmed'}`;
      const description = document.createElement('p');
      description.className = 'scroll-description';
      description.textContent = combo.description;
      const requirement = document.createElement('p');
      requirement.className = 'scroll-requirement';
      requirement.textContent = combo.requiredHits
        ? `${combo.requiredHits - status.remainingHits} / ${combo.requiredHits} ${weapon ? 'kunai ' : ''}hits${status.requiresLabel ? ` · learn ${status.requiresLabel} first` : ''}`
        : 'Available from the start';
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = status.learned ? (selected ? 'Selected' : 'Use combo') : 'Learn';
      button.disabled = status.learned ? selected : !status.available;
      button.setAttribute('aria-label', `${selected ? 'Selected' : status.learned ? 'Use' : 'Learn'} ${combo.name}`);
      button.addEventListener('click', () => {
        const changed = status.learned ? selectCombo(progress, combo.id) : learnCombo(progress, combo.id);
        if (!changed) return;
        onChange();
        refresh();
        notify(`${status.learned ? 'Selected' : 'Learned'} ${combo.name}`);
      });
      card.append(header, inputs, description, requirement, button);
      cards.append(card);
    }
  }

  for (const gadget of gadgets) {
    const option = document.createElement('option');
    option.value = gadget.id;
    option.textContent = gadget.name;
    gadgetSelect.append(option);
  }
  if (!gadgets.length) {
    const option = document.createElement('option');
    option.textContent = 'No gadget available';
    option.value = '';
    gadgetSelect.append(option);
    gadgetSelect.disabled = true;
  }
  gadgetSelect.addEventListener('change', () => {
    if (combat.selectGadget(gadgetSelect.value)) onChange();
    refreshEquipment();
  });

  function open() {
    if (dialog.open) return;
    onMenuChange(true);
    if (document.pointerLockElement) document.exitPointerLock();
    dialog.showModal();
    refresh();
    document.querySelector('#close-scrolls').focus();
  }
  const close = () => { if (dialog.open) dialog.close(); };
  openButton.addEventListener('click', open);
  document.querySelector('#close-scrolls').addEventListener('click', close);
  dialog.addEventListener('close', () => {
    onMenuChange(false);
    document.querySelector('#world').focus({ preventScroll: true });
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
  });

  refresh();
  return {
    refresh, refreshEquipment, notify, open, close,
    get isOpen() { return dialog.open; },
    setStorageAvailable(available) {
      document.querySelector('#save-status').textContent = available
        ? 'Progress saves in this browser.' : 'Browser storage is unavailable; progress lasts for this visit.';
    },
    update(attack) {
      const label = attack?.label || '';
      if (label !== lastAttackLabel) {
        attackLabel.textContent = label;
        const combo = attack && COMBOS.find(combo => combo.id === attack.comboId);
        if (combo?.steps > 1) {
          const path = document.createElement('span');
          path.id = 'combo-path';
          path.setAttribute('aria-hidden', 'true');
          for (let step = 1; step <= combo.steps; step++) {
            const mark = document.createElement('i');
            if (step <= attack.stage) mark.className = 'active';
            path.append(mark);
          }
          attackLabel.append(path);
        }
        lastAttackLabel = label;
      }
      if (performance.now() > messageUntil && message.textContent) message.textContent = '';
    },
  };
}
