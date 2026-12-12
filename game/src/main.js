// main.js — Emberdeck's run state machine: starting a climb, travelling the
// Spire map, resolving rooms (battle, campfire, shop, event, the Warden),
// scoring, keyboard and mouse input, screenshot staging (?shot=) and the
// window.__emberdeck handle the automated tester drives.

import { makeRng, seedFromUrl, shotFromUrl, clamp } from './rng.js';
import { startingDeck, draftRewardCards, makeCard, cardPrice, cardName, cardDef as cardDefOf } from './cards.js';
import { buildEncounter } from './enemies.js';
import { generateMap, reachableNodes, BOSS_FLOOR } from './map.js';
import { startCombat, playCard, endPlayerTurn, canPlay, needsTarget, combatGoldReward, autoPlayTurn, RELICS, hasRelic, livingEnemies } from './combat.js';
import { render } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const app = document.getElementById('app');
let state = null;
let fxTimer = null;

function newRunState(seed) {
  const rng = makeRng(seed);
  return {
    seed,
    rng,
    screen: 'title',
    muted: isMuted(),
    showMapOverlay: false,
    showDeck: false,
    campfireMode: null,
    shopMode: null,
    score: 0,
    floorsClimbed: 0,
    tutorialStep: 0,
    tutorialDone: false,
    shotMode: false,
    startedAt: Date.now(),
    elapsedMs: 0,
    runResult: null,
    stats: { cardsPlayed: 0, kills: 0 },
    player: {
      hp: 80,
      maxHp: 80,
      gold: 50,
      deck: startingDeck(),
      relics: [],
      phoenixUsed: false,
    },
    map: { floors: generateMap(rng), current: null },
    combat: null,
    reward: null,
    shop: null,
    event: null,
    pendingNodeType: null,
  };
}

function refreshScore() {
  state.score =
    state.floorsClimbed * 100 +
    state.stats.kills * 25 +
    state.player.gold +
    (state.runResult === 'won' ? 1000 + state.player.hp * 5 : 0);
}

function draw() {
  refreshScore();
  state.elapsedMs = Date.now() - state.startedAt;
  app.innerHTML = render(state);
  if (state.combat && state.combat.fx.length > 0) {
    clearTimeout(fxTimer);
    fxTimer = setTimeout(() => {
      if (state.combat) {
        // Screenshot staging keeps the boss banner on camera; live play clears all fx.
        state.combat.fx = state.shotMode ? state.combat.fx.filter((f) => f.kind === 'banner') : [];
      }
      draw();
    }, 1100);
  }
}

function startRun() {
  state.screen = 'map';
  state.startedAt = Date.now();
  sfx.click();
  draw();
}

// ---- first-battle tutorial: step 1 pick a card, step 2 pick a foe,
// step 3 end the turn. Runs once, in the first battle of the run. ----
function tutorialOnSelect() {
  if (state.tutorialStep === 1) state.tutorialStep = 2;
}

function tutorialOnPlay() {
  if (state.tutorialStep === 1) state.tutorialStep = 2;
  else if (state.tutorialStep === 2) state.tutorialStep = 3;
}

function tutorialOnEndTurn() {
  if (state.tutorialStep > 0) {
    state.tutorialStep = 0;
    state.tutorialDone = true;
  }
}

function travelTo(floor, idx) {
  const node = state.map.floors[floor][idx];
  const ok = reachableNodes(state.map).some((n) => n.floor === floor && n.idx === idx);
  if (!ok) return;
  node.visited = true;
  state.map.current = { floor, idx };
  state.floorsClimbed = Math.max(state.floorsClimbed, floor + 1);
  state.pendingNodeType = node.type;
  sfx.click();
  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    const enemies = buildEncounter(state.rng, node.type, floor);
    startCombat(state, enemies, node.type);
    if (!state.tutorialDone && state.tutorialStep === 0 && state.floorsClimbed <= 1 && state.combat.turn === 1) {
      state.tutorialStep = 1;
    }
    state.screen = 'combat';
  } else if (node.type === 'campfire') {
    state.campfireMode = null;
    state.screen = 'campfire';
  } else if (node.type === 'shop') {
    openShop();
    state.screen = 'shop';
  } else if (node.type === 'event') {
    openEvent();
    state.screen = 'event';
  }
  draw();
}

function finishCombatIfOver() {
  const c = state.combat;
  if (!c || !c.over) return false;
  tutorialOnEndTurn();
  if (!c.won) {
    state.runResult = 'lost';
    state.screen = 'end';
    sfx.defeat();
    draw();
    return true;
  }
  state.stats.kills += c.enemies.length;
  const gold = combatGoldReward(state);
  state.player.gold += gold;
  let relic = null;
  if (c.nodeType === 'elite') {
    const missing = Object.keys(RELICS).filter((id) => !hasRelic(state, id));
    if (missing.length > 0) {
      relic = state.rng.pick(missing);
      gainRelic(relic);
    }
  }
  sfx.victory();
  sfx.coin();
  if (c.nodeType === 'boss') {
    state.runResult = 'won';
    state.screen = 'end';
    draw();
    return true;
  }
  const floor = state.map.current.floor;
  state.reward = { gold, relic, cards: draftRewardCards(state.rng, 3, floor) };
  state.screen = 'reward';
  draw();
  return true;
}

function gainRelic(id) {
  if (hasRelic(state, id)) return;
  state.player.relics.push(id);
  if (id === 'ashen_heart') {
    state.player.maxHp += 12;
    state.player.hp = clamp(state.player.hp + 12, 0, state.player.maxHp);
  }
}

function afterRoom() {
  state.combat = null;
  state.reward = null;
  state.shop = null;
  state.event = null;
  state.campfireMode = null;
  state.shopMode = null;
  state.screen = 'map';
  draw();
}

function openShop() {
  const floor = state.map.current.floor;
  const cards = draftRewardCards(state.rng, 3, floor).map((card) => ({ card, price: cardPrice(card), sold: false }));
  state.shop = { cards };
  state.shopMode = null;
}

const EVENTS = [
  {
    title: 'The Fallen Keeper',
    text: 'A previous Keeper rests against the wall, lantern cold, pack still buckled. The ash here is undisturbed.',
    choices: [
      { title: 'Take the pack', text: 'Gain 45 Gold. The dead do not climb.', apply(s) { s.player.gold += 45; return 'The pack holds 45 Gold and a stub of candle. You climb on.'; } },
      { title: 'Share your flame', text: 'Heal 12 HP by the shared light.', apply(s) { s.player.hp = clamp(s.player.hp + 12, 0, s.player.maxHp); return 'For a moment two lanterns burn. You feel stronger: +12 HP.'; } },
    ],
  },
  {
    title: 'The Smoldering Shrine',
    text: 'A shrine of fused coins still radiates heat. An inscription reads: "What burns, returns."',
    choices: [
      { title: 'Offer a card to the flame', text: 'Upgrade a random card in your deck.', apply(s) { const up = s.player.deck.filter((c) => !c.up); if (up.length) { const c = s.rng.pick(up); c.up = true; return `The shrine reforges your ${cardName(c)}.`; } s.player.gold += 20; return 'Every card already shines; the shrine returns 20 Gold instead.'; } },
      { title: 'Pry a coin loose', text: 'Gain 30 Gold.', apply(s) { s.player.gold += 30; return 'The coin comes away warm. +30 Gold.'; } },
    ],
  },
  {
    title: 'A Cold Draft',
    text: 'Wind sighs through a crack in the tower. Your flame gutters — but something glints in the dark beyond.',
    choices: [
      { title: 'Reach into the dark', text: 'Lose 6 HP. Gain a random uncommon or rare card.', apply(s) { s.player.hp -= 6; const cards = draftRewardCards(s.rng, 3, 6); const good = cards.find((c) => c.id) || cards[0]; s.player.deck.push(makeCard(good.id)); return `Thorns of cold bite your arm (-6 HP), but you pull out a ${cardName(good)}.`; } },
      { title: 'Shield the flame', text: 'Nothing happens. Keep climbing.', apply() { return 'You cup the lantern and climb on, unharmed.'; } },
    ],
  },
];

function openEvent() {
  const ev = state.rng.pick(EVENTS);
  state.event = { title: ev.title, text: ev.text, choices: ev.choices, resolved: null };
}

function handleAction(action, el) {
  if (!state) return;
  const c = state.combat;
  switch (action) {
    case 'start-run':
      startRun();
      break;
    case 'restart':
      state = newRunState(state.seed + 1);
      startRun();
      break;
    case 'toggle-mute':
      setMuted(!isMuted());
      state.muted = isMuted();
      draw();
      break;
    case 'toggle-map':
      state.showMapOverlay = !state.showMapOverlay;
      sfx.click();
      draw();
      break;
    case 'view-deck':
      state.showDeck = !state.showDeck;
      sfx.click();
      draw();
      break;
    case 'travel':
      travelTo(Number(el.dataset.floor), Number(el.dataset.idx));
      break;
    case 'play-card': {
      const uid = Number(el.dataset.uid);
      const card = c && c.hand.find((h) => h.uid === uid);
      if (!card || !canPlay(state, card)) { sfx.click(); break; }
      if (needsTarget(card)) {
        c.selectedUid = c.selectedUid === uid ? null : uid;
        if (c.selectedUid !== null) tutorialOnSelect();
        sfx.click();
        draw();
      } else {
        if (playCard(state, uid, null)) tutorialOnPlay();
        sfx.playCard();
        if (!finishCombatIfOver()) draw();
      }
      break;
    }
    case 'target-enemy': {
      if (!c || c.selectedUid === null) break;
      const enemy = c.enemies[Number(el.dataset.enemy)];
      if (!enemy || enemy.hp <= 0) break;
      const uid = c.selectedUid;
      if (playCard(state, uid, enemy)) tutorialOnPlay();
      sfx.hit();
      if (!finishCombatIfOver()) draw();
      break;
    }
    case 'end-turn':
      if (c && !c.over) {
        const hpBefore = state.player.hp;
        endPlayerTurn(state);
        tutorialOnEndTurn();
        sfx.turn();
        if (state.player.hp < hpBefore) sfx.hurt();
        if (!finishCombatIfOver()) draw();
      }
      break;
    case 'pick-reward': {
      const uid = Number(el.dataset.uid);
      const card = state.reward.cards.find((r) => r.uid === uid);
      if (card) state.player.deck.push(makeCard(card.id, card.up));
      sfx.coin();
      afterRoom();
      break;
    }
    case 'skip-reward':
      afterRoom();
      break;
    case 'campfire-heal': {
      const amount = Math.round(state.player.maxHp * 0.35);
      state.player.hp = clamp(state.player.hp + amount, 0, state.player.maxHp);
      sfx.heal();
      afterRoom();
      break;
    }
    case 'campfire-upgrade-mode':
      state.campfireMode = 'upgrade';
      draw();
      break;
    case 'campfire-back':
      state.campfireMode = null;
      draw();
      break;
    case 'campfire-upgrade': {
      const uid = Number(el.dataset.uid);
      const card = state.player.deck.find((d) => d.uid === uid);
      if (card) card.up = true;
      sfx.coin();
      afterRoom();
      break;
    }
    case 'buy-card': {
      const uid = Number(el.dataset.uid);
      const entry = state.shop.cards.find((s) => s.card.uid === uid);
      if (entry && !entry.sold && state.player.gold >= entry.price) {
        state.player.gold -= entry.price;
        entry.sold = true;
        state.player.deck.push(makeCard(entry.card.id, entry.card.up));
        sfx.coin();
        draw();
      }
      break;
    }
    case 'shop-heal':
      if (state.player.gold >= 30) {
        state.player.gold -= 30;
        state.player.hp = clamp(state.player.hp + 12, 0, state.player.maxHp);
        sfx.heal();
        draw();
      }
      break;
    case 'shop-remove-mode':
      state.shopMode = 'remove';
      draw();
      break;
    case 'shop-back':
      state.shopMode = null;
      draw();
      break;
    case 'shop-remove-card': {
      const uid = Number(el.dataset.uid);
      if (state.player.gold >= 75 && state.player.deck.length > 5) {
        state.player.gold -= 75;
        state.player.deck = state.player.deck.filter((d) => d.uid !== uid);
        state.shopMode = null;
        sfx.click();
        draw();
      }
      break;
    }
    case 'event-choice': {
      const choice = state.event.choices[Number(el.dataset.choice)];
      state.event.resolved = choice.apply(state);
      if (state.player.hp <= 0) {
        state.player.hp = 0;
        state.runResult = 'lost';
        state.screen = 'end';
        sfx.defeat();
      } else {
        sfx.coin();
      }
      draw();
      break;
    }
    case 'leave-room':
      afterRoom();
      break;
    default:
      break;
  }
}

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el || el.disabled) return;
  handleAction(el.dataset.action, el);
});

document.addEventListener('keydown', (event) => {
  if (!state) return;
  const key = event.key;
  if (key === 'm' || key === 'M') {
    state.showMapOverlay = !state.showMapOverlay;
    draw();
    return;
  }
  if (key === 'Escape') {
    if (state.showDeck) state.showDeck = false;
    else if (state.showMapOverlay) state.showMapOverlay = false;
    else if (state.combat) state.combat.selectedUid = null;
    draw();
    return;
  }
  if (state.screen === 'title' && (key === 'Enter' || key === ' ')) {
    startRun();
    return;
  }
  if (state.screen !== 'combat' || !state.combat || state.combat.over) return;
  const c = state.combat;
  if (/^[1-9]$/.test(key)) {
    const card = c.hand[Number(key) - 1];
    if (card && canPlay(state, card)) {
      if (needsTarget(card)) {
        c.selectedUid = c.selectedUid === card.uid ? null : card.uid;
        if (c.selectedUid !== null) tutorialOnSelect();
        draw();
      } else {
        if (playCard(state, card.uid, null)) tutorialOnPlay();
        sfx.playCard();
        if (!finishCombatIfOver()) draw();
      }
    }
  } else if (key === 'Enter') {
    if (c.selectedUid !== null) {
      const weakest = livingEnemies(state).sort((a, b) => a.hp - b.hp)[0];
      if (weakest) {
        if (playCard(state, c.selectedUid, weakest)) tutorialOnPlay();
        sfx.hit();
        if (!finishCombatIfOver()) draw();
      }
    }
  } else if (key === 'e' || key === 'E' || key === ' ') {
    event.preventDefault();
    endPlayerTurn(state);
    tutorialOnEndTurn();
    sfx.turn();
    if (!finishCombatIfOver()) draw();
  }
});

// ---- automated play (also the built-in tester) ----

function autoStep() {
  if (!state) return 'no-state';
  if (state.screen === 'title') { startRun(); return 'started'; }
  if (state.screen === 'map') {
    const options = reachableNodes(state.map);
    if (options.length === 0) return 'stuck';
    const hpFrac = state.player.hp / state.player.maxHp;
    let pref;
    if (hpFrac < 0.5) pref = ['campfire', 'shop', 'event', 'combat', 'boss', 'elite'];
    else if (hpFrac < 0.75) pref = ['combat', 'campfire', 'event', 'shop', 'elite', 'boss'];
    else pref = ['elite', 'combat', 'event', 'campfire', 'shop', 'boss'];
    const node = pref.map((t) => options.find((o) => o.type === t)).find(Boolean) || options[0];
    travelTo(node.floor, node.idx);
    return `travel:${node.type}`;
  }
  if (state.screen === 'combat') {
    autoPlayTurn(state);
    finishCombatIfOver();
    draw();
    return 'combat-turn';
  }
  if (state.screen === 'reward') {
    const rarityRank = { rare: 3, uncommon: 2, common: 1, starter: 0 };
    const scored = state.reward.cards.slice().sort((a, b) => {
      const da = rarityRank[cardDefOf(a).rarity] * 10 + (cardDefOf(a).dmg || 0) + (cardDefOf(a).block || 0);
      const db = rarityRank[cardDefOf(b).rarity] * 10 + (cardDefOf(b).dmg || 0) + (cardDefOf(b).block || 0);
      return db - da;
    });
    const card = scored[0];
    if (card) state.player.deck.push(makeCard(card.id, card.up));
    afterRoom();
    return 'reward';
  }
  if (state.screen === 'campfire') {
    if (state.player.hp < state.player.maxHp * 0.75) {
      state.player.hp = clamp(state.player.hp + Math.round(state.player.maxHp * 0.35), 0, state.player.maxHp);
    } else {
      const up = state.player.deck.find((d) => !d.up && cardDefOf(d).rarity !== 'starter') || state.player.deck.find((d) => !d.up);
      if (up) up.up = true;
      else state.player.hp = clamp(state.player.hp + Math.round(state.player.maxHp * 0.35), 0, state.player.maxHp);
    }
    afterRoom();
    return 'campfire';
  }
  if (state.screen === 'shop') {
    const affordable = state.shop.cards.filter((s) => !s.sold && state.player.gold >= s.price)
      .sort((a, b) => b.price - a.price);
    if (affordable.length > 0) {
      const entry = affordable[0];
      state.player.gold -= entry.price;
      entry.sold = true;
      state.player.deck.push(makeCard(entry.card.id, entry.card.up));
    }
    if (state.player.gold >= 75 && state.player.deck.length > 12) {
      const starter = state.player.deck.find((d) => d.id === 'ember_strike' && !d.up) || state.player.deck.find((d) => d.id === 'ash_guard' && !d.up);
      if (starter) {
        state.player.gold -= 75;
        state.player.deck = state.player.deck.filter((d) => d.uid !== starter.uid);
      }
    }
    if (state.player.hp < state.player.maxHp * 0.55 && state.player.gold >= 30) {
      state.player.gold -= 30;
      state.player.hp = clamp(state.player.hp + 12, 0, state.player.maxHp);
    }
    afterRoom();
    return 'shop';
  }
  if (state.screen === 'event') {
    if (!state.event.resolved) {
      state.event.resolved = state.event.choices[1].apply(state);
      if (state.player.hp <= 0) {
        state.player.hp = 0;
        state.runResult = 'lost';
        state.screen = 'end';
      }
      draw();
      return 'event';
    }
    afterRoom();
    return 'event-leave';
  }
  return state.screen;
}

function autoRun(maxSteps) {
  const limit = maxSteps || 600;
  let steps = 0;
  while (steps++ < limit) {
    if (state.screen === 'end') break;
    autoStep();
  }
  return {
    screen: state.screen,
    result: state.runResult,
    floorsClimbed: state.floorsClimbed,
    hp: state.player.hp,
    deckSize: state.player.deck.length,
    gold: state.player.gold,
    score: state.score,
    steps,
    relics: state.player.relics.slice(),
  };
}

function stateSummary() {
  const c = state.combat;
  return {
    screen: state.screen,
    result: state.runResult,
    hp: state.player.hp,
    maxHp: state.player.maxHp,
    gold: state.player.gold,
    deckSize: state.player.deck.length,
    floorsClimbed: state.floorsClimbed,
    floor: state.map.current ? state.map.current.floor : -1,
    score: state.score,
    combat: c ? {
      turn: c.turn,
      energy: c.energy,
      hand: c.hand.map((h) => h.id),
      drawPile: c.drawPile.length,
      discardPile: c.discardPile.length,
      playerBlock: c.playerBlock,
      enemies: c.enemies.map((e) => ({ name: e.name, hp: e.hp, maxHp: e.maxHp, ember: e.ember, intent: e.intent })),
      over: c.over,
      won: c.won,
    } : null,
  };
}

// ---- screenshot staging: real game states, arranged for the camera ----

function stageShot(kind) {
  state.shotMode = true;
  state.tutorialDone = true;
  state.tutorialStep = 0;
  state.screen = 'map';
  if (kind === 'map') {
    let node = state.map.floors[0][1];
    for (let f = 0; f < 4; f++) {
      node.visited = true;
      state.map.current = { floor: node.floor, idx: node.idx };
      state.floorsClimbed = node.floor + 1;
      const nextIdx = node.next[Math.min(1, node.next.length - 1)];
      node = state.map.floors[f + 1][nextIdx];
    }
    node.visited = true;
    state.map.current = { floor: node.floor, idx: node.idx };
    state.floorsClimbed = node.floor + 1;
    state.player.gold = 86;
    state.player.deck.push(makeCard('ember_rain'), makeCard('iron_veil', true));
    state.player.relics.push('iron_wick');
    state.screen = 'map';
  } else if (kind === 'combat' || kind === 'boss') {
    const boss = kind === 'boss';
    const floor = boss ? BOSS_FLOOR : 3;
    const node = state.map.floors[floor][0];
    node.visited = true;
    state.map.current = { floor, idx: 0 };
    state.floorsClimbed = floor + 1;
    state.player.deck.push(makeCard('ember_cascade'), makeCard('iron_veil', true), makeCard('backdraft'));
    state.player.relics.push('iron_wick');
    state.player.gold = boss ? 64 : 86;
    if (boss) state.player.hp = 43;
    const enemies = buildEncounter(state.rng, boss ? 'boss' : 'combat', floor);
    if (!boss && enemies.length === 1) enemies.push(...buildEncounter(state.rng, 'combat', 1));
    startCombat(state, enemies, boss ? 'boss' : 'combat');
    const c = state.combat;
    if (boss) {
      c.enemies[0].hp = 88;
      c.enemies[0].ember = 5;
      c.enemies[0].intent = { kind: 'attack', dmg: 20 };
      c.turn = 5;
      c.energy = 3;
      c.playerBlock = 8;
      c.fx = [{ id: 'shot-banner', kind: 'banner', text: 'Every light you kindle, I have already buried.' }];
    } else {
      c.enemies[0].hp = Math.max(8, c.enemies[0].hp - 11);
      c.enemies[0].ember = 5;
      if (c.enemies[1]) c.enemies[1].ember = 3;
      c.turn = 2;
      c.energy = 3;
      c.playerBlock = 6;
      c.strength = 1;
    }
    const showcase = boss
      ? [makeCard('last_light'), makeCard('ember_cascade'), makeCard('final_flare'), makeCard('iron_veil', true)]
      : [makeCard('ember_cascade'), makeCard('backdraft'), makeCard('iron_veil', true), makeCard('ember_strike')];
    c.hand = showcase;
    c.discardPile = [makeCard('ash_guard')];
    c.log = boss
      ? ['Ember burns The Dimming Warden for 5.', 'The Warden gathers its strength — a crushing blow is coming.']
      : ['Ember Cascade: the flames leap from foe to foe!', 'Ember burns the foe for 5 — the chain is building.'];
    state.screen = 'combat';
  } else if (kind === 'reward') {
    state.map.current = { floor: 2, idx: 1 };
    state.map.floors[2][1].visited = true;
    state.floorsClimbed = 3;
    state.player.gold = 71;
    state.reward = {
      gold: 19,
      relic: 'ember_lens',
      cards: [makeCard('ember_cascade'), makeCard('wildfire_spread'), makeCard('last_light')],
    };
    state.player.relics.push('ember_lens');
    state.screen = 'reward';
  } else if (kind === 'title') {
    state.screen = 'title';
  }
  draw();
}

function boot() {
  const seed = seedFromUrl();
  state = newRunState(seed);
  const shot = shotFromUrl();
  if (shot) stageShot(shot);
  else draw();
  window.__emberdeck = {
    get state() { return state; },
    summary: stateSummary,
    autoStep,
    autoRun,
    start: startRun,
    travel: travelTo,
    playCard: (uid, enemyIndex) => {
      const enemy = enemyIndex === undefined ? null : state.combat.enemies[enemyIndex];
      const ok = playCard(state, uid, enemy);
      if (ok) tutorialOnPlay();
      if (!finishCombatIfOver()) draw();
      return ok;
    },
    endTurn: () => {
      endPlayerTurn(state);
      tutorialOnEndTurn();
      if (!finishCombatIfOver()) draw();
    },
  };
}

boot();
