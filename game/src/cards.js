// cards.js — the Emberdeck card pool: every card definition, the starting deck,
// reward drafting and card upgrading. Cards are plain data; combat.js reads the
// effect fields (dmg, block, draw, ember, ...) and applies them.

let uidCounter = 1;

export const CARD_DEFS = {
  // ---- starting cards ----
  ember_strike: {
    id: 'ember_strike', name: 'Ember Strike', cost: 1, type: 'attack', rarity: 'starter',
    target: 'enemy', dmg: 6, dmgUp: 9, glyph: 'flame',
    text: 'Deal 6 damage.', textUp: 'Deal 9 damage.',
  },
  ash_guard: {
    id: 'ash_guard', name: 'Ash Guard', cost: 1, type: 'skill', rarity: 'starter',
    target: 'none', block: 5, blockUp: 8, glyph: 'shield',
    text: 'Gain 5 Block.', textUp: 'Gain 8 Block.',
  },
  cinder_jab: {
    id: 'cinder_jab', name: 'Cinder Jab', cost: 1, type: 'attack', rarity: 'starter',
    target: 'enemy', dmg: 4, dmgUp: 6, ember: 2, emberUp: 3, glyph: 'spark',
    text: 'Deal 4 damage. Apply 2 Ember.', textUp: 'Deal 6 damage. Apply 3 Ember.',
  },
  kindling: {
    id: 'kindling', name: 'Kindling', cost: 0, type: 'skill', rarity: 'starter',
    target: 'enemy', ember: 3, emberUp: 5, exhaust: true, glyph: 'kindle',
    text: 'Apply 3 Ember. Exhaust.', textUp: 'Apply 5 Ember. Exhaust.',
  },
  // ---- reward pool ----
  heavy_swing: {
    id: 'heavy_swing', name: 'Heavy Swing', cost: 2, type: 'attack', rarity: 'common',
    target: 'enemy', dmg: 14, dmgUp: 19, glyph: 'hammer',
    text: 'Deal 14 damage.', textUp: 'Deal 19 damage.',
  },
  twin_sparks: {
    id: 'twin_sparks', name: 'Twin Sparks', cost: 1, type: 'attack', rarity: 'common',
    target: 'enemy', dmg: 4, dmgUp: 5, hits: 2, glyph: 'twin',
    text: 'Deal 4 damage twice.', textUp: 'Deal 5 damage twice.',
  },
  flare_arc: {
    id: 'flare_arc', name: 'Flare Arc', cost: 1, type: 'attack', rarity: 'common',
    target: 'all', dmg: 5, dmgUp: 8, glyph: 'arc',
    text: 'Deal 5 damage to ALL enemies.', textUp: 'Deal 8 damage to ALL enemies.',
  },
  piercing_glow: {
    id: 'piercing_glow', name: 'Piercing Glow', cost: 1, type: 'attack', rarity: 'common',
    target: 'enemy', dmg: 7, dmgUp: 9, vuln: 1, vulnUp: 2, glyph: 'beam',
    text: 'Deal 7 damage. Apply 1 Vulnerable.', textUp: 'Deal 9 damage. Apply 2 Vulnerable.',
  },
  burning_brand: {
    id: 'burning_brand', name: 'Burning Brand', cost: 1, type: 'attack', rarity: 'common',
    target: 'enemy', dmg: 5, dmgUp: 7, ember: 3, emberUp: 4, glyph: 'brand',
    text: 'Deal 5 damage. Apply 3 Ember.', textUp: 'Deal 7 damage. Apply 4 Ember.',
  },
  quick_ember: {
    id: 'quick_ember', name: 'Quick Ember', cost: 0, type: 'attack', rarity: 'common',
    target: 'enemy', dmg: 3, dmgUp: 5, glyph: 'bolt',
    text: 'Deal 3 damage.', textUp: 'Deal 5 damage.',
  },
  desperate_glow: {
    id: 'desperate_glow', name: 'Desperate Glow', cost: 0, type: 'attack', rarity: 'common',
    target: 'enemy', dmg: 3, dmgUp: 5, emberBonus: 5, emberBonusUp: 7, glyph: 'flare',
    text: 'Deal 3 damage. If the enemy burns, deal 5 more.', textUp: 'Deal 5 damage. If the enemy burns, deal 7 more.',
  },
  iron_veil: {
    id: 'iron_veil', name: 'Iron Veil', cost: 1, type: 'skill', rarity: 'common',
    target: 'none', block: 8, blockUp: 11, glyph: 'veil',
    text: 'Gain 8 Block.', textUp: 'Gain 11 Block.',
  },
  ember_rain: {
    id: 'ember_rain', name: 'Ember Rain', cost: 2, type: 'attack', rarity: 'uncommon',
    target: 'all', dmg: 7, dmgUp: 9, ember: 1, emberUp: 2, glyph: 'rain',
    text: 'Deal 7 damage to ALL enemies. Apply 1 Ember to ALL.', textUp: 'Deal 9 damage to ALL enemies. Apply 2 Ember to ALL.',
  },
  stoke: {
    id: 'stoke', name: 'Stoke', cost: 0, type: 'skill', rarity: 'uncommon',
    target: 'none', energy: 1, draw: 1, drawUp: 2, glyph: 'stoke',
    text: 'Gain 1 Energy. Draw 1 card.', textUp: 'Gain 1 Energy. Draw 2 cards.',
  },
  smoke_screen: {
    id: 'smoke_screen', name: 'Smoke Screen', cost: 1, type: 'skill', rarity: 'uncommon',
    target: 'all', block: 5, blockUp: 7, weak: 1, weakUp: 2, glyph: 'smoke',
    text: 'Gain 5 Block. Apply 1 Weak to ALL enemies.', textUp: 'Gain 7 Block. Apply 2 Weak to ALL enemies.',
  },
  second_wind: {
    id: 'second_wind', name: 'Second Wind', cost: 1, type: 'skill', rarity: 'uncommon',
    target: 'none', draw: 3, drawUp: 4, glyph: 'wind',
    text: 'Draw 3 cards.', textUp: 'Draw 4 cards.',
  },
  cinder_wall: {
    id: 'cinder_wall', name: 'Cinder Wall', cost: 2, type: 'skill', rarity: 'uncommon',
    target: 'all', block: 12, blockUp: 15, ember: 2, emberUp: 3, glyph: 'wall',
    text: 'Gain 12 Block. Apply 2 Ember to ALL enemies.', textUp: 'Gain 15 Block. Apply 3 Ember to ALL enemies.',
  },
  fan_the_flames: {
    id: 'fan_the_flames', name: 'Fan the Flames', cost: 1, type: 'skill', rarity: 'uncommon',
    target: 'enemy', emberMult: 2, drawUp: 1, glyph: 'fan',
    text: 'Double the Ember on an enemy.', textUp: 'Double the Ember on an enemy. Draw 1 card.',
  },
  lantern_slam: {
    id: 'lantern_slam', name: 'Lantern Slam', cost: 1, type: 'attack', rarity: 'uncommon',
    target: 'enemy', dmgFromBlock: true, dmg: 0, dmgUp: 4, glyph: 'lantern',
    text: 'Deal damage equal to your Block.', textUp: 'Deal damage equal to your Block + 4.',
  },
  life_spark: {
    id: 'life_spark', name: 'Life Spark', cost: 1, type: 'skill', rarity: 'uncommon',
    target: 'none', heal: 4, healUp: 7, draw: 1, glyph: 'heart',
    text: 'Heal 4 HP. Draw 1 card.', textUp: 'Heal 7 HP. Draw 1 card.',
  },
  ash_armor: {
    id: 'ash_armor', name: 'Ash Armor', cost: 1, type: 'power', rarity: 'uncommon',
    target: 'none', power: 'ashArmor', powerValue: 3, powerValueUp: 4, glyph: 'armor',
    text: 'Power: at the start of your turn, gain 3 Block.', textUp: 'Power: at the start of your turn, gain 4 Block.',
  },
  inner_furnace: {
    id: 'inner_furnace', name: 'Inner Furnace', cost: 2, type: 'power', rarity: 'rare',
    target: 'none', strength: 2, strengthUp: 3, glyph: 'furnace',
    text: 'Power: gain 2 Strength.', textUp: 'Power: gain 3 Strength.',
  },
  everburn: {
    id: 'everburn', name: 'Everburn', cost: 1, type: 'power', rarity: 'rare',
    target: 'none', power: 'everburn', powerValue: 1, powerValueUp: 2, glyph: 'ever',
    text: 'Power: at the start of your turn, apply 1 Ember to ALL enemies.', textUp: 'Power: at the start of your turn, apply 2 Ember to ALL enemies.',
  },
  overload: {
    id: 'overload', name: 'Overload', cost: 2, type: 'attack', rarity: 'rare',
    target: 'enemy', dmg: 12, dmgUp: 16, draw: 1, glyph: 'over',
    text: 'Deal 12 damage. Draw 1 card.', textUp: 'Deal 16 damage. Draw 1 card.',
  },
  molten_guard: {
    id: 'molten_guard', name: 'Molten Guard', cost: 2, type: 'skill', rarity: 'rare',
    target: 'none', block: 10, blockUp: 13, strength: 1, glyph: 'molten',
    text: 'Gain 10 Block and 1 Strength.', textUp: 'Gain 13 Block and 1 Strength.',
  },
  final_flare: {
    id: 'final_flare', name: 'Final Flare', cost: 3, type: 'attack', rarity: 'rare',
    target: 'enemy', dmg: 24, dmgUp: 31, exhaust: true, glyph: 'final',
    text: 'Deal 24 damage. Exhaust.', textUp: 'Deal 31 damage. Exhaust.',
  },
  backdraft: {
    id: 'backdraft', name: 'Backdraft', cost: 1, type: 'attack', rarity: 'uncommon',
    target: 'enemy', dmg: 13, dmgUp: 16, selfDamage: 3, selfDamageUp: 2, glyph: 'backdraft',
    text: 'Lose 3 HP (cannot kill you). Deal 13 damage.', textUp: 'Lose 2 HP (cannot kill you). Deal 16 damage.',
  },
  ember_cascade: {
    id: 'ember_cascade', name: 'Ember Cascade', cost: 2, type: 'attack', rarity: 'rare',
    target: 'enemy', dmg: 4, dmgUp: 6, dmgPerEmber: 2, dmgPerEmberUp: 3, glyph: 'cascade',
    text: 'Deal 4 damage, +2 per Ember on the enemy.', textUp: 'Deal 6 damage, +3 per Ember on the enemy.',
  },
  wildfire_spread: {
    id: 'wildfire_spread', name: 'Wildfire Spread', cost: 1, type: 'attack', rarity: 'uncommon',
    target: 'enemy', dmg: 5, dmgUp: 7, onKillEmberAll: 3, onKillEmberAllUp: 4, glyph: 'spread',
    text: 'Deal 5 damage. If this kills, apply 3 Ember to ALL other enemies.', textUp: 'Deal 7 damage. If this kills, apply 4 Ember to ALL other enemies.',
  },
  kindled_fury: {
    id: 'kindled_fury', name: 'Kindled Fury', cost: 1, type: 'skill', rarity: 'rare',
    target: 'none', selfDamage: 4, selfDamageUp: 3, energy: 2, draw: 2, drawUp: 3, glyph: 'fury',
    text: 'Lose 4 HP (cannot kill you). Gain 2 Energy. Draw 2 cards.', textUp: 'Lose 3 HP (cannot kill you). Gain 2 Energy. Draw 3 cards.',
  },
  last_light: {
    id: 'last_light', name: 'Last Light', cost: 2, type: 'attack', rarity: 'rare',
    target: 'enemy', dmg: 8, dmgUp: 11, missingHpStep: 5, glyph: 'lastlight',
    text: 'Deal 8 damage, +1 for each 5 HP you are missing.', textUp: 'Deal 11 damage, +1 for each 5 HP you are missing.',
  },
  ember_echo: {
    id: 'ember_echo', name: 'Ember Echo', cost: 0, type: 'skill', rarity: 'common',
    target: 'all', ember: 1, emberUp: 2, draw: 1, exhaust: true, glyph: 'echo',
    text: 'Apply 1 Ember to ALL enemies. Draw 1 card. Exhaust.', textUp: 'Apply 2 Ember to ALL enemies. Draw 1 card. Exhaust.',
  },
};

export const REWARD_POOL = Object.values(CARD_DEFS).filter((c) => c.rarity !== 'starter');

export function makeCard(id, upgraded) {
  return { uid: uidCounter++, id, up: !!upgraded };
}

export function cardDef(card) {
  return CARD_DEFS[card.id];
}

export function cardField(card, field) {
  const def = CARD_DEFS[card.id];
  if (card.up && def[field + 'Up'] !== undefined) return def[field + 'Up'];
  return def[field];
}

export function cardName(card) {
  return CARD_DEFS[card.id].name + (card.up ? '+' : '');
}

export function cardText(card) {
  const def = CARD_DEFS[card.id];
  return card.up && def.textUp ? def.textUp : def.text;
}

export function startingDeck() {
  const deck = [];
  for (let i = 0; i < 4; i++) deck.push(makeCard('ember_strike'));
  for (let i = 0; i < 4; i++) deck.push(makeCard('ash_guard'));
  deck.push(makeCard('cinder_jab'));
  deck.push(makeCard('kindling'));
  return deck;
}

export function draftRewardCards(rng, count, floor) {
  const rareChance = 0.08 + floor * 0.008;
  const picked = [];
  const used = new Set();
  let guard = 0;
  while (picked.length < count && guard++ < 200) {
    const rarity = rng.weighted([
      { value: 'common', weight: 62 },
      { value: 'uncommon', weight: 30 },
      { value: 'rare', weight: Math.max(1, Math.round(rareChance * 100)) },
    ]);
    const pool = REWARD_POOL.filter((c) => c.rarity === rarity && !used.has(c.id));
    if (pool.length === 0) continue;
    const def = rng.pick(pool);
    used.add(def.id);
    picked.push(makeCard(def.id));
  }
  return picked;
}

export function cardPrice(card) {
  const def = CARD_DEFS[card.id];
  if (def.rarity === 'rare') return 80;
  if (def.rarity === 'uncommon') return 60;
  return 45;
}
