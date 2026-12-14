// Screenshot scenes (?shot=quest|encounter|gear|return): each stages a real run
// through the real rules, so the frame is what the game actually looks like.
import { newRun, act, region, refreshIntents } from './engine.js';
import { makeItem } from './gear.js';
import { makeFoe } from './foes.js';

function place(state, regionIndex, x, y) {
  state.region = regionIndex; state.x = x; state.y = y;
  refreshIntents(state);
}
export function stageShot(name, seed) {
  const state = newRun(seed);
  if (name === 'encounter') {
    // Region 2: a wolf about to lunge, a goat lining up its charge, pack priced.
    place(state, 1, 16, 8);
    region(state).foes = [makeFoe('wolf', 17, 8), makeFoe('goat', 16, 4), makeFoe('crow', 20, 6)];
    state.pack = [makeItem('ration'), makeItem('stones'), makeItem('crampons'), makeItem('rope')];
    state.hp = 11; state.turn = 37;
    state.log.push('Region 2/9: Scree Shelf.', 'The wolf has your scent; the goat has its line.');
    refreshIntents(state);
  } else if (name === 'gear') {
    // Region 7 icefall with a full pack: the swap decision, on screen.
    place(state, 6, 15, 8);
    state.pack = [makeItem('ration'), makeItem('stones'), makeItem('rope'), makeItem('lantern'), makeItem('cloak'), makeItem('salt')];
    region(state).items = [{ ...makeItem('crampons'), x: 15, y: 8 }];
    state.swapOffer = { item: makeItem('crampons'), fromGround: true };
    state.hp = 12; state.turn = 84;
    state.log.push('Region 7/9: Icefall Steps.', 'Pack full (6 slots). The ice wants crampons; something else must stay behind.');
    refreshIntents(state);
  } else if (name === 'return') {
    // Quest done, pass changed: meltwater, fresh foes, the long way home.
    state.phase = 'return';
    place(state, 4, 16, 8);
    for (const r of state.pass.regions) {
      for (let y = 1; y < 15; y++) for (let x = 1; x < 33; x++) {
        if ((r.tiles[y][x] === ',' || r.tiles[y][x] === 'S') && (x + y) % 2 === 0) r.tiles[y][x] = '~';
      }
    }
    region(state).foes = [makeFoe('wolf', 19, 8), makeFoe('lynx', 13, 5)];
    state.pack = [makeItem('relic'), makeItem('crampons'), makeItem('rope'), makeItem('ration')];
    state.hp = 9; state.turn = 161;
    state.log.push('Quest done. Now turn back — the pass has changed.', 'Meltwater floods the low tiles. Rockfall seals Region 5 north exit.', 'Something new hunts the return path.');
    refreshIntents(state);
  } else {
    // quest: the trailhead, seed, quest, true clue and first gear in view.
    act(state, 'd'); act(state, 'd');
    state.log.push('Nine regions. One quest. Six pack slots. No free steps.');
  }
  return state;
}
