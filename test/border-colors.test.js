import test from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../src/index.js';
import * as guide from '../docs/framemono/index.js';

for (const [name, { FrameMono, Grid }] of Object.entries({ core, guide })) {
  test(name + ' resolves border controls from the current palette', () => {
    const p = { line: 'line', dim: 'dim', muted: 'muted', foreground: 'fg', negative: 'red' };
    const view = Object.assign(Object.create(FrameMono.prototype), {
      palette: p, columns: 40, rows: 8, grid: new Grid(40, 8), nodes: new Map(),
      syncSelection() {}, scheduleSyncSelection() {},
      items: [
        { id: 'player', type: 'box', x: 0, y: 0, width: 28, height: 6 },
        { id: 'star', type: 'button', x: 2, y: 0, text: '[★]', color: 'amber', intent: 'danger' },
        { id: 'mode', type: 'menu', x: 2, y: 5, text: 'dj', options: [] },
        { id: 'credit', type: 'link', x: 14, y: 5, text: '[link]', buttonSurface: 'content' },
        { id: 'body', type: 'button', x: 2, y: 1, text: '[play]' },
        { id: 'outside', type: 'button', x: 29, y: 0, text: '[next]' },
        { id: 'active', type: 'box', x: 5, y: 2, width: 13, height: 3, color: 'green' },
        { id: 'action', type: 'button', x: 8, y: 2, text: '[ok]' },
      ],
    });
    const color = (x, y) => view.grid.cells[y][x].color;
    view.layoutCells();
    assert.equal(color(1, 0), p.line);
    assert.equal(color(3, 0), p.muted);
    assert.equal(color(4, 5), p.muted);
    assert.equal(color(15, 5), p.muted);
    assert.equal(color(3, 1), p.foreground);
    assert.equal(color(30, 0), p.foreground);
    assert.equal(color(9, 2), 'green');
    view.items[0].color = p.dim;
    p.muted = 'new muted';
    view.hovered = 'star';
    view.layoutCells();
    assert.equal(color(4, 5), p.muted);
    assert.equal(color(3, 0), p.negative);
    view.items[1].disabled = true;
    view.layoutCells();
    assert.equal(color(3, 0), name === 'core' ? 'amber' : p.dim);
  });
}
