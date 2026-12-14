// Ordinary encounters are the game: every foe telegraphs its next turn, so the
// player prices strike / shove / throw / bait / brace against a known intent.
export const FOES = {
  wolf:   { glyph: 'W', name: 'pass wolf', hp: 4, dmg: 2, beast: true, verb: 'lunges 2 tiles for 2', temper: 'It wants the ration smell off your pack.' },
  goat:   { glyph: 'G', name: 'cliff goat', hp: 5, dmg: 3, beast: true, verb: 'charges in a straight line for 3', temper: 'It defends its ledge. Sidestep the line.' },
  lynx:   { glyph: 'Y', name: 'snow lynx', hp: 4, dmg: 2, beast: true, verb: 'pounces diagonally for 2', temper: 'It circles to your blind diagonal.' },
  marmot: { glyph: 'M', name: 'bold marmot', hp: 2, dmg: 0, beast: true, verb: 'steals a ration, deals no harm', temper: 'Killing it is easy. Feeding it is cheaper.' },
  crow:   { glyph: 'C', name: 'thief crow', hp: 2, dmg: 1, beast: true, verb: 'snatches a stone or ration, 1 dmg', temper: 'It has priced your pack already.' },
  wraith: { glyph: 'Z', name: 'curse wraith', hp: 6, dmg: 2, curse: true, verb: 'drains 2 HP and 2 stamina adjacent', temper: 'Salt or the bell unmakes its nerve.' },
  giant:  { glyph: 'R', name: 'rime giant', hp: 10, dmg: 4, verb: 'swings every other turn for 4', temper: 'Slow, honest, and built like weather.' },
  hound:  { glyph: 'H', name: 'curse hound', hp: 7, dmg: 3, beast: true, curse: true, verb: 'bites for 3, curse-sick', temper: 'The quest beast of some seeds. Salt first.' },
};
// What a foe will do next turn, given where the player stands. Pure and readable:
// the encounter panel prints this verbatim, so no death is ever a surprise.
export function planIntent(foe, px, py) {
  const dx = Math.sign(px - foe.x), dy = Math.sign(py - foe.y);
  const dist = Math.max(Math.abs(px - foe.x), Math.abs(py - foe.y));
  if (foe.stunned > 0) return { kind: 'stunned', dx: 0, dy: 0, dmg: 0, text: 'stunned — it loses this turn' };
  if (foe.baited > 0) return { kind: 'baited', dx: 0, dy: 0, dmg: 0, text: 'busy with the bait — safe to pass' };
  switch (foe.kind) {
    case 'wolf': return dist <= 2 && (dx === 0 || dy === 0 || dist === 1)
      ? { kind: 'lunge', dx, dy, dmg: 2, text: `lunges ${dx ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north')} for 2` }
      : { kind: 'stalk', dx, dy, dmg: 0, text: 'stalks closer, nose on your pack' };
    case 'goat': return (dx === 0 || dy === 0) && dist <= 4 && dist > 0
      ? { kind: 'charge', dx, dy, dmg: 3, text: `charges ${dx ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north')} in a line for 3 — step off the line` }
      : { kind: 'watch', dx, dy, dmg: 0, text: 'paws the ledge, watching for a straight line' };
    case 'lynx': return dist === 2 && dx !== 0 && dy !== 0
      ? { kind: 'pounce', dx, dy, dmg: 2, text: 'pounces diagonally onto you for 2' }
      : { kind: 'circle', dx, dy, dmg: 0, text: 'circles toward your diagonal' };
    case 'marmot': return dist <= 1
      ? { kind: 'steal', dx, dy, dmg: 0, text: 'grabs a ration and bolts (no harm)' }
      : { kind: 'beg', dx, dy, dmg: 0, text: 'begs, eyes on your rations' };
    case 'crow': return dist <= 2
      ? { kind: 'snatch', dx, dy, dmg: 1, text: 'snatches at your pack for 1' }
      : { kind: 'hover', dx, dy, dmg: 0, text: 'hovers, pricing your pack' };
    case 'wraith': return dist <= 1
      ? { kind: 'drain', dx, dy, dmg: 2, text: 'drains 2 HP and 2 stamina — salt or bell breaks it' }
      : { kind: 'drift', dx, dy, dmg: 0, text: 'drifts through shadow toward you' };
    case 'giant': return foe.cooldown > 0
      ? { kind: 'recover', dx: 0, dy: 0, dmg: 0, text: 'recovers from its swing — strike now, free' }
      : dist <= 1
        ? { kind: 'swing', dx, dy, dmg: 4, text: 'swings for 4, then must recover — brace or leave' }
        : { kind: 'advance', dx, dy, dmg: 0, text: 'advances, slow as weather' };
    case 'hound': return dist <= 2
      ? { kind: 'bite', dx, dy, dmg: 3, text: 'bites for 3, curse-sick — salt makes it recoil' }
      : { kind: 'hunt', dx, dy, dmg: 0, text: 'hunts your scent across the region' };
    default: return { kind: 'wait', dx, dy, dmg: 0, text: 'waits' };
  }
}
export function makeFoe(kind, x, y) {
  const def = FOES[kind];
  return { kind, x, y, hp: def.hp, maxHp: def.hp, stunned: 0, baited: 0, cooldown: 0, intent: null, ...def };
}
