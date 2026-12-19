import { COMBOS, getComboStatus, learnCombo, selectCombo } from './combat.mjs';

export function createGameUI({ progress, combat, gadgets, onChange, onMenuChange }) {
  const dialog = document.querySelector('#scrolls-dialog');
  const openButton = document.querySelector('#scrolls');
  const cards = document.querySelector('#scroll-list');
  const gadgetSelect = document.querySelector('#gadget-select');
  const message = document.querySelector('#combat-message');
  const equipment = document.querySelector('#equipment-name');
  const chain = document.querySelector('#combo-name');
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
    document.querySelector('#touch-gadget').textContent = equipped ? 'Put away' : 'Gadget';
    document.querySelector('#touch-gadget').disabled = !selected;
    gadgetSelect.value = selected?.id || '';
    const selectedId = equipped ? progress.selectedPoleCombo : progress.selectedCombo;
    chain.textContent = COMBOS.find(combo => combo.id === selectedId)?.name || (equipped ? 'Pole strike' : 'Basic Punch');
  }

  function refresh() {
    refreshEquipment();
    const ready = COMBOS.filter(combo => {
      const status = getComboStatus(progress, combo.id);
      return !status.learned && status.available;
    }).length;
    openButton.textContent = ready ? `Scrolls · ${ready}` : 'Scrolls';
    document.querySelector('#scroll-progress').textContent = `${progress.hits} landed hits · ${progress.poleHits} with the pole`;
    if (!dialog.open) return;
    cards.replaceChildren();
    for (const combo of COMBOS) {
      const status = getComboStatus(progress, combo.id);
      const selected = (combo.kind === 'pole' ? progress.selectedPoleCombo : progress.selectedCombo) === combo.id;
      const card = document.createElement('article');
      card.className = `scroll-card ${status.learned ? 'learned' : 'locked'}`;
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
      inputs.textContent = `Click × ${combo.steps} · ${combo.kind === 'pole' ? 'gadget equipped' : 'unarmed'}`;
      const description = document.createElement('p');
      description.textContent = combo.description;
      const requirement = document.createElement('p');
      requirement.className = 'scroll-requirement';
      const prerequisite = COMBOS.find(item => item.id === combo.requires);
      requirement.textContent = combo.requiredHits
        ? `${Math.min(combo.requiredHits, combo.kind === 'pole' ? progress.poleHits : progress.hits)} / ${combo.requiredHits} ${combo.kind === 'pole' ? 'pole ' : ''}hits${prerequisite ? ` · learn ${prerequisite.name} first` : ''}`
        : 'Available from the start';
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = status.learned ? (selected ? 'Selected' : 'Use combo') : 'Learn';
      button.disabled = status.learned ? selected : !status.available;
      button.setAttribute('aria-label', `${status.learned ? 'Use' : 'Learn'} ${combo.name}`);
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
        document.querySelector('#attack-chain').textContent = label;
        lastAttackLabel = label;
      }
      if (performance.now() > messageUntil && message.textContent) message.textContent = '';
    },
  };
}
