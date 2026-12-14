// Turn engine: one keyboard turn at a time. Death ends the run; the outcome is reported.
import { buildPass, changePassForReturn, HAZARDS, W, H } from './world.js';
import { planIntent } from './foes.js';
import { makeItem, packWeight, staminaDrain, hasGear, PACK_SLOTS } from './gear.js';
import { makeRng } from './rng.js';

export const DIRS = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0], NE: [1, -1], NW: [-1, -1], SE: [1, 1], SW: [-1, 1] };
const SOLID = new Set(['#', 'T']);

export function newRun(seed) {
  const pass = buildPass(seed);
  const state = {
    pass, seed: pass.seed, region: 0, x: 3, y: Math.floor(H / 2),
    hp: 16, maxHp: 16, stamina: 10, maxStamina: 10, turn: 0, steps: 0,
    pack: [makeItem('ration')], phase: 'out', // out -> return -> done
    log: [`The mountain calls. Quest: ${pass.quest.title}.`, pass.clue],
    pending: null, // 'shove' | 'throw' awaiting a direction
    swapOffer: null, braced: false, over: null, kills: 0, baits: 0, shoves: 0,
    rng: makeRng(seed + ':run'),
  };
  refreshIntents(state);
  return state;
}
export function region(state) { return state.pass.regions[state.region]; }
export function tileAt(state, x, y) { return region(state).tiles[y]?.[x] ?? '#'; }
export function foeAt(state, x, y) { return region(state).foes.find((f) => f.x === x && f.y === y && f.hp > 0); }
function say(state, line) { state.log.push(line); if (state.log.length > 40) state.log.shift(); }
export function refreshIntents(state) {
  for (const foe of region(state).foes) if (foe.hp > 0) foe.intent = planIntent(foe, state.x, state.y);
}
export function nearestFoe(state) {
  let best = null, bestDist = 99;
  for (const foe of region(state).foes) {
    if (foe.hp <= 0) continue;
    const d = Math.max(Math.abs(foe.x - state.x), Math.abs(foe.y - state.y));
    if (d < bestDist) { best = foe; bestDist = d; }
  }
  return bestDist <= 5 ? { foe: best, dist: bestDist } : null;
}
// The priced choice at the heart of every ordinary encounter, computed live.
export function encounterOptions(state) {
  const near = nearestFoe(state);
  if (!near) return null;
  const { foe, dist } = near;
  const behind = { x: foe.x + Math.sign(foe.x - state.x), y: foe.y + Math.sign(foe.y - state.y) };
  const behindTile = tileAt(state, behind.x, behind.y);
  const shoveResult = behindTile === 'x' ? 'into the chasm — gone'
    : behindTile === '~' ? 'into meltwater — 3 dmg'
    : SOLID.has(behindTile) ? 'against rock — 2 dmg, stunned'
    : 'back a tile — buys a turn';
  const stones = state.pack.find((i) => i.id === 'stones');
  const ration = state.pack.find((i) => i.id === 'ration');
  return {
    foe, dist,
    options: [
      { key: 'bump', label: `Strike ${foe.name}`, price: dist <= 1 ? `2 dmg; it answers: ${foe.intent.text}` : 'move adjacent first' },
      { key: 'F', label: 'Shove (F + direction)', price: dist <= 1 ? shoveResult : 'needs adjacency' },
      { key: 'T', label: 'Throw stone (T + direction)', price: stones ? `1 dmg + stun, range 4; ${stones.charges} left` : 'no stones in pack' },
      { key: 'B', label: 'Bait with a ration (B)', price: !foe.beast ? 'it does not eat' : ration ? 'costs 1 ration; beast busy 2 turns' : 'no ration to spare' },
      { key: '.', label: 'Brace / wait (.)', price: 'halves incoming dmg, +2 stamina' },
    ],
  };
}
function hurt(state, dmg, why) {
  if (state.braced && dmg > 0) { dmg = Math.ceil(dmg / 2); say(state, `Braced: ${why} halved to ${dmg}.`); }
  state.hp -= dmg;
  if (state.hp <= 0) { state.hp = 0; endRun(state, false, why); }
}
function endRun(state, won, why) {
  state.over = { won, why, turns: state.turn, kills: state.kills, region: state.region + 1 };
  say(state, won ? `HOME. ${why}` : `DEATH ends the run: ${why}.`);
}
function completeQuest(state, how) {
  if (state.phase !== 'out') return;
  state.phase = 'return';
  say(state, `Quest done: ${how}. Now turn back — the pass has changed.`);
  for (const note of changePassForReturn(state.pass, state.rng)) say(state, note);
}
function foeTurns(state) {
  for (const foe of region(state).foes) {
    if (foe.hp <= 0 || state.over) continue;
    const intent = foe.intent ?? planIntent(foe, state.x, state.y);
    if (foe.stunned > 0) { foe.stunned--; continue; }
    if (foe.baited > 0) { foe.baited--; continue; }
    const dist = Math.max(Math.abs(foe.x - state.x), Math.abs(foe.y - state.y));
    const stepToward = (steps) => {
      for (let i = 0; i < steps; i++) {
        const dx = Math.sign(state.x - foe.x), dy = Math.sign(state.y - foe.y);
        const tries = Math.abs(state.x - foe.x) > Math.abs(state.y - foe.y) ? [[dx, 0], [0, dy], [dx, dy]] : [[0, dy], [dx, 0], [dx, dy]];
        for (const [mx, my] of tries) {
          const nx = foe.x + mx, ny = foe.y + my;
          if ((mx || my) && !SOLID.has(tileAt(state, nx, ny)) && !foeAt(state, nx, ny) && !(nx === state.x && ny === state.y)) { foe.x = nx; foe.y = ny; break; }
        }
      }
    };
    switch (intent.kind) {
      case 'lunge': case 'pounce': case 'bite':
        if (dist <= 2) { say(state, `${foe.name} ${intent.text.split(' — ')[0]}.`); hurt(state, intent.dmg, foe.name); }
        else stepToward(1);
        break;
      case 'charge':
        if (dist <= 4 && (foe.x === state.x || foe.y === state.y)) { say(state, `The goat charges down the line for 3.`); hurt(state, 3, 'goat charge'); }
        else { say(state, 'The goat charges past where you stood.'); stepToward(2); }
        break;
      case 'swing':
        if (dist <= 1) { say(state, 'The rime giant swings for 4.'); hurt(state, 4, 'giant swing'); }
        foe.cooldown = 1;
        break;
      case 'recover': foe.cooldown = 0; break;
      case 'drain':
        if (dist <= 1) { say(state, 'The wraith drains 2 HP and 2 stamina.'); state.stamina = Math.max(0, state.stamina - 2); hurt(state, 2, 'wraith drain'); }
        else stepToward(1);
        break;
      case 'steal': case 'snatch': {
        const idx = state.pack.findIndex((i) => i.id === 'ration' || i.id === 'stones');
        if (dist <= 1 && idx >= 0) { say(state, `${foe.name} steals your ${state.pack[idx].name}!`); state.pack.splice(idx, 1); }
        if (intent.dmg) hurt(state, intent.dmg, foe.name);
        break;
      }
      default: if (dist > 1) stepToward(1);
    }
  }
  state.braced = false;
  refreshIntents(state);
}
function afterTurn(state) {
  state.turn++;
  // Lantern burns, pack weight and weather tax stamina every few steps.
  const lantern = state.pack.find((i) => i.id === 'lantern');
  if (lantern && tileAt(state, state.x, state.y) === '%') lantern.charges = Math.max(0, lantern.charges - 1);
  if (state.turn % 6 === 0) {
    const drain = staminaDrain(state.pack, tileAt(state, state.x, state.y), region(state).windy);
    if (drain > 0) {
      state.stamina = Math.max(0, state.stamina - drain);
      if (state.stamina === 0) { say(state, 'Exhausted: the pack wins. -1 HP. Eat, drink, or drop weight.'); hurt(state, 1, 'exhaustion'); }
    }
  }
  if (!state.over) foeTurns(state);
}
function tryMove(state, dx, dy) {
  const nx = state.x + dx, ny = state.y + dy;
  const foe = foeAt(state, nx, ny);
  if (foe) { // bump strike
    foe.hp -= 2;
    say(state, `You strike the ${foe.name} for 2 (${Math.max(0, foe.hp)}/${foe.maxHp} HP).`);
    if (foe.hp <= 0) {
      state.kills++;
      say(state, foe.questBeast ? 'The curse hound breaks and flees the pass!' : `The ${foe.name} is down.`);
      if (foe.questBeast) completeQuest(state, 'the curse hound driven out');
    }
    afterTurn(state);
    return;
  }
  const tile = tileAt(state, nx, ny);
  if (SOLID.has(tile)) { say(state, tile === 'T' ? 'A pine, older than the trail.' : 'Rock. The map is honest about rock.'); return; }
  const hazard = HAZARDS[tile];
  if (hazard?.refuse && !hasGear(state.pack, hazard.gear)) { say(state, hazard.refuse); return; }
  // Region exits and the trailhead door.
  const exit = Object.values(region(state).exits).find((e) => e.x === nx && e.y === ny);
  if (exit) {
    const from = region(state);
    state.region = exit.to;
    const back = Object.values(region(state).exits).find((e) => e.to === from.index);
    state.x = back ? Math.min(Math.max(back.x, 1), W - 2) : Math.floor(W / 2);
    state.y = back ? Math.min(Math.max(back.y, 1), H - 2) : Math.floor(H / 2);
    if (back && (back.x === 0 || back.x === W - 1)) state.x = back.x === 0 ? 1 : W - 2;
    if (back && (back.y === 0 || back.y === H - 1)) state.y = back.y === 0 ? 1 : H - 2;
    say(state, `Region ${state.region + 1}/9: ${region(state).name}${state.phase === 'return' ? ' — changed since you passed' : ''}.`);
    afterTurn(state);
    return;
  }
  if (state.region === 0 && nx === 1 && ny === Math.floor(H / 2) && state.phase === 'return') {
    endRun(state, true, `quest complete, home in ${state.turn} turns with ${state.hp} HP and a ${packWeight(state.pack)}-weight pack`);
    return;
  }
  state.x = nx; state.y = ny; state.steps++;
  if (tile === '~') { say(state, 'Meltwater bites: -1 HP. The return pass is not the pass you crossed.'); hurt(state, 1, 'meltwater'); }
  if (tile === 'I') say(state, 'Crampons bite the icefall. Steady.');
  if (tile === 'x') say(state, 'Hand over hand on the rope, chasm below.');
  // Quest objects.
  if (state.region === 8 && nx === state.pass.shrine.x && ny === state.pass.shrine.y) {
    if (state.pass.questKind === 'relic' && state.phase === 'out') {
      if (state.pack.length >= PACK_SLOTS) { state.swapOffer = { item: makeItem('relic'), fromGround: false }; say(state, 'The relic needs a pack slot. Swap: press 1-6 to drop, Esc to leave it.'); }
      else { state.pack.push(makeItem('relic')); region(state).tiles[ny][nx] = '.'; completeQuest(state, 'the Sun Relic in your pack'); }
    } else if (state.pass.questKind === 'curse' && state.phase === 'out') {
      const salt = state.pack.find((i) => i.id === 'salt');
      if (salt) { salt.charges--; if (salt.charges <= 0) state.pack.splice(state.pack.indexOf(salt), 1); completeQuest(state, 'salt on the shrine, the curse unknotted clean'); }
      else { say(state, 'Bare hands on the curse: -4 HP. Salt would have been kinder.'); hurt(state, 4, 'the curse'); if (!state.over) completeQuest(state, 'the curse broken at a price'); }
      region(state).tiles[ny][nx] = '.';
    }
  }
  const item = region(state).items.find((i) => i.x === nx && i.y === ny);
  if (item) say(state, `Here: ${item.name} — ${item.blurb}. Press G to take${state.pack.length >= PACK_SLOTS ? ' (pack full: swap)' : ''}.`);
  afterTurn(state);
}
export function act(state, key) {
  if (state.over) return state;
  const dirKeys = { ArrowUp: 'N', ArrowDown: 'S', ArrowLeft: 'W', ArrowRight: 'E', w: 'N', s: 'S', a: 'W', d: 'E', k: 'N', j: 'S', h: 'W', l: 'E', y: 'NW', u: 'NE', b: 'SW', n: 'SE' };
  if (state.swapOffer) {
    if (key === 'Escape') { say(state, 'You leave it. The pack stays as priced.'); state.swapOffer = null; return state; }
    const slot = Number(key) - 1;
    if (slot >= 0 && slot < state.pack.length) {
      const dropped = state.pack[slot];
      state.pack[slot] = state.swapOffer.item;
      say(state, `Swapped: dropped ${dropped.name}, took ${state.swapOffer.item.name}.`);
      if (state.swapOffer.fromGround) region(state).items = region(state).items.filter((i) => !(i.x === state.x && i.y === state.y));
      if (state.swapOffer.item.id === 'relic') { region(state).tiles[state.y][state.x] = '.'; completeQuest(state, 'the Sun Relic in your pack'); }
      state.swapOffer = null;
      afterTurn(state);
    }
    return state;
  }
  if (state.pending) {
    const dir = dirKeys[key];
    const mode = state.pending;
    state.pending = null;
    if (!dir) { say(state, 'Cancelled.'); return state; }
    const [dx, dy] = DIRS[dir];
    if (mode === 'shove') {
      const foe = foeAt(state, state.x + dx, state.y + dy);
      if (!foe) { say(state, 'You shove mountain air.'); afterTurn(state); return state; }
      const bx = foe.x + dx, by = foe.y + dy, bt = tileAt(state, bx, by);
      state.shoves++;
      if (bt === 'x') { foe.hp = 0; state.kills++; say(state, `Shoved into the chasm: the ${foe.name} is gone. Terrain did the work.`); if (foe.questBeast) completeQuest(state, 'the curse hound driven out'); }
      else if (SOLID.has(bt)) { foe.hp -= 2; foe.stunned = 1; say(state, `Shoved against rock: ${foe.name} -2 HP, stunned.`); }
      else if (bt === '~') { foe.x = bx; foe.y = by; foe.hp -= 3; say(state, `Shoved into meltwater: ${foe.name} -3 HP.`); }
      else { foe.x = bx; foe.y = by; say(state, `Shoved back: the ${foe.name} loses its line.`); }
      if (foe.hp <= 0 && bt !== 'x') { state.kills++; say(state, `The ${foe.name} is down.`); if (foe.questBeast) completeQuest(state, 'the curse hound driven out'); }
      afterTurn(state);
      return state;
    }
    if (mode === 'throw') {
      const stones = state.pack.find((i) => i.id === 'stones');
      if (!stones) { say(state, 'No stones.'); return state; }
      stones.charges--;
      if (stones.charges <= 0) state.pack.splice(state.pack.indexOf(stones), 1);
      let hit = null;
      for (let step = 1; step <= 4; step++) {
        const foe = foeAt(state, state.x + dx * step, state.y + dy * step);
        if (foe) { hit = foe; break; }
        if (SOLID.has(tileAt(state, state.x + dx * step, state.y + dy * step))) break;
      }
      if (hit) { hit.hp -= 1; hit.stunned = 1; say(state, `Stone cracks the ${hit.name}: -1 HP, stunned. Its intent is cancelled.`); if (hit.hp <= 0) { state.kills++; if (hit.questBeast) completeQuest(state, 'the curse hound driven out'); } }
      else say(state, 'The stone clatters away. Priced and missed.');
      afterTurn(state);
      return state;
    }
  }
  if (dirKeys[key]) { const [dx, dy] = DIRS[dirKeys[key]]; tryMove(state, dx, dy); return state; }
  switch (key) {
    case '.': case ' ': state.braced = true; state.stamina = Math.min(state.maxStamina, state.stamina + 2); say(state, 'You brace, breath fogging. Incoming harm halved.'); afterTurn(state); break;
    case 'f': case 'F': state.pending = 'shove'; say(state, 'Shove which way? (direction key)'); break;
    case 't': case 'T': state.pending = 'throw'; say(state, 'Throw a stone which way? (direction, range 4)'); break;
    case 'B': {
      const near = nearestFoe(state);
      const idx = state.pack.findIndex((i) => i.id === 'ration');
      if (near?.foe.beast && idx >= 0) { state.pack.splice(idx, 1); near.foe.baited = 2; state.baits++; say(state, `Bait down. The ${near.foe.name} eats instead of fighting — 2 free turns.`); afterTurn(state); }
      else say(state, idx < 0 ? 'No ration to bait with.' : 'Nothing here eats bait.');
      break;
    }
    case 'g': case 'G': {
      const item = region(state).items.find((i) => i.x === state.x && i.y === state.y);
      if (!item) { say(state, 'Nothing here to take.'); break; }
      if (state.pack.length >= PACK_SLOTS) { state.swapOffer = { item: makeItem(item.id), fromGround: true }; say(state, `Pack full (6 slots, weight ${packWeight(state.pack)}). Take ${item.name}? Press 1-6 to drop that slot, Esc to leave it.`); }
      else { state.pack.push(makeItem(item.id)); region(state).items = region(state).items.filter((i) => i !== item); say(state, `Took ${item.name} (weight ${item.weight}). Pack ${state.pack.length}/6, weight ${packWeight(state.pack)}.`); afterTurn(state); }
      break;
    }
    case 'x': case 'X': {
      const dropped = state.pack.pop();
      if (dropped && dropped.id !== 'relic') { region(state).items.push({ ...dropped, x: state.x, y: state.y }); say(state, `Dropped ${dropped.name}. Lighter, and poorer.`); afterTurn(state); }
      else if (dropped) { state.pack.push(dropped); say(state, 'You do not drop the relic.'); }
      break;
    }
    default: {
      const slot = Number(key) - 1;
      if (slot >= 0 && slot < state.pack.length) useItem(state, slot);
    }
  }
  return state;
}
function useItem(state, slot) {
  const item = state.pack[slot];
  if (item.kind === 'wear' || item.kind === 'quest' || item.kind === 'ammo') { say(state, `${item.name}: ${item.blurb}. It works by being carried.`); return; }
  const spend = () => { item.charges--; if (item.charges <= 0) state.pack.splice(slot, 1); };
  switch (item.id) {
    case 'ration': spend(); state.hp = Math.min(state.maxHp, state.hp + 4); say(state, 'You eat. +4 HP. (Or it could have been bait.)'); break;
    case 'splint': spend(); state.hp = Math.min(state.maxHp, state.hp + 6); say(state, 'Splint and salve: +6 HP.'); break;
    case 'thermos': spend(); state.stamina = state.maxStamina; say(state, 'Ginger heat: stamina full.'); break;
    case 'salt': {
      spend();
      let hit = 0;
      for (const foe of region(state).foes) if (foe.curse && foe.hp > 0 && Math.max(Math.abs(foe.x - state.x), Math.abs(foe.y - state.y)) <= 3) { foe.hp -= 3; foe.stunned = 1; hit++; if (foe.hp <= 0) { state.kills++; if (foe.questBeast) completeQuest(state, 'the curse hound driven out'); } }
      say(state, hit ? `Salt arc: ${hit} curse-foe(s) recoil, -3 HP, stunned.` : 'Salt on empty air. The curse is elsewhere.');
      break;
    }
    case 'bell': {
      spend();
      let hit = 0;
      for (const foe of region(state).foes) if (foe.hp > 0 && Math.max(Math.abs(foe.x - state.x), Math.abs(foe.y - state.y)) <= 4) { foe.stunned = 1; hit++; }
      say(state, `The iron bell speaks: ${hit} foe(s) stunned. Every intent cancelled.`); break;
    }
    case 'flare': {
      spend();
      for (const foe of region(state).foes) if (foe.hp > 0) foe.stunned = 2;
      say(state, 'Flare up: foes blinded 2 turns. Walk past like you own the pass.'); break;
    }
    default: say(state, `${item.name}: ${item.blurb}`);
  }
  afterTurn(state);
}
export function outcomeText(state) {
  if (!state.over) return '';
  const o = state.over;
  return o.won
    ? `RUN COMPLETE — ${state.pass.quest.title}. Home in ${o.turns} turns, ${state.hp} HP left, ${o.kills} foe(s) down, ${state.baits} bait(s), ${state.shoves} shove(s). Seed ${state.seed}.`
    : `RUN ENDED in Region ${o.region}/9 — ${o.why}. ${o.turns} turns, ${o.kills} foe(s) down. Death ends the run; the seed remembers. Seed ${state.seed}.`;
}
