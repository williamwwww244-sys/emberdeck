// map.js — the Ashen Spire: a branching map of 13 floors. Each floor holds
// 3-4 rooms; edges link rooms to the floor above so the Lantern Keeper always
// has a choice of road. Floor 11 is a ring of campfires before the Warden.

export const FLOOR_COUNT = 13;
export const BOSS_FLOOR = 12;

export const NODE_LABELS = {
  combat: 'Battle',
  elite: 'Elite',
  campfire: 'Campfire',
  shop: 'Shop',
  event: 'Event',
  boss: 'The Warden',
};

function nodeTypeFor(rng, floor) {
  if (floor === BOSS_FLOOR) return 'boss';
  if (floor === BOSS_FLOOR - 1) return 'campfire';
  if (floor === 0) return 'combat';
  return rng.weighted([
    { value: 'combat', weight: 52 },
    { value: 'elite', weight: floor >= 3 ? 13 : 4 },
    { value: 'event', weight: 14 },
    { value: 'shop', weight: 10 },
    { value: 'campfire', weight: 11 },
  ]);
}

export function generateMap(rng) {
  const floors = [];
  for (let f = 0; f < FLOOR_COUNT; f++) {
    const count = f === BOSS_FLOOR ? 1 : rng.int(3, 4);
    const row = [];
    for (let i = 0; i < count; i++) {
      row.push({
        floor: f,
        idx: i,
        type: nodeTypeFor(rng, f),
        x: count === 1 ? 0.5 : 0.12 + (0.76 * i) / (count - 1) + rng.next() * 0.04 - 0.02,
        next: [],
        visited: false,
      });
    }
    floors.push(row);
  }
  for (let f = 0; f < FLOOR_COUNT - 1; f++) {
    const lower = floors[f];
    const upper = floors[f + 1];
    for (const node of lower) {
      const targets = new Set();
      const nearest = upper.reduce((best, u, ui) => (Math.abs(u.x - node.x) < Math.abs(upper[best].x - node.x) ? ui : best), 0);
      targets.add(nearest);
      if (upper.length > 1 && rng.chance(0.55)) {
        const extra = nearest + (rng.chance(0.5) ? 1 : -1);
        if (extra >= 0 && extra < upper.length) targets.add(extra);
      }
      node.next = Array.from(targets).sort((a, b) => a - b);
    }
    for (let ui = 0; ui < upper.length; ui++) {
      const linked = lower.some((n) => n.next.includes(ui));
      if (!linked) {
        const nearest = lower.reduce((best, n, ni) => (Math.abs(n.x - upper[ui].x) < Math.abs(lower[best].x - upper[ui].x) ? ni : best), 0);
        lower[nearest].next.push(ui);
        lower[nearest].next.sort((a, b) => a - b);
      }
    }
  }
  return floors;
}

export function reachableNodes(mapState) {
  if (!mapState.current) return mapState.floors[0].slice();
  const cur = mapState.floors[mapState.current.floor][mapState.current.idx];
  return cur.next.map((i) => mapState.floors[cur.floor + 1][i]);
}
