// The pass: nine connected regions in a 3x3 grid, one seeded quest, one true clue.
// Region 1 is home-side, region 9 holds the quest; the way back is never the way in.
import { makeRng } from './rng.js';
import { makeFoe } from './foes.js';
import { makeItem } from './gear.js';

export const W = 34, H = 16;
export const REGION_NAMES = [
  'Trailhead Pines', 'Scree Shelf', 'Rope Bridge Hollow',
  'Shadow Cleft', 'The Wind Gallery', 'Deep Snow Bowl',
  'Icefall Steps', 'Chasm Teeth', 'The Summit Shrine',
];
export const QUESTS = {
  relic: { title: 'Recover the Sun Relic', verb: 'Take the relic in Region 9 and carry it home to the trailhead.' },
  curse: { title: 'Break the Pass Curse', verb: 'Reach the shrine in Region 9 and break the curse, then come home.' },
  beast: { title: 'Drive Out the Curse Hound', verb: 'Face the curse hound in Region 9, drive it out, then come home.' },
};
// Hazard tiles and the gear that answers them. Without the gear the tile refuses you.
export const HAZARDS = {
  I: { name: 'icefall', gear: 'crampons', refuse: 'The icefall is glass. Crampons would bite; bare boots slide.' },
  x: { name: 'chasm', gear: 'rope', refuse: 'A chasm, too wide to jump. A rope would make it a road.' },
  '%': { name: 'shadow', gear: 'lantern', refuse: 'Shadow so thick you walk blind. A lantern would show the foes.' },
  S: { name: 'deep snow', gear: 'snowshoes', refuse: null }, // passable, costs stamina
  '~': { name: 'meltwater', gear: null, refuse: null },      // return-phase flood, costs HP
};
const REGION_HAZARD = [null, null, 'x', '%', null, 'S', 'I', 'x', 'I'];
const REGION_FOES = [
  ['marmot'], ['wolf', 'crow'], ['goat', 'marmot'], ['wraith', 'lynx'],
  ['wolf', 'goat'], ['lynx', 'wolf'], ['giant', 'crow'], ['goat', 'wraith'],
  ['hound', 'wraith'],
];
// Gear is seeded but never cruel: each gate's answer lies in an earlier region,
// and the cairn clue names both, truly.
const GEAR_PLAN = [
  ['ration', 'stones'], ['crampons', 'ration'], ['rope', 'splint'],
  ['lantern', 'salt'], ['cloak', 'thermos'], ['snowshoes', 'ration'],
  ['bell', 'stones'], ['flare', 'salt'], ['splint', 'thermos'],
];

function blankRegion(rng, index) {
  const tiles = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      row.push(edge ? '#' : rng.chance(0.13) ? '#' : rng.chance(0.06) ? 'T' : rng.chance(0.18) ? ',' : '.');
    }
    tiles.push(row);
  }
  return { index, name: REGION_NAMES[index], tiles, foes: [], items: [], windy: index === 4 || index === 8 };
}
function carve(region, x0, y0, x1, y1, rng) {
  // A two-wide wandering corridor, so every region is traversable at a glance.
  let x = x0, y = y0, guard = 0;
  while ((x !== x1 || y !== y1) && guard++ < 400) {
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) {
      const cx = x + dx, cy = y + dy;
      if (cx > 0 && cy > 0 && cx < W - 1 && cy < H - 1 && region.tiles[cy][cx] === '#') region.tiles[cy][cx] = '.';
      if (cx > 0 && cy > 0 && cx < W - 1 && cy < H - 1 && region.tiles[cy][cx] === 'T') region.tiles[cy][cx] = '.';
    }
    if (x !== x1 && (y === y1 || rng.chance(0.62))) x += Math.sign(x1 - x);
    else if (y !== y1) y += Math.sign(y1 - y);
  }
  // Clear the destination itself, so no exit is ever sealed by rock or pine.
  if (x1 > 0 && y1 > 0 && x1 < W - 1 && y1 < H - 1 && (region.tiles[y1][x1] === '#' || region.tiles[y1][x1] === 'T')) {
    region.tiles[y1][x1] = '.';
  }
}
function scatterHazard(region, glyph, rng, count) {
  // A band across the middle: you must cross it, detour at its ends, or bring the gear.
  const vertical = rng.chance(0.5);
  for (let i = 0; i < count; i++) {
    const t = 3 + Math.floor((i / count) * (vertical ? H - 6 : W - 6));
    const x = vertical ? 14 + rng.int(-2, 2) : t;
    const y = vertical ? t : 7 + rng.int(-2, 2);
    if (x > 1 && y > 1 && x < W - 2 && y < H - 2) region.tiles[y][x] = glyph;
  }
}
function freeTile(region, rng, avoid) {
  for (let tries = 0; tries < 200; tries++) {
    const x = rng.int(2, W - 3), y = rng.int(2, H - 3);
    const t = region.tiles[y][x];
    if ((t === '.' || t === ',') && !avoid.some((a) => a.x === x && a.y === y)) return { x, y };
  }
  return { x: 3, y: 3 };
}

export function buildPass(seedText) {
  const rng = makeRng(seedText);
  const questKind = ['relic', 'curse', 'beast'][Math.abs([...String(seedText)].reduce((a, c) => a + c.codePointAt(0), 0)) % 3];
  const regions = REGION_NAMES.map((_, i) => blankRegion(rng, i));
  // Exits: every region opens to its grid neighbours; openings sit mid-edge.
  for (const region of regions) {
    const gx = region.index % 3, gy = Math.floor(region.index / 3);
    region.exits = {};
    const midX = Math.floor(W / 2), midY = Math.floor(H / 2);
    if (gx > 0) { region.exits.W = { x: 0, y: midY, to: region.index - 1 }; region.tiles[midY][0] = '<'; }
    if (gx < 2) { region.exits.E = { x: W - 1, y: midY, to: region.index + 1 }; region.tiles[midY][W - 1] = '>'; }
    if (gy > 0) { region.exits.N = { x: midX, y: 0, to: region.index - 3 }; region.tiles[0][midX] = '^'; }
    if (gy < 2) { region.exits.S = { x: midX, y: H - 1, to: region.index + 3 }; region.tiles[H - 1][midX] = 'v'; }
    // Carve from centre to each exit so the map reads and always connects.
    for (const exit of Object.values(region.exits)) {
      carve(region, Math.floor(W / 2), Math.floor(H / 2), Math.min(Math.max(exit.x, 1), W - 2), Math.min(Math.max(exit.y, 1), H - 2), rng);
    }
    const hazard = REGION_HAZARD[region.index];
    if (hazard) scatterHazard(region, hazard, rng, hazard === 'S' ? 26 : 12);
    if (region.index === 0) { region.tiles[midY][1] = '>'; region.home = { x: 1, y: midY }; } // trailhead door
  }
  // Gear and foes, seeded per region.
  const gearAt = {};
  regions.forEach((region, i) => {
    const placed = [];
    for (const id of GEAR_PLAN[i]) {
      const spot = freeTile(region, rng, placed);
      region.items.push({ ...makeItem(id), x: spot.x, y: spot.y });
      placed.push(spot);
      if (!gearAt[id]) gearAt[id] = i + 1;
    }
    for (const kind of REGION_FOES[i]) {
      if (kind === 'hound' && questKind !== 'beast' && i === 8) continue;
      const spot = freeTile(region, rng, placed);
      region.foes.push(makeFoe(kind, spot.x, spot.y));
      placed.push(spot);
    }
  });
  // The quest object waits in region 9, centre-stage.
  const summit = regions[8];
  const shrine = { x: Math.floor(W / 2), y: 4 };
  summit.tiles[shrine.y][shrine.x] = questKind === 'curse' ? '&' : questKind === 'relic' ? '*' : 'H';
  if (questKind === 'beast') {
    const hound = summit.foes.find((f) => f.kind === 'hound') ?? makeFoe('hound', shrine.x, shrine.y + 2);
    hound.x = shrine.x; hound.y = shrine.y + 2; hound.questBeast = true;
    if (!summit.foes.includes(hound)) summit.foes.push(hound);
  }
  // One true clue, generated from where things actually are.
  const clue = questKind === 'relic'
    ? `Cairn clue (true): the relic sleeps in Region 9 past ice — crampons lie in Region ${gearAt.crampons}, rope in Region ${gearAt.rope}. It will take a pack slot home.`
    : questKind === 'curse'
      ? `Cairn clue (true): the curse knots at the Region 9 shrine — salt in Region ${gearAt.salt} breaks it clean; bare hands pay 4 HP. The lantern in Region ${gearAt.lantern} shows shadow-foes.`
      : `Cairn clue (true): the curse hound dens in Region 9 — salt in Region ${gearAt.salt} makes it recoil, the bell in Region ${gearAt.bell} stuns it. Bait costs a ration.`;
  return { seed: String(seedText), questKind, quest: QUESTS[questKind], regions, clue, shrine, gearAt };
}
// The pass changes on the way back: meltwater, rockfall, fresh foes, rising wind.
export function changePassForReturn(pass, rng) {
  const notes = [];
  for (const region of pass.regions) {
    let flooded = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if ((region.tiles[y][x] === ',' || region.tiles[y][x] === 'S') && rng.chance(0.45)) { region.tiles[y][x] = '~'; flooded++; }
    }
    if (flooded) notes.push(`Region ${region.index + 1}: meltwater floods ${flooded} low tiles (~ costs 1 HP).`);
    if (region.index % 2 === 0 && region.foes.length < 3) {
      const spot = freeTile(region, rng, region.foes);
      region.foes.push(makeFoe(rng.pick(['wolf', 'lynx', 'crow']), spot.x, spot.y));
      notes.push(`Region ${region.index + 1}: something new hunts the return path.`);
    }
    region.windy = region.windy || region.index >= 3;
  }
  // Rockfall seals one shortcut: region 5's north exit, forcing the long way home.
  const gallery = pass.regions[4];
  if (gallery.exits.N) { gallery.tiles[gallery.exits.N.y][gallery.exits.N.x] = '#'; delete gallery.exits.N; notes.push('Rockfall seals Region 5 north exit — the long way home, then.'); }
  const north = pass.regions[1];
  if (north.exits.S) { north.tiles[north.exits.S.y][north.exits.S.x] = '#'; delete north.exits.S; }
  return notes;
}
