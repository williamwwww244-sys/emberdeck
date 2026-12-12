// enemies.js — enemy definitions for the Ashen Spire: hit points, intent
// patterns and encounter building. Intents are telegraphed one turn ahead so
// the player can plan around them (attack / defend / buff / debuff).

export const ENEMY_DEFS = {
  ash_wraith: {
    id: 'ash_wraith', name: 'Ash Wraith', hp: [24, 30], shape: 'wraith', hue: '#9db4c8',
    intents: [
      { kind: 'attack', dmg: 6, weight: 4 },
      { kind: 'attack', dmg: 7, weight: 3 },
      { kind: 'debuff', weak: 1, weight: 2 },
    ],
  },
  cinder_hound: {
    id: 'cinder_hound', name: 'Cinder Hound', hp: [20, 26], shape: 'hound', hue: '#e08a4c',
    intents: [
      { kind: 'attack', dmg: 4, hits: 2, weight: 4 },
      { kind: 'attack', dmg: 7, weight: 3 },
    ],
  },
  soot_golem: {
    id: 'soot_golem', name: 'Soot Golem', hp: [38, 46], shape: 'golem', hue: '#8a8f98',
    intents: [
      { kind: 'attack', dmg: 9, weight: 4 },
      { kind: 'defend', block: 8, weight: 2 },
      { kind: 'buff', strength: 2, weight: 2 },
    ],
  },
  ember_moth: {
    id: 'ember_moth', name: 'Ember Moth', hp: [18, 24], shape: 'moth', hue: '#e5c15c',
    intents: [
      { kind: 'attack', dmg: 5, weight: 3 },
      { kind: 'debuff', vuln: 1, weight: 2 },
      { kind: 'attack', dmg: 3, ember: 2, weight: 3 },
    ],
  },
  lantern_thief: {
    id: 'lantern_thief', name: 'Lantern Thief', hp: [28, 34], shape: 'thief', hue: '#7fc8a9',
    intents: [
      { kind: 'attack', dmg: 8, weight: 3 },
      { kind: 'buff', strength: 1, block: 5, weight: 2 },
      { kind: 'attack', dmg: 6, weak: 1, weight: 3 },
    ],
  },
  kiln_brute: {
    id: 'kiln_brute', name: 'Kiln Brute', hp: [60, 68], shape: 'brute', hue: '#d96b4f', elite: true,
    line: 'I stoke this kiln with the bones of brighter fools.',
    intents: [
      { kind: 'attack', dmg: 14, weight: 4 },
      { kind: 'attack', dmg: 8, hits: 2, weight: 3 },
      { kind: 'buff', strength: 2, weight: 2 },
    ],
  },
  hollow_bell: {
    id: 'hollow_bell', name: 'Hollow Bell', hp: [60, 68], shape: 'bell', hue: '#b8a6d9', elite: true,
    line: 'Ring soft, little candle — the dark is listening.',
    intents: [
      { kind: 'attack', dmg: 11, weak: 1, weight: 3 },
      { kind: 'defend', block: 12, weight: 2 },
      { kind: 'attack', dmg: 16, weight: 3 },
    ],
  },
  dimming_warden: {
    id: 'dimming_warden', name: 'The Dimming Warden', hp: [98, 106], shape: 'warden', hue: '#e5e0d8', boss: true,
    line: 'Every light you kindle, I have already buried.',
    intents: [
      { kind: 'attack', dmg: 11, weight: 3 },
      { kind: 'attack', dmg: 7, hits: 2, weight: 3 },
      { kind: 'buff', strength: 2, block: 10, weight: 2 },
      { kind: 'attack', dmg: 18, weight: 2 },
      { kind: 'debuff', vuln: 1, weak: 1, weight: 2 },
    ],
  },
};

const NORMAL_IDS = ['ash_wraith', 'cinder_hound', 'soot_golem', 'ember_moth', 'lantern_thief'];
const ELITE_IDS = ['kiln_brute', 'hollow_bell'];

export function makeEnemy(rng, defId, floor) {
  const def = ENEMY_DEFS[defId];
  const hpScale = def.boss ? 1 : 1 + floor * (def.elite ? 0.02 : 0.04);
  const hp = Math.round(rng.int(def.hp[0], def.hp[1]) * hpScale);
  return {
    defId,
    name: def.name,
    shape: def.shape,
    hue: def.hue,
    elite: !!def.elite,
    boss: !!def.boss,
    line: def.line || null,
    hp,
    maxHp: hp,
    block: 0,
    strength: 0,
    weak: 0,
    vuln: 0,
    ember: 0,
    intent: null,
    intentTurns: 0,
    enraged: false,
    dmgBonus: Math.floor(floor / 5),
  };
}

export function chooseIntent(rng, enemy) {
  const def = ENEMY_DEFS[enemy.defId];
  const intent = rng.weighted(def.intents.map((i) => ({ value: i, weight: i.weight })));
  enemy.intent = Object.assign({}, intent);
  if (enemy.intent.dmg) enemy.intent.dmg += enemy.dmgBonus;
  return enemy.intent;
}

export function intentLabel(enemy) {
  const it = enemy.intent;
  if (!it) return '';
  const parts = [];
  if (it.kind === 'attack') {
    const total = (it.dmg + enemy.strength) * (it.hits || 1);
    parts.push(it.hits ? `${it.dmg + enemy.strength}x${it.hits}` : `${total}`);
    if (it.weak) parts.push(`Weak ${it.weak}`);
    if (it.ember) parts.push(`Ember ${it.ember}`);
  } else if (it.kind === 'defend') {
    parts.push(`Block ${it.block}`);
  } else if (it.kind === 'buff') {
    if (it.strength) parts.push(`+${it.strength} Str`);
    if (it.block) parts.push(`Block ${it.block}`);
  } else if (it.kind === 'debuff') {
    if (it.weak) parts.push(`Weak ${it.weak}`);
    if (it.vuln) parts.push(`Vuln ${it.vuln}`);
  }
  return parts.join(' · ');
}

export function intentIconKind(enemy) {
  if (!enemy.intent) return 'idle';
  return enemy.intent.kind;
}

export function buildEncounter(rng, nodeType, floor) {
  if (nodeType === 'boss') return [makeEnemy(rng, 'dimming_warden', floor)];
  if (nodeType === 'elite') {
    const foes = [makeEnemy(rng, rng.pick(ELITE_IDS), floor)];
    if (floor >= 8 && rng.chance(0.5)) foes.push(makeEnemy(rng, rng.pick(['ember_moth', 'cinder_hound']), floor));
    return foes;
  }
  if (floor <= 1) return [makeEnemy(rng, rng.pick(['ash_wraith', 'cinder_hound', 'ember_moth']), floor)];
  const count = rng.weighted([
    { value: 1, weight: 45 },
    { value: 2, weight: 40 },
    { value: 3, weight: 10 },
  ]);
  const foes = [];
  for (let i = 0; i < count; i++) {
    foes.push(makeEnemy(rng, rng.pick(count === 3 ? ['ember_moth', 'cinder_hound', 'ash_wraith'] : NORMAL_IDS), floor));
  }
  return foes;
}
