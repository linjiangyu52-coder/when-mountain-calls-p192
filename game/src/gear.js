// Gear is the decision layer: six pack slots, real weight, charges that run out.
// Every hazard in the pass names the gear that answers it, and the clue says where it lies.
export const PACK_SLOTS = 6;
export const GEAR = {
  crampons: { glyph: 'c', name: 'crampons', weight: 1, kind: 'wear', blurb: 'walk icefalls (I) without sliding', answers: 'ice' },
  rope:     { glyph: 'r', name: 'climbing rope', weight: 2, kind: 'wear', blurb: 'cross chasms (x) hand over hand', answers: 'chasm' },
  lantern:  { glyph: 'L', name: 'storm lantern', weight: 1, kind: 'wear', charges: 60, blurb: 'reveals foes in shadow (%)', answers: 'shadow' },
  snowshoes:{ glyph: 's', name: 'snowshoes', weight: 1, kind: 'wear', blurb: 'deep snow (S) costs no stamina', answers: 'snow' },
  cloak:    { glyph: 'w', name: 'wool cloak', weight: 2, kind: 'wear', blurb: 'halves cold-wind stamina loss', answers: 'wind' },
  salt:     { glyph: ':', name: 'salt pouch', weight: 0, kind: 'use', charges: 3, blurb: 'use: curse-foes recoil, breaks a curse clean', answers: 'curse' },
  bell:     { glyph: 'b', name: 'iron bell', weight: 1, kind: 'use', charges: 3, blurb: 'use: stuns every foe in earshot 1 turn', answers: 'beast' },
  flare:    { glyph: '!', name: 'signal flare', weight: 0, kind: 'use', charges: 2, blurb: 'use: blinds foes, they lose your trail', answers: 'shadow' },
  ration:   { glyph: 'f', name: 'dried ration', weight: 0, kind: 'use', charges: 1, blurb: 'use: eat +4 HP, or bait (B) a beast', answers: 'hunger' },
  stones:   { glyph: 'o', name: 'throwing stones', weight: 1, kind: 'ammo', charges: 5, blurb: 'throw (T): 1 dmg and stun at range 4', answers: 'range' },
  splint:   { glyph: '+', name: 'splint & salve', weight: 0, kind: 'use', charges: 1, blurb: 'use: heal 6 HP', answers: 'wounds' },
  thermos:  { glyph: 't', name: 'ginger thermos', weight: 1, kind: 'use', charges: 2, blurb: 'use: restore all stamina', answers: 'wind' },
  relic:    { glyph: '*', name: 'the Sun Relic', weight: 2, kind: 'quest', blurb: 'carry it home: it takes a pack slot', answers: 'quest' },
};
export function makeItem(id) {
  const def = GEAR[id];
  return { id, ...def, charges: def.charges ?? null };
}
export function packWeight(pack) { return pack.reduce((sum, it) => sum + it.weight, 0); }
// Stamina drain per 10 steps: a heavy pack is a real price, paid every region.
export function staminaDrain(pack, tile, windy) {
  let drain = packWeight(pack) >= 7 ? 2 : packWeight(pack) >= 4 ? 1 : 0;
  if (tile === 'S' && !pack.some((i) => i.id === 'snowshoes')) drain += 2;
  if (windy && !pack.some((i) => i.id === 'cloak')) drain += 1;
  return drain;
}
export function hasGear(pack, id) { return pack.some((i) => i.id === id); }
