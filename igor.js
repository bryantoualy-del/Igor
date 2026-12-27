const MAXHP = 76;
const KEY = COMPANION_V3.combatKey;
const ATTACKS = 2;
const SPEED = 9;
const MAX_DICE = 8;
const SUP_MAX = 5;
const SUP_DIE = 8;
const ATTACK_BONUS = 8;
const STRENGTH = 5;
const IGOR_POOL_DEFAULTS = Object.freeze({sup:SUP_MAX,surge:1,second:1,hitDice:MAX_DICE,javelins:4,courage:1,ward:1});
function igorPoolMax(key) {
  const max=state.mrcMax?.[key];
  return Number.isSafeInteger(max)&&max>=0&&max<=9999?max:IGOR_POOL_DEFAULTS[key];
}

let state = {
  hp: MAXHP, maxHp: MAXHP, tempHp: 0, tempSource: '',
  sup: SUP_MAX, surge: 1, second: 1, hitDice: MAX_DICE, javelins: 4,
  weapon: 'lame', twoHands: false, thrown: false, shield: true,
  bladeCarried: true, turn: 1, round: 1, turnDamage: 0,
  used: { action: false, bonus: false, reaction: false },
  actionUsed: '', bonusUsed: '', reactionUsed: '', extraAction: false,
  attacksLeft: ATTACKS, attacksMax: ATTACKS, rollMode: 'normal',
  rpgMovementRemaining: SPEED, rpgMovementAvailable: true,
  bannerOpen: false, courage: 1, ward: 1, courageUntil: null, wardUntil: null,
  protectUntil: null, protectBonus: 0, dodging: false, speechUsed: false,
  mrcMax: {...IGOR_POOL_DEFAULTS}, mrcCustom: [], mrcConditionUntil: {}, mrcVersion: 1,
  log: [],
};

try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) {
    if (!saved.used || !Number.isFinite(saved.hp) || !Array.isArray(saved.log)) throw Error('Sauvegarde incompatible');
    state = { ...state, ...saved, used: { ...state.used, ...saved.used }, mrcMax: {...IGOR_POOL_DEFAULTS,...(saved.mrcMax||{})}, mrcCustom: Array.isArray(saved.mrcCustom)?saved.mrcCustom:[] };
  }
} catch {
  CompanionStorage.block(KEY);
}

function weaponProfile(key = state.weapon, reaction = false) {
  const weapon = { ...WEAPONS[key], key };
  if (weapon.versatile && key === state.weapon && state.twoHands) weapon.die = 10;
  weapon.thrown = !reaction && key === state.weapon && state.thrown && !!weapon.thrownRange;
  if (weapon.thrown) weapon.range = weapon.thrownRange;
  return weapon;
}

function attackBlocked(weapon) {
  if (state.shield && (weapon.twoHands || (weapon.versatile && weapon.die === 10))) return 'Retire d’abord l’écu (1 action).';
  if (weapon.thrown && !state.javelins) return 'Plus aucune javeline à lancer.';
  if (weapon.key === 'javeline' && !state.javelins) return 'Aucune javeline en dotation.';
  return '';
}

function cannotAct() {
  const conditions = (state.rpgTableConditions || []).map(name =>
    name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  );
  return state.hp <= 0 || !!window.RPGCombatEffectsClient?.context()?.actionsBlocked ||
    conditions.some(name => /^(inconscient|incapacite|incapable d.agir|neutralise|paralyse|petrifie|etourdi|mort)$/.test(name));
}

function canUseAction() {
  if (cannotAct()) return false;
  return !state.used.action && !(state.actionUsed.includes('Attaquer') && state.attacksLeft > 0) || state.extraAction;
}

function consumeAction(label) {
  if (!canUseAction() || pendingHit) {
    ribbon(label, 'Aucune action disponible.');
    return false;
  }
  if (!state.used.action && !(state.actionUsed.includes('Attaquer') && state.attacksLeft > 0)) {
    state.used.action = true;
    state.attacksLeft = 0;
  } else {
    state.extraAction = false;
    label += ' (Fougue)';
  }
  markAction(label);
  return true;
}

function markAction(label) {
  state.actionUsed = [state.actionUsed, label].filter(Boolean).join(' · ');
}

function spendAttack() {
  if (cannotAct()) return false;
  if (state.attacksLeft <= 0) {
    if (!state.extraAction) return false;
    state.extraAction = false;
    state.attacksLeft = ATTACKS;
    state.attacksMax += ATTACKS;
    markAction('Attaquer (Fougue)');
  } else if (!state.actionUsed.includes('Attaquer')) {
    markAction('Attaquer');
  }
  state.attacksLeft--;
  state.used.action = !state.attacksLeft;
  return true;
}

function renderSignature() {
  const weapon = weaponProfile();
  const remaining = state.attacksLeft + (state.extraAction ? ATTACKS : 0);
  $('weaponTitle').textContent = weapon.name;
  $('weaponDetail').textContent = attackBlocked(weapon) || weapon.description;
  $('weaponType').textContent = weapon.type.toUpperCase();
  $('weaponDice').textContent = '1d' + weapon.die + ' + 5';
  $('weaponRange').textContent = weapon.range;
  $('weaponSelect').value = state.weapon;
  $('gripControl').hidden = !weapon.versatile;
  $('throwControl').hidden = !weapon.thrownRange;
  $('weaponTwoHands').checked = state.twoHands;
  $('weaponThrown').checked = state.thrown;
  $('bladeCarried').checked = state.bladeCarried;
  $('initiativeValue').textContent = state.bladeCarried ? '+0 · Av.' : '+0';
  const acDisplay = $('acValue');
  const ac = window.__CompanionBridge?.ac(state) ?? (state.shield ? 22 : 19) + state.protectBonus;
  const baseAc = window.__CompanionBridge?.baseAc(state) ?? (state.shield ? 22 : 19);
  const input = acDisplay.querySelector('input');
  if (input) {
    if (document.activeElement !== input) input.value = baseAc;
    const effective = acDisplay.parentElement.querySelector('[data-effective-ac]');
    if (effective) {
      effective.hidden = ac === baseAc;
      effective.textContent = 'CA effective ' + ac;
    }
  } else acDisplay.textContent = ac;
  $('speedValue').textContent = (window.RPGCombatEffectsClient?.context()?.actionsBlocked ? 0 : SPEED * (window.RPGCombatEffectsClient?.context()?.speedMultiplier || 1)) + ' m';
  $('signatureStrikePips').innerHTML = Array.from({ length: Math.min(20,Math.max(remaining, state.attacksMax)) }, (_, i) => '<i' + (i < remaining ? '' : ' class="spent"') + '></i>').join('');
  $('signatureSupCount').textContent = state.sup;
  $('attacksLeft').textContent = state.attacksLeft;
  $('attacksText').textContent = remaining + (remaining === 1 ? ' frappe disponible' : ' frappes disponibles');
  $('attackButton').firstChild.textContent = 'Attaquer · ' + weapon.name + ' ';
  $('attackButton').disabled = !!(pendingHit || cannotAct() || !remaining || attackBlocked(weapon));
  $('opportunityButton').disabled = !!(state.used.reaction || pendingHit || cannotAct() || attackBlocked(weaponProfile(state.weapon, true)));
}

function render() {
  $('hp').max = state.maxHp;
  $('hp').value = state.hp;
  $('healthMaxHp').textContent = '/ ' + state.maxHp;
  if (document.activeElement !== $('tempHpInput')) $('tempHpInput').value = state.tempHp;
  $('tempHpSource').textContent = state.tempHp ? state.tempSource || 'source inconnue' : 'aucun';
  $('turnNo').textContent = state.turn;
  $('roundNo').textContent = state.round;
  $('turnDmg').textContent = state.turnDamage + ' dégâts';
  $('log').textContent = state.log.join('\n');
  document.querySelectorAll('[data-rollmode]').forEach(button => button.classList.toggle('on', button.dataset.rollmode === state.rollMode));
  const blocked = cannotAct();
  for (const [kind, id] of [['action', 'ecoAction'], ['bonus', 'ecoBonus'], ['reaction', 'ecoReaction']]) {
    const cell = $(id);
    const available = !state.used[kind] || (kind === 'action' && state.extraAction);
    const surge = kind === 'action' && state.extraAction;
    cell.classList.toggle('used', blocked || !available);
    const label = available ? (surge ? '+1 action · Fougue' : 'Disponible') : state[kind + 'Used'] || 'Utilisée';
    cell.querySelector('span').textContent = blocked ? 'Bloquée' : label;
  }
  $('shieldButton').textContent = (state.shield ? 'Retirer' : 'Équiper') + ' l’écu · action';
  $('shieldButton').disabled = !canUseAction() || !!pendingHit;
  const banner = state.bannerOpen ? 'Déployé · vigilance à 6 m' : 'Replié';
  const effects = Object.entries(BANNER_POWERS)
    .filter(([key]) => state[key + 'Until'] > state.turn)
    .map(([key, power]) => power.name + ' · 6 m · ' + (state[key + 'Until'] - state.turn) + ' tours restants');
  $('bannerState').textContent = [banner, ...effects].join('\n');
  $('bannerToggle').textContent = (state.bannerOpen ? 'Replier' : 'Déployer') + ' · action';
  $('bannerToggle').disabled = !canUseAction() || !!pendingHit;
  for (const [key, id] of [['courage', 'courageButton'], ['ward', 'wardButton']]) {
    $(id).disabled = !state.bannerOpen || !state[key] || state.used.bonus || !!pendingHit || cannotAct();
  }
  const attacks = state.attacksLeft || state.extraAction;
  const buttons = {
    surge: [!!state.surge && !state.extraAction && !pendingHit, state.surge + ' / ' + igorPoolMax('surge')],
    second: [!!state.second && !state.used.bonus && !pendingHit, state.second + ' / ' + igorPoolMax('second')],
    command: [!!state.sup && !state.used.bonus && !!attacks && !pendingHit, state.sup + ' d8'],
    shove: [!!attacks && !pendingHit, ''],
    exchange: [!!state.sup && state.rpgMovementRemaining >= 1.5 && state.rpgMovementAvailable && !pendingHit, state.sup + ' d8'],
    presence: [!!state.sup && !pendingHit, state.sup + ' d8'],
  };
  for (const [key, [available, charge]] of Object.entries(buttons)) {
    $('quick-' + key).disabled = !available || (key !== 'presence' && cannotAct());
    const node = $('quick-' + key + '-charge');
    if (node.textContent !== charge) node.textContent = charge;
  }
  $('surgeValue').textContent = state.surge + ' / ' + igorPoolMax('surge');
  $('secondValue').textContent = state.second + ' / ' + igorPoolMax('second');
  $('surgeTop').disabled = !buttons.surge[0] || cannotAct();
  $('second').disabled = !buttons.second[0] || cannotAct();
  $('hdValue').textContent = state.hitDice + ' / ' + igorPoolMax('hitDice') + ' d10';
  $('javelinValue').textContent = state.javelins + ' / ' + igorPoolMax('javelins');
  $('supPips').replaceChildren(...Array.from({ length: Math.min(20,igorPoolMax('sup')) }, (_, i) => {
    const button = document.createElement('button');
    button.className = 'pip' + (i < state.sup ? '' : ' off');
    button.setAttribute('aria-label', 'Dé de supériorité ' + (i + 1));
    button.onclick = () => { const n=i<state.sup?i:i+1; if(window.IgorMRC)window.IgorMRC.set('sup',n);else setResource('sup',n); };
    return button;
  }));
  document.body.classList.toggle('surge-active', state.extraAction);
  renderSignature();
  updateDamagePreview();
  const saved=saveState();
  window.CompanionV3?.syncEconomy();
  window.IgorMRC?.refresh();
  return saved;
}

function setRollMode(mode) {
  state.rollMode = ['normal', 'adv', 'dis'].includes(mode) ? mode : 'normal';
  render();
}

function rollD20(weapon = false) {
  const mode = weapon ? window.RPGHealth?.weaponRollMode(state.rollMode) || state.rollMode : state.rollMode;
  const input = $('manualRoll');
  if (input.value) {
    const natural = Math.max(1, Math.min(20, Math.trunc(Number(input.value)) || 1));
    input.value = '';
    return { natural, dice: [natural], mode: 'manual' };
  }
  const rolls = mode === 'normal' ? [rnd(20)] : [rnd(20), rnd(20)];
  return { natural: mode === 'adv' ? Math.max(...rolls) : Math.min(...rolls), dice: rolls, mode };
}

function attackRoll(weapon, { reaction = '', haste = false, targetChosen = false } = {}) {
  if (pendingHit || cannotAct()) return false;
  if (reaction ? state.used.reaction : !haste && !state.attacksLeft && !state.extraAction) return false;
  const status = window.RPGConnect?.getStatus?.();
  const controlled = !!status?.controlled;
  const target = status?.connected ? status.target : null;

  const reason = attackBlocked(weapon);
  if (reason) { ribbon(weapon.name, reason); return false; }
  const maneuver = $('manSelect').value;
  if (maneuver && !state.sup) { ribbon('Manœuvre', 'Aucun dé de supériorité disponible.'); return false; }

  const manual = $('manualRoll').value;
  if (manual !== '' && (!Number.isInteger(Number(manual)) || Number(manual) < 1 || Number(manual) > 20)) {
    ribbon(weapon.name, 'Le d20 doit être un entier de 1 à 20.');
    return false;
  }
  if (!target && !targetChosen && status?.connected && (controlled || window.RPGConnect.getTargets().length)) {
    chooseAttackTarget(() => attackRoll(weaponProfile(weapon.key, !!reaction), { reaction, haste, targetChosen: true }), !controlled);
    return false;
  }
  if (controlled && !target) return false;

  if (reaction) {
    state.used.reaction = true;
    state.reactionUsed = reaction === 'instruction' ? 'Frappe du commandant' : 'Attaque d’opportunité';
  } else if (!haste && !spendAttack()) return false;
  if (weapon.thrown) state.javelins--;

  const eventId = crypto.randomUUID();
  const { natural, dice: rolls, mode } = rollD20(true);
  const bless = window.RPGPlayerSaves?.takeAttackBless?.() || 0;
  const attack = { dice: rolls, mode, bonus: ATTACK_BONUS, extra: bless, total: natural + ATTACK_BONUS + bless, critical: natural === 20 };
  const attackDetail = 'd20 ' + rolls.join(' / ') + ' + 8' + (bless ? ' + ' + bless + ' (Bénédiction)' : '');
  const title = weapon.name + (target ? ' → ' + target.name : '');
  const onMiss = () => showAttack({ eventId, title: title + ' · RATÉ', attack }, attackDetail + ' = ' + attack.total);
  const onHit = () => resolveWeaponHit({ weapon, maneuver, attack, eventId, controlled, target });
  if (natural === 1 || (natural === 20 && !controlled)) {
    window.CompanionAPI?.emitLocal('attack:rolled', {
      attackKind: 'weapon', attackId: eventId, name: title, total: attack.total, nat: natural,
      dice: rolls, mode, detail: attackDetail, crit: attack.critical, targetId: target?.id,
    }, eventId + ':rolled');
    if (natural === 1) {
      window.CompanionAPI?.emitLocal('attack:miss', { attackId: eventId, automatic: true }, eventId + ':miss');
      onMiss();
    } else onHit();
  } else {
    askHit(title, attack.total, attackDetail, onHit, onMiss, natural, eventId);
    Object.assign(pendingHit, { dice: rolls, modeOfRoll: mode, blessRoll: bless, target });
  }
  render();
  return true;
}

function showAttack(result, text) {
  if (!window.CompanionResultFocus?.showStructured?.(result)) ribbon(result.title, text);
  addLog(result.title + ' · ' + text.replaceAll('\n', ' · '));
  render();
}

function resolveWeaponHit({ weapon, maneuver, attack, eventId, controlled, target }) {
  // Lock the attack and its dice before sending its hit and typed damage events.
  const count = attack.critical ? 2 : 1;
  const roll = dice(count, weapon.die);
  const baseDamage = roll.total + STRENGTH;
  const damages = [{ amount: baseDamage, type: weapon.type, formula: count + 'd' + weapon.die, bonus: STRENGTH, dice: roll.rolls }];
  let total = baseDamage;
  let note = '';
  if (maneuver && state.sup > 0) {
    state.sup--;
    const superiority = dice(count, SUP_DIE);
    damages.push({ amount: superiority.total, type: weapon.type, formula: count + 'd8', dice: superiority.rolls });
    total += superiority.total;
    note = maneuver === 'trip'
      ? 'Renversement · Force DD 16 si la cible est de taille Grande ou inférieure.'
      : 'Attaque de manœuvre · un allié peut se déplacer de la moitié de sa vitesse avec sa réaction, sans opportunité de la cible.';
  }
  state.turnDamage += total;
  window.CompanionAPI?.sync();
  queueMicrotask(() => {
    window.CompanionAPI?.emitLocal('attack:damage', {
      attackId: eventId, amount: total, targetId: target?.id,
      components: damages.map(({ amount, type }) => ({ amount, type })),
    }, eventId + ':damage');
    if (controlled && maneuver === 'trip' && note) {
      window.RPGConnect?.requestSave?.({
        ability: 'FOR', dc: 16, source: 'Renversement', attackId: eventId, targetId: target?.id,
        condition: { name: 'À terre', durationType: 'indefinite', source: 'Renversement' },
      });
    }
  });
  const title = weapon.name + (target ? ' → ' + target.name : '') + (attack.critical ? ' · CRITIQUE' : ' · TOUCHÉ');
  const text = total + ' dégâts ' + weapon.type + (note ? '\n' + note : '');
  triggerFX(attack.critical ? 'crit' : maneuver === 'trip' && note ? 'trip' : 'strike');
  showAttack({ eventId, title, attack, damages, potential: true, note }, text);
}

function startAttack() { return attackRoll(weaponProfile()); }
function reactionAttack(type) { return attackRoll(weaponProfile(state.weapon, true), { reaction: type }); }

function changeWeapon() {
  state.weapon = $('weaponSelect').value;
  state.twoHands = false;
  state.thrown = false;
  render();
}

function toggleShield() {
  if (!consumeAction(state.shield ? 'Retirer l’écu' : 'Équiper l’écu')) return;
  const oldBase=state.shield?22:19;
  state.shield = !state.shield;
  if(Number.isFinite(state.rpgBaseAc))state.rpgBaseAc+=(state.shield?22:19)-oldBase;
  render();
  addLog('Écu de Faucongris ' + (state.shield ? 'équipé' : 'retiré') + ' · CA ' + (state.shield ? '22' : '19'));
}

function recoverJavelin() {
  if(window.IgorMRC)return window.IgorMRC.delta('javelins',1);
  setResource('javelins',Math.min(igorPoolMax('javelins'), state.javelins + 1));
}

function actionSurge() {
  if (!state.surge || state.extraAction || pendingHit || cannotAct()) return;
  state.surge--;
  state.extraAction = true;
  triggerFX('surge');
  report('Fougue', 'Une action supplémentaire disponible ce tour.');
}

function spendSup() {
  if (!state.sup) return null;
  state.sup--;
  return rnd(SUP_DIE);
}

function report(title, text) {
  ribbon(title, text);
  addLog(title + ' · ' + text);
  render();
}

async function secondWind() {
  if (!state.second || state.used.bonus || pendingHit || cannotAct()) return;
  const spend = () => {
    state.second--;
    state.used.bonus = true;
    state.bonusUsed = 'Second souffle';
  };
  if (window.RPGHealth?.authoritative()) {
    if (!RPGHealth.online() || RPGHealth.busy()) return ribbon('Second souffle', 'Encounter indisponible.');
    const targets = await RPGHealth.choose({ self: true });
    if (targets.length && state.second && !state.used.bonus && !pendingHit && !cannotAct()) {
      const amount = rnd(10) + 8;
      if (RPGHealth.perform({ source: 'Second souffle', amount, targetIds: targets }, spend)) render();
    }
    return;
  }
  spend();
  const amount = rnd(10) + 8;
  const healed = Math.min(amount, state.maxHp - state.hp);
  state.hp += healed;
  triggerFX('secondwind');
  report('Second souffle', '1d10 + 8 = ' + amount + ' · ' + healed + ' PV récupérés.');
}

let issuingOrder = false;
async function commandersStrike() {
  if (cannotAct() || !state.sup || state.used.bonus || pendingHit || (!state.attacksLeft && !state.extraAction) || issuingOrder) return;
  const controlled = !!window.RPGConnect?.getStatus()?.controlled;
  issuingOrder = true;
  try {
    let ids = [];
    if (controlled) {
      ids = await window.RPGGroup.choose({
        title: 'Frappe du commandant · choisir un allié', excludeSelf: true, companionsOnly: true,
        allowSummons: false, consciousOnly: true, reactionRequired: true, min: 1, max: 1,
      });
      if (!ids.length) return;
    }
    if (cannotAct() || !state.sup || state.used.bonus || pendingHit) return;
    const before = structuredClone(state);
    if (!spendAttack()) return;
    const die = spendSup();
    state.used.bonus = true;
    state.bonusUsed = 'Frappe du commandant';
    if (controlled) {
      const actionId = crypto.randomUUID();
      window.RPGResources?.begin(actionId, before);
      window.RPGUndo?.reserve(actionId, before);
      window.CompanionAPI.emitLocal('instruction:intent', {
        actionId, parentActionId: actionId, reactionId: actionId,
        combatId: RPGHealth.getContext().combatId, allyId: ids[0],
        source: 'Frappe du commandant · Igor Dragan', superiorityDice: [die, rnd(SUP_DIE)],
      });
    }
    report('Frappe du commandant', 'L’allié peut attaquer avec sa réaction. Sur touche, +' + die + ' aux dégâts.');
  } finally { issuingOrder = false; }
}

function shove() {
  if (pendingHit || !spendAttack()) return;
  const roll = rollD20();
  const total = roll.natural + 8;
  const text = 'Athlétisme · ' + roll.natural + ' + 8 = ' + total + '. Opposer Athlétisme ou Acrobaties.';
  render();
  ribbon('Bousculade', text, [
    { label: 'À terre', cls: 'yes', fn: () => report('Bousculade', total + ' · La cible tombe à terre.') },
    { label: 'Repoussé 1,50 m', cls: 'yes', fn: () => report('Bousculade', total + ' · La cible recule de 1,50 m.') },
    { label: 'Échec', cls: 'no', fn: () => report('Bousculade', total + ' · Opposition perdue ou à égalité.') },
  ]);
}

function protectiveExchange() {
  if (cannotAct() || !state.sup || !state.rpgMovementAvailable || state.rpgMovementRemaining < 1.5 || pendingHit) return;
  const apply = self => {
    if (cannotAct() || !state.sup || !state.rpgMovementAvailable || state.rpgMovementRemaining < 1.5 || pendingHit) return;
    const die = spendSup();
    state.rpgMovementRemaining -= 1.5;
    state.rpgMovementAvailable = state.rpgMovementRemaining > 0;
    if (self) {
      state.protectBonus = die;
      state.protectUntil = state.turn + 1;
    }
    report('Échange protecteur', (self ? 'Igor' : 'L’allié') + ' gagne +' + die + ' CA jusqu’au début du prochain tour d’Igor. Échange sans opportunité.');
  };
  ribbon('Échange protecteur', 'Choisis qui reçoit le bonus de CA après l’échange.', [
    { label: 'Igor', cls: 'yes', fn: () => apply(true) },
    { label: 'L’allié', cls: 'neutral', fn: () => apply(false) },
  ]);
}

function commandingPresence() {
  if (!state.sup || pendingHit) return;
  const skills = COMPANION_V3.social.skills;
  ribbon('Présence imposante', 'Choisis le test de Charisme.', ['Intimidation', 'Persuasion', 'Représentation'].map(label => ({
    label, cls: 'neutral',
    fn: () => {
      if (!state.sup || pendingHit) return;
      const die = spendSup();
      const roll = rollD20();
      report(label, roll.natural + ' (d20) + ' + skills[label] + ' + ' + die + ' (d8) = ' + (roll.natural + skills[label] + die));
    },
  })));
}

function toggleBanner() {
  if (!consumeAction(state.bannerOpen ? 'Replier l’étendard' : 'Déployer l’étendard')) return;
  state.bannerOpen = !state.bannerOpen;
  if (!state.bannerOpen) state.courageUntil = state.wardUntil = null;
  report('Étendard de la rune de guerre', state.bannerOpen ? 'Déployé · révèle les créatures invisibles en vue dans un rayon de 6 m · les effets prennent fin au repli.' : 'Replié · les effets en cours prennent fin.');
}

function invokeBanner(key) {
  if (cannotAct() || !state.bannerOpen || !state[key] || state.used.bonus || pendingHit) return;
  const power = BANNER_POWERS[key];
  state[key]--;
  state[key + 'Until'] = state.turn + power.duration;
  state.used.bonus = true;
  state.bonusUsed = power.name;
  report(power.name, power.text);
}

async function inspiringLeader() {
  if (state.speechUsed) return ribbon('Chef inspirant', 'Igor doit terminer un repos avant d’en bénéficier à nouveau.');
  if (window.RPGHealth?.authoritative()) {
    if (!RPGHealth.online() || RPGHealth.busy()) return ribbon('Chef inspirant', 'Encounter indisponible.');
    const ids = await RPGHealth.choose({ self: true });
    if (!ids.length || state.speechUsed) return;
    if (state.tempHp && !await RPGDialogs.confirm('Remplacer les PV temporaires actuels d’Igor par 10 PV temporaires ?')) return;
    if (RPGHealth.perform({ family: 'tempHp:request', source: 'Chef inspirant', amount: 10, targetIds: ids, replace: true }, () => { state.speechUsed = true; })) render();
    return;
  }
  if (await setTempHp(10, 'Chef inspirant')) {
    state.speechUsed = true;
    report('Chef inspirant', '10 PV temporaires par bénéficiaire · Jusqu’à six créatures éligibles, Igor compris · Les PV temporaires ne se cumulent pas.');
  }
}

function dodgeOnly() {
  if (!consumeAction('Esquiver')) return;
  state.dodging = true;
  report('Esquiver', 'Effet jusqu’au début de ton prochain tour.');
}

function resetEconomy() {
  Object.assign(state, {
    used: { action: false, bonus: false, reaction: false }, actionUsed: '', bonusUsed: '', reactionUsed: '',
    extraAction: false, attacksLeft: ATTACKS, attacksMax: ATTACKS,
    rpgMovementAvailable: true, rpgMovementRemaining: SPEED, protectBonus: 0, protectUntil: null, dodging: false,
  });
}

function cancelPending() {
  pendingHit = null;
  $('hitModal').hidden = true;
  window.__lastAttackHit = null;
  closeRibbon();
}

function nextTurn() {
  if (pendingHit && !window.RPGTable?.starting()) return ribbon('Fin du tour', 'Résous d’abord l’attaque en cours.');
  if (pendingHit) cancelPending();
  closeRibbon();
  window.CompanionResultFocus?.hide();
  state.turn++;
  state.round++;
  state.turnDamage = 0;
  const protection=state.protectUntil>state.turn?{protectUntil:state.protectUntil,protectBonus:state.protectBonus}:null;
  resetEconomy();
  if(protection)Object.assign(state,protection);
  for(const [name,until] of Object.entries(state.mrcConditionUntil||{}))if(until<=state.turn){state.rpgTableConditions=(state.rpgTableConditions||[]).filter(n=>n!==name);delete state.mrcConditionUntil[name];}
  render();
}

function resetCombatState() {
  cancelPending();
  for (const key of ['courageUntil', 'wardUntil']) {
    if (state[key] !== null) state[key] = Math.max(0, state[key] - state.turn) + 1;
  }
  for(const name of Object.keys(state.mrcConditionUntil||{})){const left=state.mrcConditionUntil[name]-state.turn;if(left>0)state.mrcConditionUntil[name]=left+1;else{delete state.mrcConditionUntil[name];state.rpgTableConditions=(state.rpgTableConditions||[]).filter(n=>n!==name);}}
  state.turn = state.round = 1;
  state.rpgLocalTurnEnded = false;
  state.turnDamage = 0;
  resetEconomy();
  render();
}

async function newCombat() {
  if (!await RPGDialogs.confirm('Commencer un nouveau combat ? Les PV et ressources sont conservés.')) return;
  resetCombatState();
  report('Nouveau combat', 'Tour 1 · économie de tour réinitialisée.');
}

async function finishRest(long) {
  let recovery = '';
  if (!long && state.hitDice > 0 && state.hp < state.maxHp) {
    const limit = state.hitDice;
    const input = await RPGDialogs.prompt('Combien de dés de vie dépenser ? (0–' + limit + ')', '0');
    if (input === null) return;
    const count = Math.min(limit, Math.max(0, Math.trunc(Number(input)) || 0));
    if (count) {
      const rolls = dice(count, 10);
      const healing = Math.min(state.maxHp - state.hp, rolls.total + count * 3);
      if (window.RPGHealth?.authoritative()) {
        if (!RPGHealth.online() || RPGHealth.busy()) return ribbon('Repos court', 'Encounter indisponible.');
        const ids = await RPGHealth.choose({ self: true });
        if (!ids.length || !RPGHealth.perform({ source: 'Repos court', amount: healing, targetIds: ids }, () => { state.hitDice -= count; })) return;
      } else {
        state.hitDice -= count;
        state.hp += healing;
      }
      recovery = ' · ' + count + ' d10 dépensés · ' + healing + ' PV';
    }
  }
  Object.assign(state, { sup: igorPoolMax('sup'), surge: igorPoolMax('surge'), second: igorPoolMax('second'), courage: igorPoolMax('courage'), ward: igorPoolMax('ward'), courageUntil: null, wardUntil: null, speechUsed: false });
  if (long) {
    state.hp = state.maxHp;
    state.tempHp = 0;
    state.tempSource = '';
    state.hitDice = Math.min(igorPoolMax('hitDice'), state.hitDice + 4);
  }
  resetCombatState();
  report(long ? 'Repos long' : 'Repos court', 'Ressources récupérées' + recovery + '.');
}

function requestRest(kind) {
  const long = kind === 'long';
  companionRestConfirm(kind, long
    ? 'PV, ressources et jusqu’à 4 dés de vie sont récupérés. Les PV temporaires prennent fin.'
    : 'Fougue, Second souffle, dés de supériorité et utilisations de l’étendard sont récupérés. Tu peux dépenser des dés de vie.',
  () => finishRest(long));
}

const resourceLimits = IGOR_POOL_DEFAULTS;
function setResource(key, value) {
  if (!Object.hasOwn(resourceLimits, key) || !Number.isFinite(value)) throw Error('Ressource invalide');
  state[key] = RPGMRC.bounded(value,0,igorPoolMax(key),key);
  render();
}

$('bladeCarried').onchange = e => { state.bladeCarried = e.target.checked; render(); };
$('weaponSelect').onchange = changeWeapon;
$('weaponTwoHands').onchange = e => { state.twoHands = e.target.checked; render(); };
$('weaponThrown').onchange = e => { state.thrown = e.target.checked; render(); };
$('incomingDamage').oninput = updateDamagePreview;
document.querySelectorAll('[data-combat-save]').forEach(button => button.onclick = () => {
  const key = button.dataset.combatSave;
  const roll = rollD20();
  const modifier = COMPANION_V3.social.saves[key];
  report('JdS ' + key, roll.natural + ' (d20) · ' + (roll.natural + modifier) + ' au total.');
});

window.CompanionV3State = () => state;
window.CompanionV3Log = message => addLog('Jet social · ' + message);
window.CompanionV3UndoAdapter = {
  snapshot: () => JSON.stringify(state),
  restore: raw => { state = JSON.parse(raw);state.mrcMax={...IGOR_POOL_DEFAULTS,...state.mrcMax};state.mrcCustom=Array.isArray(state.mrcCustom)?state.mrcCustom:[]; cancelPending(); render(); },
  pending: () => !!pendingHit || !!document.querySelector('#rActions.show'),
};

window.__CompanionBridge = {
  id: 'igor', name: 'Igor Dragan', maxHp: MAXHP,
  read: () => state, healthRefresh: render,
  initiative: s => ({ bonus: 0, mode: s.bladeCarried ? 'adv' : 'normal' }),
  economy: s => ({...s.used,
    action: cannotAct() || (s.used.action && !s.extraAction),
    bonus: cannotAct() || s.used.bonus,
    reaction: cannotAct() || s.used.reaction,
    move: cannotAct() || !s.rpgMovementAvailable,
  }),
  ac: s => (s.shield ? 22 : 19) + s.protectBonus, baseAc: s => s.shield ? 22 : 19,
  localAcBonus: s => s.protectBonus,
  inventory: () => window.CompanionV3?.getItems?.() || [],
  snapshot: () => window.CompanionV3.snapshot(),
  restore: raw => window.CompanionV3.restore(raw),
  resources: s => ({ superiorityDice: s.sup, fougue: s.surge, secondWind: s.second, hitDice: s.hitDice, javelins: s.javelins, bannerCourage: s.courage, bannerWard: s.ward }),
  statuses: s => [s.dodging && 'Esquive', s.wardUntil > s.turn && 'Bouclier de l’étendard', s.courageUntil > s.turn && 'Marque de courage'].filter(Boolean),
  defenses: () => ({ resistances: ['froid'], sources: [{ kind: 'resistance', type: 'froid', source: 'Bottes des terres hivernales' }] }),
  custom: s => ({ shield: s.shield, weapon: WEAPONS[s.weapon]?.name, damageDie: weaponProfile().die, bannerOpen: s.bannerOpen, protectiveExchangeAc: s.protectBonus }),
  saveProfile: (ability, request) => ({ modifier: COMPANION_V3.social.saves[ability], advantage: ability === 'DEX' && (state.dodging || request?.conditions?.some(c => c.effectKind === 'dodge')) }),
  pending: () => pendingHit && (({ onHit, onMiss, ...attack }) => attack)(pendingHit),
  cancelPending, resetLocalEconomy: resetEconomy, lastHit: () => window.__lastAttackHit ?? null, emitsAttackDamage: true,
  hasteWeapons: () => Object.entries(WEAPONS).filter(([id]) => !attackBlocked(weaponProfile(id))).map(([id, weapon]) => ({ id, label: weapon.name })),
  hasteAttack: id => attackRoll(weaponProfile(id), { haste: true }),
  nativeReactionAttack: () => reactionAttack('instruction'),
  adjustTurnDamage: delta => { state.turnDamage = Math.max(0, state.turnDamage + delta); render(); },
  correctionLog: addLog,
  healthFeedback: result => report(result.source || 'Soins', result.ok ? result.results.map(RPGHealth.formatResult).join(' · ') : result.error),
  commands: {
    damage: applyDamage, heal: applyHealing, setTemporaryHP: n => setTempHp(n, 'Manuel'),
    setHP: n => { state.hp = Math.max(0, Math.min(state.maxHp, n)); render(); },
    setResource, changeResource: (key, delta) => setResource(key, state[key] + delta), setRollMode,
    resetCombat: resetCombatState, nextTurn, applyHitDecision: resolveHitChoice,
    addInventoryItem: item => window.CompanionV3.addItem(item),
    updateInventory: item => window.CompanionV3.updateItem(item),
    removeInventoryItem: id => window.CompanionV3.removeItem(id),
    undo: () => window.CompanionV3.undo(),
  },
};

render();

function updateManeuverTheme() {
  const selector = $('manSelect');
  selector.dataset.maneuver = selector.value;
}
