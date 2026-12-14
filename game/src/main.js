// Boot + keyboard: desktop browser, offline, one turn per keypress.
import { newRun, act } from './engine.js';
import { mapHtml, panelHtml, legendHtml } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') ?? 'mountain-1';
let state = params.get('shot') ? stageShot(params.get('shot'), seed) : newRun(seed);
const mapEl = document.getElementById('map');
const panelEl = document.getElementById('panel');
document.getElementById('legend').textContent = legendHtml();
function draw() {
  mapEl.innerHTML = mapHtml(state);
  panelEl.innerHTML = panelHtml(state);
}
addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
  if (event.key === 'r' || event.key === 'R') {
    if (state.over || event.key === 'R') { state = newRun('mountain-' + Math.floor(Math.random() * 100000)); draw(); return; }
  }
  act(state, event.key);
  draw();
});
draw();
