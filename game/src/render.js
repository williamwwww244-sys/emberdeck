// render.js — every screen of Emberdeck drawn as DOM: title, the branching
// Spire map, the battle arena with telegraphed enemy intents, card rewards,
// shop, campfire, events and the run summary. Art is inline SVG silhouettes
// and CSS, so the game needs no image files.

import { cardDef, cardName, cardText, cardPrice } from './cards.js';
import { intentLabel, intentIconKind } from './enemies.js';
import { NODE_LABELS, BOSS_FLOOR } from './map.js';
import { RELICS, livingEnemies, canPlay } from './combat.js';

export function esc(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

const GLYPH_PATHS = {
  flame: 'M50 8 C60 28 78 36 78 58 a28 28 0 1 1 -56 0 C22 40 34 30 40 18 C44 26 48 30 52 32 C50 24 49 16 50 8 Z',
  shield: 'M50 6 L84 16 V46 C84 70 68 86 50 96 C32 86 16 70 16 46 V16 Z',
  spark: 'M50 6 L58 38 L92 30 L64 52 L84 84 L52 64 L30 90 L36 56 L8 46 L40 40 Z',
  kindle: 'M20 78 L80 78 L70 92 L30 92 Z M50 20 C58 34 66 40 66 52 a16 16 0 1 1 -32 0 C34 42 42 34 50 20 Z',
  hammer: 'M30 22 L62 8 L76 30 L58 42 L84 78 L70 90 L44 52 L30 60 L16 38 Z',
  twin: 'M34 12 C42 28 52 34 52 50 a18 18 0 1 1 -36 0 C16 36 26 26 34 12 Z M68 22 C74 34 82 40 82 52 a14 14 0 1 1 -28 0 C54 42 62 34 68 22 Z',
  arc: 'M10 70 A44 44 0 0 1 90 70 L76 70 A30 30 0 0 0 24 70 Z M50 8 L58 24 L42 24 Z',
  beam: 'M14 44 L74 44 L74 34 L96 50 L74 66 L74 56 L14 56 Z',
  brand: 'M28 88 L44 30 L58 36 L46 88 Z M50 8 C58 20 64 26 64 36 a14 14 0 1 1 -28 0 C36 26 44 18 50 8 Z',
  bolt: 'M56 4 L22 54 L44 54 L38 96 L78 42 L54 42 Z',
  flare: 'M50 4 L58 34 L90 24 L66 46 L92 68 L60 60 L64 94 L50 66 L36 94 L40 60 L8 68 L34 46 L10 24 L42 34 Z',
  veil: 'M50 8 C74 20 84 34 84 52 L16 52 C16 34 26 20 50 8 Z M24 52 L76 52 L70 90 L30 90 Z',
  rain: 'M26 10 L36 30 M50 6 L60 26 M74 10 L84 30 M20 44 C28 58 36 64 36 74 a10 10 0 1 1 -20 0 C16 64 16 54 20 44 Z M64 44 C72 58 80 64 80 74 a10 10 0 1 1 -20 0 C60 64 60 54 64 44 Z',
  stoke: 'M50 6 C62 26 76 34 76 54 a26 26 0 1 1 -52 0 C24 38 36 28 42 16 C46 24 50 28 54 30 C52 22 50 14 50 6 Z M30 86 L70 86 L64 96 L36 96 Z',
  smoke: 'M22 70 a16 16 0 1 1 8-30 a20 20 0 1 1 22-14 a16 16 0 1 1 12 26 a14 14 0 1 1 6 18 Z',
  wind: 'M12 36 H62 a12 12 0 1 0 -12-12 M8 56 H76 a12 12 0 1 1 -12 12 M14 76 H52',
  wall: 'M12 34 H88 V88 H12 Z M12 54 H88 M36 34 V54 M62 54 V74 M36 74 V88 M62 34 V54',
  fan: 'M50 90 L18 30 A40 40 0 0 1 82 30 Z M50 90 L34 22 M50 90 L50 16 M50 90 L66 22',
  lantern: 'M38 12 H62 L58 24 H42 Z M34 24 H66 L72 74 H28 Z M42 84 H58 L54 94 H46 Z M50 38 C56 48 60 52 60 60 a10 10 0 1 1 -20 0 C40 52 44 46 50 38 Z',
  heart: 'M50 88 C20 64 10 46 10 30 a18 18 0 0 1 40-6 a18 18 0 0 1 40 6 C90 46 80 64 50 88 Z',
  armor: 'M50 6 L82 16 V44 C82 68 66 86 50 96 C34 86 18 68 18 44 V16 Z M50 22 L66 28 V44 C66 58 58 70 50 76 C42 70 34 58 34 44 V28 Z',
  furnace: 'M24 88 V40 H76 V88 Z M38 88 V62 a12 12 0 0 1 24 0 V88 Z M44 14 H56 V40 H44 Z',
  ever: 'M50 10 a34 34 0 1 0 34 34 L74 44 a24 24 0 1 1 -24-24 Z M84 8 L84 30 L62 30 Z',
  over: 'M50 6 C66 22 80 32 80 54 a30 30 0 1 1 -60 0 C20 34 34 22 50 6 Z M50 34 L42 58 L52 58 L46 78 L64 52 L54 52 Z',
  molten: 'M18 30 C30 18 70 18 82 30 V70 C82 84 70 92 50 92 C30 92 18 84 18 70 Z M36 44 C40 54 44 58 44 64 a8 8 0 1 1 -16 0 C28 58 32 52 36 44 Z M64 38 C68 48 72 52 72 58 a8 8 0 1 1 -16 0 C56 52 60 46 64 38 Z',
  final: 'M50 4 C70 24 86 36 86 58 a36 36 0 1 1 -72 0 C14 38 30 24 50 4 Z M50 30 C60 42 66 48 66 58 a16 16 0 1 1 -32 0 C34 48 42 40 50 30 Z',
  backdraft: 'M58 8 C50 28 38 36 36 56 a22 22 0 1 1 44 0 C80 44 74 32 66 20 C64 28 62 32 60 34 C60 24 59 16 58 8 Z M6 30 L32 37 L6 44 Z M10 54 L32 60 L10 66 Z',
  cascade: 'M22 8 C28 18 32 22 32 30 a10 10 0 1 1 -20 0 C12 22 16 16 22 8 Z M50 32 C56 42 60 46 60 54 a10 10 0 1 1 -20 0 C40 46 44 40 50 32 Z M78 56 C84 66 88 70 88 78 a10 10 0 1 1 -20 0 C68 70 72 64 78 56 Z',
  spread: 'M50 38 C58 50 64 56 64 68 a14 14 0 1 1 -28 0 C36 56 42 48 50 38 Z M50 6 L56 20 L44 20 Z M14 16 L24 24 L12 30 Z M86 16 L76 24 L88 30 Z M10 62 L24 64 L16 76 Z M90 62 L76 64 L84 76 Z',
  fury: 'M50 4 L57 20 L70 8 L68 26 L84 20 L76 38 C84 50 84 66 74 78 a28 28 0 1 1 -48 0 C16 66 16 50 24 38 L16 20 L32 26 L30 8 L43 20 Z',
  lastlight: 'M50 4 L58 32 L86 18 L66 42 L94 50 L66 58 L86 82 L58 68 L50 96 L42 68 L14 82 L34 58 L6 50 L34 42 L14 18 L42 32 Z',
  echo: 'M38 14 C46 28 54 34 54 48 a16 16 0 1 1 -32 0 C22 38 30 28 38 14 Z M66 32 C75 41 75 59 66 68 L61 60 C67 53 67 47 61 40 Z M80 20 C93 34 93 66 80 80 L75 72 C85 59 85 41 75 28 Z',
};

export function glyphSvg(glyph, cls) {
  const path = GLYPH_PATHS[glyph] || GLYPH_PATHS.flame;
  return `<svg class="${cls || 'glyph'}" viewBox="0 0 100 100" aria-hidden="true"><path d="${path}"/></svg>`;
}

const SHAPE_PATHS = {
  wraith: 'M50 6 C72 14 84 34 82 56 C81 70 86 82 90 94 L74 84 L64 96 L52 84 L40 96 L30 84 L14 94 C20 78 18 66 18 54 C18 32 30 12 50 6 Z',
  hound: 'M14 62 C20 44 34 34 52 34 L74 26 L88 34 L76 46 C84 56 84 70 78 82 L66 78 L60 62 L34 62 L28 82 L16 78 Z',
  golem: 'M30 20 H70 L80 40 V78 L64 92 H36 L20 78 V40 Z M38 20 V8 H62 V20',
  moth: 'M50 26 C40 10 18 6 10 20 C4 32 16 46 34 48 L38 66 L30 88 L44 74 L50 90 L56 74 L70 88 L62 66 L66 48 C84 46 96 32 90 20 C82 6 60 10 50 26 Z',
  thief: 'M50 8 C64 8 72 20 72 32 L78 88 L62 82 L56 62 L44 62 L38 82 L22 88 L28 32 C28 20 36 8 50 8 Z',
  brute: 'M26 22 C36 10 64 10 74 22 L88 40 L80 60 L86 88 L66 84 L58 66 L42 66 L34 84 L14 88 L20 60 L12 40 Z',
  bell: 'M50 6 C62 6 70 16 70 28 C78 40 84 56 86 74 L14 74 C16 56 22 40 30 28 C30 16 38 6 50 6 Z M42 82 a8 8 0 0 0 16 0 Z',
  warden: 'M50 4 C66 10 76 24 76 40 L86 92 L66 84 L58 60 L42 60 L34 84 L14 92 L24 40 C24 24 34 10 50 4 Z',
};

export function enemySvg(enemy) {
  const path = SHAPE_PATHS[enemy.shape] || SHAPE_PATHS.wraith;
  const eyeY = enemy.shape === 'hound' ? 40 : 34;
  return `<svg class="enemy-art" viewBox="0 0 100 100" aria-hidden="true">
    <path d="${path}" fill="${enemy.hue}" stroke="#14100c" stroke-width="3"/>
    <circle cx="40" cy="${eyeY}" r="4.5" fill="#ffd98a"/>
    <circle cx="60" cy="${eyeY}" r="4.5" fill="#ffd98a"/>
  </svg>`;
}

export function keeperSvg() {
  return `<svg class="keeper-art" viewBox="0 0 100 100" aria-hidden="true">
    <path d="M50 8 C64 8 72 20 72 34 L80 90 L62 84 L56 60 L44 60 L38 84 L20 90 L28 34 C28 20 36 8 50 8 Z" fill="#3d2c1e" stroke="#14100c" stroke-width="3"/>
    <circle cx="42" cy="32" r="3.6" fill="#ffd98a"/><circle cx="58" cy="32" r="3.6" fill="#ffd98a"/>
    <rect x="70" y="44" width="18" height="24" rx="3" fill="#2a1d12" stroke="#e8a34c" stroke-width="2.5"/>
    <path d="M79 50 C83 56 85 58 85 62 a6 6 0 1 1 -12 0 C73 58 76 54 79 50 Z" fill="#ffb347"/>
  </svg>`;
}

function statusChips(holder, isPlayer) {
  const chips = [];
  if (holder.block > 0) chips.push(`<span class="chip block-chip">Block ${holder.block}</span>`);
  if (holder.strength > 0) chips.push(`<span class="chip str-chip">Str +${holder.strength}</span>`);
  if (holder.weak > 0) chips.push(`<span class="chip weak-chip">Weak ${holder.weak}</span>`);
  if (holder.vuln > 0) chips.push(`<span class="chip vuln-chip">Vuln ${holder.vuln}</span>`);
  if (holder.ember > 0) chips.push(`<span class="chip ember-chip">Ember ${holder.ember}</span>`);
  if (isPlayer && holder.powers) {
    if (holder.powers.ashArmor) chips.push(`<span class="chip power-chip">Ash Armor ${holder.powers.ashArmor}</span>`);
    if (holder.powers.everburn) chips.push(`<span class="chip power-chip">Everburn ${holder.powers.everburn}</span>`);
  }
  return chips.join('');
}

function hpBar(hp, maxHp, cls) {
  const pct = Math.max(0, Math.round((hp / maxHp) * 100));
  return `<div class="hpbar ${cls || ''}"><div class="hpfill" style="width:${pct}%"></div><span>${hp} / ${maxHp}</span></div>`;
}

export function cardHtml(card, opts) {
  const o = opts || {};
  const def = cardDef(card);
  const classes = ['card', `rarity-${def.rarity}`, `type-${def.type}`];
  if (o.selected) classes.push('selected');
  if (o.disabled) classes.push('disabled');
  if (o.small) classes.push('small');
  const keyHint = o.keyHint ? `<span class="key-hint">${o.keyHint}</span>` : '';
  return `<button type="button" class="${classes.join(' ')}" data-action="${o.action || 'play-card'}" data-uid="${card.uid}" ${o.extra || ''} aria-label="${esc(cardName(card))}">
    <span class="card-cost">${def.cost}</span>${keyHint}
    <span class="card-name">${esc(cardName(card))}</span>
    <span class="card-art">${glyphSvg(def.glyph)}</span>
    <span class="card-type">${def.type}</span>
    <span class="card-text">${esc(cardText(card))}</span>
  </button>`;
}

function headerHtml(state) {
  const p = state.player;
  const floor = state.map.current ? state.map.current.floor + 1 : 0;
  const relics = p.relics.map((id) => `<span class="relic" title="${esc(RELICS[id].name)}: ${esc(RELICS[id].text)}">${esc(RELICS[id].name)}</span>`).join('');
  return `<header class="topbar">
    <div class="brand">${glyphSvg('lantern', 'brand-glyph')} EMBERDECK</div>
    <div class="top-stats">
      <span class="stat hp-stat">HP ${p.hp}/${p.maxHp}</span>
      <span class="stat gold-stat">Gold ${p.gold}</span>
      <span class="stat">Floor ${floor} / 13</span>
      <span class="stat">Deck ${p.deck.length} cards</span>
      <span class="stat">Score ${state.score}</span>
    </div>
    <div class="top-relics">${relics}</div>
    <div class="top-actions">
      <button type="button" data-action="toggle-map" title="View the Spire map (M)">Map</button>
      <button type="button" data-action="view-deck" title="View your deck">Deck</button>
      <button type="button" data-action="toggle-mute">${state.muted ? 'Sound: Off' : 'Sound: On'}</button>
    </div>
  </header>`;
}

export function renderTitle(state) {
  return `<div class="screen title-screen">
    <div class="title-tower">${towerSvg()}</div>
    <h1 class="game-title">EMBERDECK</h1>
    <p class="game-subtitle">余烬牌组 · Climb the Ashen Spire. Relight the summit lantern.</p>
    <p class="title-pitch">Stack Ember. Read every intent. Draft your way up 13 floors — no two climbs alike.</p>
    <p class="title-blurb">You are the Lantern Keeper. Your deck is made of living embers. Fight room by room up a
    13-floor tower of ash, drafting new cards as you climb, and face the Dimming Warden at the top.</p>
    <div class="howto">
      <div><strong>Battle</strong><span>3 Energy a turn, draw 5 cards. Click a card, then click a foe. Watch the intent above each enemy.</span></div>
      <div><strong>Ember</strong><span>Ember burns its bearer every turn. Stack it, fan it, let the tower burn for you.</span></div>
      <div><strong>The Climb</strong><span>Choose your road: battles, elites, campfires, shops and strange events. Death ends the run.</span></div>
    </div>
    <button type="button" class="big-button start-button" data-action="start-run">Begin the Climb</button>
    <p class="start-hint">New here? Your first battle teaches you as you play.</p>
    <p class="controls-line">Keys: 1-9 select card · Enter strike weakest foe · E end turn · M map · Esc cancel</p>
    <p class="seed-line">Seed ${state.seed} — add ?seed=NUMBER to the address to replay a run.</p>
  </div>`;
}

function towerSvg() {
  return `<svg class="tower-art" viewBox="0 0 200 260" aria-hidden="true">
    <path d="M70 250 L84 90 L116 90 L130 250 Z" fill="#241a12" stroke="#e8a34c" stroke-width="2"/>
    <path d="M84 90 L100 40 L116 90 Z" fill="#2e2115" stroke="#e8a34c" stroke-width="2"/>
    <rect x="90" y="24" width="20" height="26" rx="3" fill="#1a120b" stroke="#ffb347" stroke-width="2"/>
    <path d="M100 30 C104 36 106 39 106 43 a6 6 0 1 1 -12 0 C94 39 97 35 100 30 Z" fill="#ffb347"/>
    <circle cx="100" cy="120" r="4" fill="#ffb347"/><circle cx="96" cy="160" r="3" fill="#e8a34c"/>
    <circle cx="104" cy="196" r="3" fill="#e8a34c"/><circle cx="98" cy="226" r="2.5" fill="#c97b2d"/>
  </svg>`;
}

export function renderMap(state, overlay) {
  const map = state.map;
  const reachable = new Set();
  if (!map.current) map.floors[0].forEach((n) => reachable.add(`${n.floor}:${n.idx}`));
  else {
    const cur = map.floors[map.current.floor][map.current.idx];
    cur.next.forEach((i) => reachable.add(`${cur.floor + 1}:${i}`));
  }
  const W = 1000;
  const H = 560;
  const pos = (node) => ({ x: node.x * W, y: H - 30 - node.floor * ((H - 60) / 12) });
  let lines = '';
  for (const row of map.floors) {
    for (const node of row) {
      const a = pos(node);
      for (const ni of node.next) {
        const b = pos(map.floors[node.floor + 1][ni]);
        const walked = node.visited && map.floors[node.floor + 1][ni].visited;
        lines += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="map-line ${walked ? 'walked' : ''}"/>`;
      }
    }
  }
  let nodes = '';
  for (const row of map.floors) {
    for (const node of row) {
      const p = pos(node);
      const isCurrent = map.current && map.current.floor === node.floor && map.current.idx === node.idx;
      const canGo = reachable.has(`${node.floor}:${node.idx}`) && !overlay;
      const cls = ['map-node', `node-${node.type}`];
      if (node.visited) cls.push('visited');
      if (isCurrent) cls.push('current');
      if (canGo) cls.push('reachable');
      nodes += `<button type="button" class="${cls.join(' ')}" style="left:${(p.x / W) * 100}%;top:${(p.y / H) * 100}%"
        data-action="travel" data-floor="${node.floor}" data-idx="${node.idx}" ${canGo ? '' : 'disabled'}
        title="Floor ${node.floor + 1}: ${NODE_LABELS[node.type]}">
        <span class="node-icon">${nodeIcon(node.type)}</span><span class="node-label">${NODE_LABELS[node.type]}</span>
      </button>`;
    }
  }
  const floorLabels = map.floors.map((row, f) => {
    const y = ((H - 30 - f * ((H - 60) / 12)) / H) * 100;
    return `<span class="floor-label" style="top:${y}%">F${f + 1}</span>`;
  }).join('');
  return `<div class="screen map-screen">
    ${headerHtml(state)}
    <h2 class="screen-title">The Ashen Spire — choose your road</h2>
    <div class="map-board">
      <svg class="map-lines" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${lines}</svg>
      ${floorLabels}${nodes}
    </div>
    <div class="map-legend">
      <span><b class="lg-combat">Battle</b> fight for gold and a card</span>
      <span><b class="lg-elite">Elite</b> harder foe, wins a relic</span>
      <span><b class="lg-campfire">Campfire</b> heal or upgrade a card</span>
      <span><b class="lg-shop">Shop</b> buy cards, remove a card</span>
      <span><b class="lg-event">Event</b> a strange choice</span>
      <span><b class="lg-boss">The Warden</b> floor 13 — light the lantern</span>
    </div>
    ${overlay ? '<button type="button" class="big-button" data-action="toggle-map">Back</button>' : ''}
  </div>`;
}

function nodeIcon(type) {
  const icons = { combat: 'flame', elite: 'final', campfire: 'kindle', shop: 'lantern', event: 'spark', boss: 'warden' };
  if (type === 'boss') return `<svg viewBox="0 0 100 100" class="node-glyph"><path d="${SHAPE_PATHS.warden}"/></svg>`;
  return glyphSvg(icons[type] || 'flame', 'node-glyph');
}

function intentHtml(enemy) {
  const kind = intentIconKind(enemy);
  const icon = kind === 'attack' ? 'flame' : kind === 'defend' ? 'shield' : kind === 'buff' ? 'stoke' : 'smoke';
  const it = enemy.intent;
  const totalDmg = it && it.kind === 'attack' ? (it.dmg + enemy.strength) * (it.hits || 1) : 0;
  const big = totalDmg >= 12;
  return `<div class="intent intent-${kind} ${big ? 'intent-big' : ''}" title="Intent: ${esc(intentLabel(enemy))}">
    ${big ? '<span class="intent-warn">!!</span>' : ''}${glyphSvg(icon, 'intent-glyph')}<span>${esc(intentLabel(enemy))}</span>
  </div>`;
}

function fxForEnemy(state, enemy) {
  if (!state.combat) return '';
  return state.combat.fx
    .filter((f) => f.enemyRef === enemy)
    .map((f) => `<span class="float-num ${f.kind === 'emberTick' ? 'ember-num' : ''} ${f.amount >= 12 ? 'big' : ''}">${f.kind === 'emberTick' ? '-' + f.amount : f.amount > 0 ? '-' + f.amount : 'Blocked'}</span>`)
    .join('');
}

function fxForPlayer(state) {
  if (!state.combat) return '';
  return state.combat.fx
    .filter((f) => f.kind === 'playerDamage' || f.kind === 'selfDamage' || f.kind === 'heal' || f.kind === 'block' || f.kind === 'revive')
    .map((f) => {
      if (f.kind === 'heal') return `<span class="float-num heal-num">+${f.amount} HP</span>`;
      if (f.kind === 'block') return `<span class="float-num block-num">+${f.amount} Block</span>`;
      if (f.kind === 'revive') return `<span class="float-num heal-num">Revived!</span>`;
      if (f.kind === 'selfDamage') return `<span class="float-num self-num ${f.amount >= 12 ? 'big' : ''}">-${f.amount} HP</span>`;
      return `<span class="float-num ${f.amount >= 12 ? 'big' : ''}">${f.amount > 0 ? '-' + f.amount : 'Blocked'}</span>`;
    })
    .join('');
}

const TUTORIAL_TEXT = {
  1: 'Click a card — or press 1–9',
  2: 'Now click a foe to strike',
  3: 'Spend your Energy, then press End Turn (E). The intent above each foe shows its next move.',
};

function tutorialHintHtml(state) {
  const step = state.tutorialDone ? 0 : (state.tutorialStep || 0);
  if (!step || !TUTORIAL_TEXT[step]) return '';
  const dots = [1, 2, 3].map((n) => `<span class="tut-dot ${n <= step ? 'on' : ''}">${n}</span>`).join('');
  return `<div class="tutorial-hint"><span class="tut-dots">${dots}</span><span class="tut-text">${TUTORIAL_TEXT[step]}</span></div>`;
}

export function renderCombat(state) {
  const c = state.combat;
  const p = state.player;
  const tutStep = state.tutorialDone ? 0 : (state.tutorialStep || 0);
  const bannerFx = c.fx.find((f) => f.kind === 'banner');
  const banner = bannerFx ? `<div class="combat-banner">${esc(bannerFx.text)}</div>` : '';
  const playerHurt = c.fx.some((f) => (f.kind === 'playerDamage' || f.kind === 'selfDamage') && f.amount > 0);
  const enemies = c.enemies.map((enemy, i) => {
    const dead = enemy.hp <= 0;
    const targetable = c.selectedUid !== null && !dead;
    const hit = c.fx.some((f) => f.enemyRef === enemy && (f.kind === 'damage' || f.kind === 'emberTick'));
    return `<div class="enemy ${dead ? 'dead' : ''} ${enemy.boss ? 'boss-enemy' : ''} ${targetable ? 'targetable' : ''} ${hit ? 'hit' : ''}" data-action="target-enemy" data-enemy="${i}">
      ${dead ? '' : intentHtml(enemy)}
      <div class="enemy-figure">${enemySvg(enemy)}${fxForEnemy(state, enemy)}</div>
      <div class="enemy-name">${esc(enemy.name)}${enemy.elite ? ' (Elite)' : ''}</div>
      ${hpBar(Math.max(0, enemy.hp), enemy.maxHp, 'enemy-hp')}
      <div class="chips">${statusChips(enemy, false)}</div>
    </div>`;
  }).join('');
  const hand = c.hand.map((card, i) => cardHtml(card, {
    selected: c.selectedUid === card.uid,
    disabled: !canPlay(state, card),
    keyHint: i + 1,
  })).join('');
  const incoming = livingEnemies(state).reduce((sum, e) => (e.intent && e.intent.kind === 'attack' ? sum + (e.intent.dmg + e.strength) * (e.intent.hits || 1) : sum), 0);
  const selected = c.hand.find((h) => h.uid === c.selectedUid);
  const prompt = selected
    ? `<div class="target-prompt">Choose a target for ${esc(cardName(selected))} — click a foe, or press Enter for the weakest.</div>`
    : `<div class="target-prompt subtle">Incoming damage next turn: <strong>${incoming}</strong>. Your Block: <strong>${c.playerBlock}</strong>.</div>`;
  const anyPlayable = c.hand.some((card) => canPlay(state, card));
  const endTurnCls = ['end-turn'];
  let endTurnText = 'End Turn (E)';
  if (c.selectedUid !== null) {
    endTurnCls.push('waiting');
    endTurnText = 'Pick a target…';
  } else if (!anyPlayable) {
    endTurnCls.push('ready');
    endTurnText = 'End Turn (E) ▸';
  }
  if (tutStep === 3) endTurnCls.push('tutorial-focus');
  return `<div class="screen combat-screen">
    ${headerHtml(state)}
    <div class="arena">
      ${banner}
      <div class="enemies-row">${enemies}</div>
      ${prompt}
      ${tutorialHintHtml(state)}
      <div class="combat-bottom">
        <div class="player-panel ${playerHurt ? 'hurt' : ''}">
          <div class="keeper-figure">${keeperSvg()}${fxForPlayer(state)}</div>
          <div class="player-name">Lantern Keeper</div>
          ${hpBar(p.hp, p.maxHp, 'player-hp')}
          <div class="chips">${statusChips({ block: c.playerBlock, strength: c.strength, weak: c.weak, vuln: c.vuln, ember: c.ember, powers: c.powers }, true)}</div>
        </div>
        <div class="energy-orb" title="Energy"><span>${c.energy}</span><small>Energy</small></div>
        <div class="hand-row ${tutStep === 1 ? 'tutorial-focus' : ''}">${hand || '<div class="empty-hand">No cards in hand</div>'}</div>
        <div class="combat-side">
          <div class="pile-counts">
            <span>Deck <strong>${c.drawPile.length}</strong></span>
            <span>Discard <strong>${c.discardPile.length}</strong></span>
            <span>Exhaust <strong>${c.exhaustPile.length}</strong></span>
            <span>Turn <strong>${c.turn}</strong></span>
          </div>
          <button type="button" class="${endTurnCls.join(' ')}" data-action="end-turn">${endTurnText}</button>
          <div class="combat-log">${c.log.map((l) => `<p>${esc(l)}</p>`).join('')}</div>
        </div>
      </div>
    </div>
  </div>`;
}

export function renderReward(state) {
  const r = state.reward;
  const cards = r.cards.map((card) => cardHtml(card, { action: 'pick-reward' })).join('');
  const relicLine = r.relic ? `<p class="relic-gain">Relic gained: <strong>${esc(RELICS[r.relic].name)}</strong> — ${esc(RELICS[r.relic].text)}</p>` : '';
  return `<div class="screen reward-screen">
    ${headerHtml(state)}
    <h2 class="screen-title">Victory — the room is yours</h2>
    <p class="reward-gold">You gather <strong>${r.gold} Gold</strong> from the ashes.</p>
    ${relicLine}
    <p class="reward-prompt">Choose a card to add to your deck:</p>
    <div class="reward-cards">${cards}</div>
    <button type="button" class="big-button secondary" data-action="skip-reward">Skip — take no card</button>
  </div>`;
}

export function renderCampfire(state) {
  const healAmount = Math.round(state.player.maxHp * 0.35);
  const upgradeCards = state.player.deck.filter((c) => !c.up);
  const grid = state.campfireMode === 'upgrade'
    ? `<p class="reward-prompt">Choose a card to upgrade:</p><div class="deck-grid">${upgradeCards.map((card) => cardHtml(card, { action: 'campfire-upgrade', small: true })).join('') || '<p>Every card is already upgraded.</p>'}</div>
       <button type="button" class="big-button secondary" data-action="campfire-back">Back</button>`
    : `<div class="choice-row">
        <button type="button" class="choice-card" data-action="campfire-heal">${glyphSvg('heart', 'choice-glyph')}<strong>Rest</strong><span>Heal ${healAmount} HP</span></button>
        <button type="button" class="choice-card" data-action="campfire-upgrade-mode">${glyphSvg('stoke', 'choice-glyph')}<strong>Forge</strong><span>Upgrade one card</span></button>
      </div>`;
  return `<div class="screen campfire-screen">
    ${headerHtml(state)}
    <h2 class="screen-title">Campfire — a breath of warm air</h2>
    <p class="screen-blurb">The lantern flame steadies. Rest by the fire, or work the forge while the ash settles.</p>
    ${grid}
  </div>`;
}

export function renderShop(state) {
  const shop = state.shop;
  const cards = shop.cards.map((entry) => {
    const afford = state.player.gold >= entry.price && !entry.sold;
    return `<div class="shop-slot">${cardHtml(entry.card, { action: 'buy-card', disabled: !afford })}
      <span class="price ${afford ? '' : 'cant'}">${entry.sold ? 'Sold' : entry.price + ' Gold'}</span></div>`;
  }).join('');
  const removeGrid = state.shopMode === 'remove'
    ? `<p class="reward-prompt">Choose a card to remove from your deck (75 Gold):</p>
       <div class="deck-grid">${state.player.deck.map((card) => cardHtml(card, { action: 'shop-remove-card', small: true, disabled: state.player.gold < 75 })).join('')}</div>
       <button type="button" class="big-button secondary" data-action="shop-back">Back</button>`
    : '';
  return `<div class="screen shop-screen">
    ${headerHtml(state)}
    <h2 class="screen-title">The Ash Merchant</h2>
    <p class="screen-blurb">"Embers for coin, Keeper. No refunds, no questions." — You carry <strong>${state.player.gold} Gold</strong>.</p>
    <div class="reward-cards">${cards}</div>
    <div class="choice-row">
      <button type="button" class="choice-card" data-action="shop-heal" ${state.player.gold >= 30 ? '' : 'disabled'}>${glyphSvg('heart', 'choice-glyph')}<strong>Tonic</strong><span>Heal 12 HP · 30 Gold</span></button>
      <button type="button" class="choice-card" data-action="shop-remove-mode" ${state.player.gold >= 75 ? '' : 'disabled'}>${glyphSvg('smoke', 'choice-glyph')}<strong>Unmake</strong><span>Remove a card · 75 Gold</span></button>
      <button type="button" class="choice-card" data-action="leave-room">${glyphSvg('beam', 'choice-glyph')}<strong>Leave</strong><span>Climb on</span></button>
    </div>
    ${removeGrid}
  </div>`;
}

export function renderEvent(state) {
  const ev = state.event;
  const choices = ev.choices.map((choice, i) => `<button type="button" class="choice-card wide" data-action="event-choice" data-choice="${i}">
    <strong>${esc(choice.title)}</strong><span>${esc(choice.text)}</span></button>`).join('');
  const body = ev.resolved
    ? `<p class="event-result">${esc(ev.resolved)}</p><button type="button" class="big-button" data-action="leave-room">Climb on</button>`
    : `<div class="choice-row">${choices}</div>`;
  return `<div class="screen event-screen">
    ${headerHtml(state)}
    <h2 class="screen-title">${esc(ev.title)}</h2>
    <p class="screen-blurb">${esc(ev.text)}</p>
    ${body}
  </div>`;
}

export function renderEnd(state) {
  const won = state.runResult === 'won';
  const minutes = Math.floor(state.elapsedMs / 60000);
  const seconds = Math.floor((state.elapsedMs % 60000) / 1000);
  const deckList = state.player.deck.map((card) => cardHtml(card, { action: 'noop', small: true })).join('');
  return `<div class="screen end-screen">
    <h1 class="game-title small-title">${won ? 'THE LANTERN BURNS AGAIN' : 'THE LIGHT GOES OUT'}</h1>
    <p class="game-subtitle">${won ? 'You relit the summit lantern. The Spire breathes warm air once more.' : 'Your embers scatter on the cold steps. The Spire keeps its dark — for now.'}</p>
    <div class="end-stats">
      <span>Result <strong>${won ? 'Victory' : 'Defeat'}</strong></span>
      <span>Floor reached <strong>${state.floorsClimbed} / 13</strong></span>
      <span>Time <strong>${minutes}:${String(seconds).padStart(2, '0')}</strong></span>
      <span>Cards played <strong>${state.stats.cardsPlayed}</strong></span>
      <span>Foes felled <strong>${state.stats.kills}</strong></span>
      <span>Final score <strong>${state.score}</strong></span>
    </div>
    <h3>Your final deck (${state.player.deck.length} cards)</h3>
    <div class="deck-grid">${deckList}</div>
    <button type="button" class="big-button" data-action="restart">New Run</button>
  </div>`;
}

export function renderDeckOverlay(state) {
  const cards = state.player.deck.map((card) => cardHtml(card, { action: 'noop', small: true })).join('');
  return `<div class="overlay"><div class="overlay-box">
    <h2>Your Deck — ${state.player.deck.length} cards</h2>
    <div class="deck-grid">${cards}</div>
    <button type="button" class="big-button" data-action="view-deck">Close</button>
  </div></div>`;
}

export function render(state) {
  let html = '';
  if (state.screen === 'title') html = renderTitle(state);
  else if (state.screen === 'map') html = renderMap(state, false);
  else if (state.screen === 'combat') html = renderCombat(state);
  else if (state.screen === 'reward') html = renderReward(state);
  else if (state.screen === 'campfire') html = renderCampfire(state);
  else if (state.screen === 'shop') html = renderShop(state);
  else if (state.screen === 'event') html = renderEvent(state);
  else if (state.screen === 'end') html = renderEnd(state);
  if (state.showMapOverlay && state.screen !== 'map' && state.screen !== 'title') html += `<div class="overlay">${renderMap(state, true)}</div>`;
  if (state.showDeck) html += renderDeckOverlay(state);
  return html;
}

export { cardPrice };
