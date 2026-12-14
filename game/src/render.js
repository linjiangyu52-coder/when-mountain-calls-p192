// Rendering: the map reads at a glance — one glyph, one meaning, intent arrows on foes.
import { W, H } from './world.js';
import { region, tileAt, foeAt, encounterOptions, outcomeText } from './engine.js';
import { packWeight, hasGear, PACK_SLOTS } from './gear.js';

const TILE_CLASS = { '#': 'rock', T: 'pine', '.': 'path', ',': 'scree', I: 'ice', x: 'chasm', '%': 'shadow', S: 'snow', '~': 'water', '<': 'exit', '>': 'exit', '^': 'exit', v: 'exit', '&': 'shrine', '*': 'relic' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function intentMark(state, x, y) {
  for (const foe of region(state).foes) {
    if (foe.hp <= 0 || !foe.intent || foe.intent.dmg <= 0) continue;
    const tx = foe.x + foe.intent.dx, ty = foe.y + foe.intent.dy;
    if (tx === x && ty === y && !(x === state.x && y === state.y)) return '!';
  }
  return null;
}
export function mapHtml(state) {
  const dark = region(state).tiles.some((row) => row.includes('%')) && !hasGear(state.pack, 'lantern');
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const tile = tileAt(state, x, y);
      const foe = foeAt(state, x, y);
      const item = region(state).items.find((i) => i.x === x && i.y === y);
      let glyph = tile, cls = TILE_CLASS[tile] ?? 'path';
      if (item) { glyph = item.glyph; cls = 'item'; }
      if (foe && !(dark && tile === '%')) { glyph = foe.glyph; cls = foe.intent?.dmg > 0 ? 'foe-hot' : 'foe'; }
      if (foe && dark && tile === '%') { glyph = '%'; cls = 'shadow'; }
      const mark = intentMark(state, x, y);
      if (mark && !foe) { glyph = mark; cls = 'intent'; }
      if (x === state.x && y === state.y) { glyph = '@'; cls = 'hero'; }
      html += `<span class="${cls}">${esc(glyph)}</span>`;
    }
    html += '\n';
  }
  return html;
}
function minimap(state) {
  let out = '';
  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      const i = gy * 3 + gx;
      out += i === state.region ? `[@${i + 1}]` : i === 8 ? ` *${i + 1} ` : `  ${i + 1} `;
    }
    out += '\n';
  }
  return out;
}
export function panelHtml(state) {
  const enc = encounterOptions(state);
  const pack = state.pack.map((it, i) => `${i + 1}. ${it.glyph} ${it.name}${it.charges != null ? ` x${it.charges}` : ''} (wt ${it.weight})`).join('<br>') || '(empty)';
  const encHtml = enc ? `
    <div class="box encounter"><h3>ENCOUNTER — ${esc(enc.foe.name)} ${enc.foe.hp}/${enc.foe.maxHp} HP, ${enc.dist} tile(s) away</h3>
    <p class="intent-line">Its intent: <b>${esc(enc.foe.intent.text)}</b><br><i>${esc(enc.foe.temper)}</i></p>
    <ul>${enc.options.map((o) => `<li><b>${esc(o.label)}</b> — ${esc(o.price)}</li>`).join('')}</ul></div>`
    : `<div class="box"><h3>NO FOE IN REACH</h3><p>Walk the pass. Every foe shows its intent before it acts — price the choice, then move.</p></div>`;
  const swap = state.swapOffer ? `<div class="box swap"><h3>PACK FULL — SWAP?</h3><p>Take <b>${esc(state.swapOffer.item.name)}</b> (${esc(state.swapOffer.item.blurb)}). Press 1-6 to drop that slot, Esc to leave it. Six slots is the whole game.</p></div>` : '';
  const over = state.over ? `<div class="box over"><h3>${state.over.won ? 'HOME' : 'DEATH ENDS THE RUN'}</h3><p>${esc(outcomeText(state))}</p><p>Press R for a new seed.</p></div>` : '';
  return `
  <div class="box quest"><h3>SEED ${esc(state.seed)} · REGION ${state.region + 1}/9 — ${esc(region(state).name)}${region(state).windy ? ' · cold wind' : ''}</h3>
  <p><b>Quest: ${esc(state.pass.quest.title)}</b> (${state.phase === 'return' ? 'RETURN — the pass has changed' : 'outbound'})<br>${esc(state.pass.quest.verb)}</p>
  <p class="clue">${esc(state.pass.clue)}</p><pre class="minimap">${minimap(state)}</pre></div>
  <div class="box"><h3>@ HP ${state.hp}/${state.maxHp} · STAMINA ${state.stamina}/${state.maxStamina} · TURN ${state.turn}</h3>
  <p>Pack ${state.pack.length}/${PACK_SLOTS} slots, weight ${packWeight(state.pack)}${packWeight(state.pack) >= 7 ? ' — HEAVY: stamina drains' : ''}<br>${pack}</p></div>
  ${swap}${encHtml}${over}
  <div class="box log"><h3>LOG</h3><p>${state.log.slice(-6).map(esc).join('<br>')}</p></div>
  <div class="box controls"><p>Move WASD/arrows/vi · bump = strike · F shove · T throw · B bait · . brace · G take · X drop · 1-6 use gear · R new seed</p>
  <p class="credits">Art: original ASCII glyphs drawn for this game; no external asset pack used. Libraries: none.</p></div>`;
}
export function legendHtml() {
  return '@ you · W wolf G goat Y lynx M marmot C crow Z wraith R rime giant H curse hound · ! foe intent lands here · I icefall (crampons) x chasm (rope) % shadow (lantern) S deep snow ~ meltwater · &lt;&gt;^v region exits';
}
