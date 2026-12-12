// combat.js — the turn-based battle engine: energy, drawing, playing cards,
// status effects (Strength, Weak, Vulnerable, Ember burn, Block), enemy
// intents resolving, and win / lose detection. All state changes are
// synchronous so a whole battle can be driven by the automated tester.

import { cardDef, cardField } from './cards.js';
import { chooseIntent } from './enemies.js';
import { clamp } from './rng.js';

export const RELICS = {
  ashen_heart: { id: 'ashen_heart', name: 'Ashen Heart', text: '+12 Max HP. Heal 12.' },
  ember_lens: { id: 'ember_lens', name: 'Ember Lens', text: 'At the start of combat, apply 2 Ember to ALL enemies.' },
  iron_wick: { id: 'iron_wick', name: 'Iron Wick', text: 'At the start of combat, gain 7 Block.' },
  bright_core: { id: 'bright_core', name: 'Bright Core', text: '+1 Energy each turn. Draw 1 fewer card.' },
  greedy_spark: { id: 'greedy_spark', name: 'Greedy Spark', text: 'Gain 30% more Gold from battles.' },
  phoenix_feather: { id: 'phoenix_feather', name: 'Phoenix Feather', text: 'The first time you would fall, revive at half HP.' },
  warding_charm: { id: 'warding_charm', name: 'Warding Charm', text: 'Weak and Vulnerable on you last 1 fewer turn.' },
};

export function hasRelic(state, id) {
  return state.player.relics.includes(id);
}

export function maxEnergy(state) {
  return 3 + (hasRelic(state, 'bright_core') ? 1 : 0);
}

export function drawCount(state) {
  return 5 - (hasRelic(state, 'bright_core') ? 1 : 0);
}

export function startCombat(state, enemies, nodeType) {
  const rng = state.rng;
  const combat = {
    nodeType,
    turn: 1,
    energy: maxEnergy(state),
    drawPile: rng.shuffle(state.player.deck.map((c) => ({ uid: c.uid, id: c.id, up: c.up }))),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    enemies,
    playerBlock: 6,
    strength: 0,
    weak: 0,
    vuln: 0,
    ember: 0,
    powers: {},
    selectedUid: null,
    over: false,
    won: false,
    fx: [],
    log: [],
  };
  state.combat = combat;
  for (const enemy of enemies) chooseIntent(rng, enemy);
  if (hasRelic(state, 'iron_wick')) combat.playerBlock += 7;
  if (hasRelic(state, 'ember_lens')) for (const e of enemies) e.ember += 2;
  drawCards(state, drawCount(state));
  logLine(state, 'The battle begins. Mind the intents above each foe.');
  for (const enemy of enemies) {
    if (enemy.line) {
      logLine(state, `${enemy.name}: "${enemy.line}"`);
      pushFx(state, { kind: 'banner', text: enemy.line });
    }
  }
  return combat;
}

export function logLine(state, text) {
  if (state.combat) {
    state.combat.log.push(text);
    if (state.combat.log.length > 6) state.combat.log.shift();
  }
}

function pushFx(state, fx) {
  if (state.combat) state.combat.fx.push(Object.assign({ id: Math.random().toString(36).slice(2) }, fx));
}

export function drawCards(state, count) {
  const c = state.combat;
  for (let i = 0; i < count; i++) {
    if (c.drawPile.length === 0) {
      if (c.discardPile.length === 0) break;
      c.drawPile = state.rng.shuffle(c.discardPile);
      c.discardPile = [];
      logLine(state, 'The discard pile is shuffled back into the deck.');
    }
    c.hand.push(c.drawPile.pop());
  }
}

function modifiedDamage(base, attackerStrength, attackerWeak, targetVuln) {
  let dmg = base + attackerStrength;
  if (attackerWeak > 0) dmg = Math.floor(dmg * 0.75);
  if (targetVuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

function dealDamageToEnemy(state, enemy, base) {
  const c = state.combat;
  const dmg = modifiedDamage(base, c.strength, c.weak, enemy.vuln);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  const hpLoss = dmg - blocked;
  enemy.hp -= hpLoss;
  pushFx(state, { kind: 'damage', target: enemy.defId + enemy.hp, enemyRef: enemy, amount: hpLoss, blocked });
  if (hpLoss > 0) logLine(state, `${enemy.name} takes ${hpLoss} damage.`);
  else logLine(state, `${enemy.name} blocks the blow.`);
  if (enemy.hp <= 0) logLine(state, `${enemy.name} crumbles to ash.`);
  return hpLoss;
}

function dealDamageToPlayer(state, base, sourceEnemy) {
  const c = state.combat;
  const dmg = modifiedDamage(base, sourceEnemy ? sourceEnemy.strength : 0, sourceEnemy ? sourceEnemy.weak : 0, c.vuln);
  const blocked = Math.min(c.playerBlock, dmg);
  c.playerBlock -= blocked;
  const hpLoss = dmg - blocked;
  state.player.hp -= hpLoss;
  pushFx(state, { kind: 'playerDamage', amount: hpLoss, blocked });
  if (hpLoss > 0) logLine(state, `You take ${hpLoss} damage.`);
  else logLine(state, 'Your Block absorbs the hit.');
  checkPlayerDeath(state);
  return hpLoss;
}

function checkPlayerDeath(state) {
  if (state.player.hp > 0) return false;
  if (hasRelic(state, 'phoenix_feather') && !state.player.phoenixUsed) {
    state.player.phoenixUsed = true;
    state.player.hp = Math.ceil(state.player.maxHp / 2);
    logLine(state, 'The Phoenix Feather flares — you rise at half health!');
    pushFx(state, { kind: 'revive' });
    return false;
  }
  state.player.hp = 0;
  if (state.combat) {
    state.combat.over = true;
    state.combat.won = false;
  }
  return true;
}

export function livingEnemies(state) {
  return state.combat.enemies.filter((e) => e.hp > 0);
}

export function canPlay(state, card) {
  const c = state.combat;
  if (!c || c.over) return false;
  return cardDef(card).cost <= c.energy;
}

export function needsTarget(card) {
  return cardDef(card).target === 'enemy';
}

export function playCard(state, uid, targetEnemy) {
  const c = state.combat;
  if (!c || c.over) return false;
  const idx = c.hand.findIndex((h) => h.uid === uid);
  if (idx === -1) return false;
  const card = c.hand[idx];
  const def = cardDef(card);
  if (def.cost > c.energy) return false;
  const targets = def.target === 'all' ? livingEnemies(state) : def.target === 'enemy' ? [targetEnemy || livingEnemies(state)[0]] : [];
  if (def.target === 'enemy' && (!targets[0] || targets[0].hp <= 0)) return false;

  c.energy -= def.cost;
  c.hand.splice(idx, 1);
  c.selectedUid = null;
  state.stats.cardsPlayed++;
  pushFx(state, { kind: 'playCard', cardId: def.id });

  const selfDamage = cardField(card, 'selfDamage') || 0;
  if (selfDamage) {
    // Self-damage can never kill: the player always keeps at least 1 HP.
    const loss = Math.min(selfDamage, Math.max(0, state.player.hp - 1));
    state.player.hp -= loss;
    pushFx(state, { kind: 'selfDamage', amount: loss });
    if (loss > 0) logLine(state, `You lose ${loss} HP to stoke the flame.`);
    else logLine(state, 'At 1 HP, the flame takes nothing more from you.');
  }

  const blockGain = cardField(card, 'block') || 0;
  if (blockGain) {
    c.playerBlock += blockGain;
    pushFx(state, { kind: 'block', amount: blockGain });
  }
  const strengthGain = cardField(card, 'strength') || 0;
  if (strengthGain) {
    c.strength += strengthGain;
    logLine(state, `Your Strength rises to ${c.strength}.`);
  }
  if (def.power) {
    c.powers[def.power] = (c.powers[def.power] || 0) + (cardField(card, 'powerValue') || 0);
    logLine(state, `${def.name} kindles within you.`);
  }
  const heal = cardField(card, 'heal') || 0;
  if (heal) {
    state.player.hp = clamp(state.player.hp + heal, 0, state.player.maxHp);
    pushFx(state, { kind: 'heal', amount: heal });
  }

  for (const enemy of targets) {
    if (enemy.hp <= 0) continue;
    const wasAlive = enemy.hp > 0;
    let base = cardField(card, 'dmg') || 0;
    if (def.dmgFromBlock) base += c.playerBlock;
    const bonus = cardField(card, 'emberBonus') || 0;
    if (bonus && enemy.ember > 0) base += bonus;
    const dmgPerEmber = cardField(card, 'dmgPerEmber') || 0;
    if (dmgPerEmber) base += dmgPerEmber * enemy.ember;
    const missingHpStep = cardField(card, 'missingHpStep') || 0;
    if (missingHpStep) base += Math.floor(Math.max(0, state.player.maxHp - state.player.hp) / missingHpStep);
    const hits = def.hits || (base > 0 ? 1 : 0);
    for (let h = 0; h < hits; h++) {
      if (enemy.hp <= 0) break;
      dealDamageToEnemy(state, enemy, base);
    }
    const onKillEmberAll = cardField(card, 'onKillEmberAll') || 0;
    if (onKillEmberAll && wasAlive && enemy.hp <= 0) {
      const others = livingEnemies(state).filter((e) => e !== enemy);
      if (others.length > 0) {
        for (const other of others) other.ember += onKillEmberAll;
        logLine(state, `Wildfire spreads from ${enemy.name} — ${onKillEmberAll} Ember leaps to all other foes.`);
      }
    }
    if (enemy.hp > 0) {
      const ember = cardField(card, 'ember') || 0;
      if (ember) enemy.ember += ember;
      if (def.emberMult) enemy.ember *= def.emberMult;
      const weak = cardField(card, 'weak') || 0;
      if (weak) enemy.weak += weak;
      const vuln = cardField(card, 'vuln') || 0;
      if (vuln) enemy.vuln += vuln;
    }
  }

  const energyGain = cardField(card, 'energy') || 0;
  if (energyGain) c.energy += energyGain;
  const draw = cardField(card, 'draw') || 0;
  if (draw) drawCards(state, draw);

  if (def.type === 'power') {
    // Powers leave the deck for the rest of the battle.
  } else if (def.exhaust) {
    c.exhaustPile.push(card);
  } else {
    c.discardPile.push(card);
  }

  checkCombatEnd(state);
  return true;
}

function tickEmberOnEnemy(state, enemy) {
  if (enemy.ember > 0 && enemy.hp > 0) {
    const burn = enemy.ember;
    enemy.hp -= burn;
    enemy.ember -= 1;
    pushFx(state, { kind: 'emberTick', enemyRef: enemy, amount: burn });
    logLine(state, `Ember burns ${enemy.name} for ${burn}.`);
    if (enemy.hp <= 0) logLine(state, `${enemy.name} burns away.`);
  }
}

function decayStatuses(holder, warded) {
  if (holder.weak > 0) holder.weak -= warded ? 2 : 1;
  if (holder.vuln > 0) holder.vuln -= warded ? 2 : 1;
  if (holder.weak < 0) holder.weak = 0;
  if (holder.vuln < 0) holder.vuln = 0;
}

export function endPlayerTurn(state) {
  const c = state.combat;
  if (!c || c.over) return;
  c.selectedUid = null;
  c.discardPile.push(...c.hand);
  c.hand = [];
  pushFx(state, { kind: 'endTurn' });

  // Enemies act on the intents they telegraphed.
  for (const enemy of livingEnemies(state)) {
    enemy.block = 0;
    tickEmberOnEnemy(state, enemy);
    if (enemy.hp <= 0) continue;
    const it = enemy.intent;
    if (it) {
      if (it.kind === 'attack') {
        const hits = it.hits || 1;
        for (let h = 0; h < hits; h++) {
          dealDamageToPlayer(state, it.dmg, enemy);
          if (state.player.hp <= 0) break;
        }
        if (state.player.hp > 0) {
          if (it.weak) c.weak += it.weak;
          if (it.ember) c.ember += it.ember;
        }
      } else if (it.kind === 'defend') {
        enemy.block += it.block || 0;
        logLine(state, `${enemy.name} braces behind ${enemy.block} Block.`);
      } else if (it.kind === 'buff') {
        if (it.strength) enemy.strength += it.strength;
        if (it.block) enemy.block += it.block;
        logLine(state, `${enemy.name} grows stronger.`);
      } else if (it.kind === 'debuff') {
        if (it.weak) c.weak += it.weak;
        if (it.vuln) c.vuln += it.vuln;
        logLine(state, `${enemy.name} dims your light.`);
      }
    }
    decayStatuses(enemy, false);
    if (state.player.hp <= 0) break;
    if (enemy.boss && !enemy.enraged && enemy.hp <= enemy.maxHp / 2) {
      enemy.enraged = true;
      enemy.strength += 2;
      logLine(state, 'The Warden flares with dying fury: +2 Strength!');
    }
    chooseIntent(state.rng, enemy);
  }

  if (checkCombatEnd(state)) return;
  if (state.player.hp <= 0) return;

  // New player turn: burn, decay, refresh block / energy, powers, draw.
  if (c.ember > 0) {
    const burn = c.ember;
    c.ember -= 1;
    state.player.hp -= burn;
    pushFx(state, { kind: 'playerDamage', amount: burn, blocked: 0 });
    logLine(state, `Ember burns you for ${burn}.`);
    if (checkPlayerDeath(state)) return;
  }
  decayStatuses(c, hasRelic(state, 'warding_charm'));
  c.playerBlock = 0;
  if (c.powers.ashArmor) c.playerBlock += c.powers.ashArmor;
  if (c.powers.everburn) for (const e of livingEnemies(state)) e.ember += c.powers.everburn;
  c.energy = maxEnergy(state);
  c.turn++;
  drawCards(state, drawCount(state));
  pushFx(state, { kind: 'newTurn', turn: c.turn });
}

export function checkCombatEnd(state) {
  const c = state.combat;
  if (!c || c.over) return c ? c.over : false;
  if (state.player.hp <= 0) {
    c.over = true;
    c.won = false;
    return true;
  }
  if (livingEnemies(state).length === 0) {
    c.over = true;
    c.won = true;
    return true;
  }
  return false;
}

export function combatGoldReward(state) {
  const c = state.combat;
  let gold;
  if (c.nodeType === 'boss') gold = 60;
  else if (c.nodeType === 'elite') gold = state.rng.int(26, 38);
  else gold = state.rng.int(14, 24);
  if (hasRelic(state, 'greedy_spark')) gold = Math.round(gold * 1.3);
  return gold;
}

// Automated play used by the built-in tester. It plays like a careful human:
// free cards and draw first, block until the telegraphed damage is covered,
// heal when hurt, then spend the rest on attacks — preferring a kill, then
// the weakest foe, and feeding Ember onto the foe already burning.
export function autoPlayTurn(state) {
  const c = state.combat;
  if (!c || c.over) return;
  const incomingDamage = () => livingEnemies(state).reduce((sum, e) => {
    if (e.intent && e.intent.kind === 'attack') return sum + (e.intent.dmg + e.strength) * (e.intent.hits || 1);
    return sum;
  }, 0);
  const attackValue = (card) => {
    let dmg = cardField(card, 'dmg') || 0;
    if (cardDef(card).dmgFromBlock) dmg += c.playerBlock;
    const dmgPerEmber = cardField(card, 'dmgPerEmber') || 0;
    if (dmgPerEmber) {
      // Approximate with the most-burning foe's Ember (the intended target).
      const maxEmber = livingEnemies(state).reduce((m, e) => Math.max(m, e.ember), 0);
      dmg += dmgPerEmber * maxEmber;
    }
    const missingHpStep = cardField(card, 'missingHpStep') || 0;
    if (missingHpStep) dmg += Math.floor(Math.max(0, state.player.maxHp - state.player.hp) / missingHpStep);
    return dmg * (cardDef(card).hits || 1);
  };
  let guard = 0;
  while (guard++ < 60) {
    const playableAll = c.hand.filter((card) => canPlay(state, card));
    if (playableAll.length === 0) break;
    const foes = livingEnemies(state);
    if (foes.length === 0) break;
    const weakest = foes.slice().sort((a, b) => a.hp - b.hp)[0];
    const burning = foes.slice().sort((a, b) => b.ember - a.ember)[0];
    const attacksAll = playableAll.filter((card) => cardDef(card).type === 'attack')
      .sort((a, b) => attackValue(b) - attackValue(a));
    const lethal = attacksAll.find((card) => foes.some((e) => attackValue(card) >= e.hp + e.block));
    // At low HP, don't voluntarily pay self-damage — unless that card kills.
    const playable = playableAll.filter((card) => {
      const risky = (cardField(card, 'selfDamage') || 0) > 0 && state.player.hp <= 6;
      return !risky || card === lethal;
    });
    if (playable.length === 0) break;
    const attacks = attacksAll.filter((card) => playable.includes(card));
    const blockCards = playable.filter((card) => (cardField(card, 'block') || 0) > 0)
      .sort((a, b) => (cardField(b, 'block') || 0) - (cardField(a, 'block') || 0));
    const uncovered = incomingDamage() - c.playerBlock;
    let choice = null;
    let target = weakest;
    const power = playable.find((card) => cardDef(card).type === 'power');
    const freeCard = playable.find((card) => cardDef(card).cost === 0 && !cardDef(card).emberMult);
    const drawCard = playable.find((card) => (cardField(card, 'draw') || 0) >= 2 || (cardField(card, 'energy') || 0) > 0);
    const healCard = playable.find((card) => (cardField(card, 'heal') || 0) > 0);
    const fanCard = playable.find((card) => cardDef(card).emberMult);
    if (lethal) {
      choice = lethal;
      if ((cardField(lethal, 'dmgPerEmber') || 0) > 0 && burning) target = burning;
      else target = foes.filter((e) => attackValue(lethal) >= e.hp + e.block).sort((a, b) => a.hp - b.hp)[0];
    } else if (power) choice = power;
    else if (freeCard) choice = freeCard;
    else if (drawCard && c.hand.length <= 5) choice = drawCard;
    else if (uncovered >= 5 && blockCards.length > 0) choice = blockCards[0];
    else if (healCard && state.player.hp < state.player.maxHp * 0.6) choice = healCard;
    else if (fanCard && burning && burning.ember >= 2) { choice = fanCard; target = burning; }
    else if (attacks.length > 0) choice = attacks[0];
    else if (blockCards.length > 0) choice = blockCards[0];
    else if (healCard) choice = healCard;
    else choice = playable[0];
    if (!choice) break;
    if (cardDef(choice).target === 'enemy' && !lethal) {
      const appliesEmber = (cardField(choice, 'ember') || 0) > 0;
      const killable = foes.filter((e) => attackValue(choice) >= e.hp + e.block).sort((a, b) => a.hp - b.hp)[0];
      if (killable) target = killable;
      else if ((cardField(choice, 'dmgPerEmber') || 0) > 0 && burning) target = burning;
      else if (appliesEmber && burning && burning.ember > 0 && !cardDef(choice).emberBonus) target = burning;
      else target = weakest;
    }
    if (!playCard(state, choice.uid, target)) break;
    if (c.over) return;
  }
  endPlayerTurn(state);
}
