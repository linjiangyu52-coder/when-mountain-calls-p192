// Dump one staged scene as JSON (map cells with classes + panel lines) so the
// screenshot renderer draws exactly what the browser page shows.
import { stageShot } from '../game/src/shots.js';
import { mapHtml, panelHtml, legendHtml } from '../game/src/render.js';

const name = process.argv[2] ?? 'quest';
const seed = process.argv[3] ?? 'mountain-1';
const state = stageShot(name, seed);
const cells = [...mapHtml(state).matchAll(/<span class="([^"]+)">([^<]*)<\/span>|(\n)/g)]
  .map((m) => (m[3] ? { newline: true } : { cls: m[1], glyph: m[2].replace('&lt;', '<').replace('&gt;', '>').replace('&amp;', '&') }));
const panel = panelHtml(state)
  .replace(/<br>/g, '\n').replace(/<\/p>|<\/h3>|<\/li>|<\/div>/g, '\n')
  .replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .split('\n').map((l) => l.trim()).filter(Boolean);
console.log(JSON.stringify({ cells, panel, legend: legendHtml().replace(/&lt;/g, '<').replace(/&gt;/g, '>') }));
